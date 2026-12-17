require('dotenv').config();
const prisma = require('./db');

const roleForLegacyUser = role => ['ADMIN', 'ANALYST'].includes(role) ? role : 'MEMBER';

async function backfillWorkspaces() {
  if (process.env.NODE_ENV === 'production' && process.env.CONFIRM_LEGACY_WORKSPACE_BACKFILL !== 'true') {
    throw new Error('Production backfill blocked. Review a backup/restore first, then explicitly set CONFIRM_LEGACY_WORKSPACE_BACKFILL=true for the approved maintenance window.');
  }
  const organization = await prisma.organization.upsert({
    where: { slug: 'legacy-shared-workspace' },
    update: {},
    create: { name: 'Legacy Shared Workspace (Migrated)', slug: 'legacy-shared-workspace' }
  });
  const users = await prisma.user.findMany({ select: { id: true, role: true } });
  await prisma.$transaction(async tx => {
    for (const user of users) {
      await tx.organizationMembership.upsert({
        where: { organization_id_user_id: { organization_id: organization.id, user_id: user.id } },
        update: {},
        create: { organization_id: organization.id, user_id: user.id, role: roleForLegacyUser(user.role) }
      });
    }
    await tx.asset.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.scan.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.assetVulnerability.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.remediationHistory.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.report.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    const legacyFindings = await tx.assetVulnerability.findMany({
      where: { organization_id: organization.id },
      include: { vulnerability: true }
    });
    const scopedVulnerabilities = new Map();
    for (const finding of legacyFindings) {
      const original = finding.vulnerability;
      if (original.organization_id === organization.id) continue;
      const key = original.id;
      let scopedId = scopedVulnerabilities.get(key);
      if (!scopedId) {
        const scoped = await tx.vulnerability.create({
          data: {
            organization_id: organization.id,
            cve_id: original.cve_id,
            title: original.title,
            description: original.description,
            severity: original.severity,
            cvss_score: original.cvss_score,
            remediation_steps: original.remediation_steps,
            tags: original.tags
          }
        });
        scopedId = scoped.id;
        scopedVulnerabilities.set(key, scopedId);
      }
      await tx.assetVulnerability.update({
        where: { id: finding.id },
        data: { vulnerability_id: scopedId }
      });
    }
  });
  const [unassignedAssets, unassignedScans, unassignedFindings, unassignedHistory, unassignedReports] = await Promise.all([
    prisma.asset.count({ where: { organization_id: null } }),
    prisma.scan.count({ where: { organization_id: null } }),
    prisma.assetVulnerability.count({ where: { organization_id: null } }),
    prisma.remediationHistory.count({ where: { organization_id: null } }),
    prisma.report.count({ where: { organization_id: null } })
  ]);
  if (unassignedAssets + unassignedScans + unassignedFindings + unassignedHistory + unassignedReports !== 0) {
    throw new Error('Backfill verification failed: some legacy records remain unassigned.');
  }
  console.log(JSON.stringify({
    workspaceId: organization.id,
    workspace: organization.name,
    membershipsCreatedOrVerified: users.length,
    unassignedRecords: 0
  }, null, 2));
}

backfillWorkspaces().catch(error => {
  console.error('Workspace backfill failed:', error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
