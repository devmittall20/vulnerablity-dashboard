require('dotenv').config();
const prisma = require('./db');

async function backfillWorkspaces() {
  if (process.env.NODE_ENV === 'production' && process.env.CONFIRM_LEGACY_WORKSPACE_BACKFILL !== 'true') {
    throw new Error('Production backfill blocked. Review a backup/restore first, then explicitly set CONFIRM_LEGACY_WORKSPACE_BACKFILL=true for the approved maintenance window.');
  }

  const [unassignedAssets, unassignedScans, unassignedVulnerabilities, unassignedFindings, unassignedHistory, unassignedReports, usersWithoutMembership] = await Promise.all([
    prisma.asset.count({ where: { organization_id: null } }),
    prisma.scan.count({ where: { organization_id: null } }),
    prisma.vulnerability.count({ where: { organization_id: null } }),
    prisma.assetVulnerability.count({ where: { organization_id: null } }),
    prisma.remediationHistory.count({ where: { organization_id: null } }),
    prisma.report.count({ where: { organization_id: null } }),
    prisma.user.findMany({ where: { memberships: { none: {} } }, select: { id: true, email: true, role: true } })
  ]);

  const unassignedCount = unassignedAssets + unassignedScans + unassignedVulnerabilities + unassignedFindings + unassignedHistory + unassignedReports;
  const ownerEmail = String(process.env.LEGACY_OWNER_EMAIL || '').trim().toLowerCase();

  if (!unassignedCount && !usersWithoutMembership.length) {
    console.log('No legacy records or users require workspace backfill.');
    return;
  }

  // Never infer membership or role from a legacy global role. A single explicitly
  // selected owner may be added; every other unassigned user needs a separately
  // reviewed ownership mapping before this script is allowed to mutate anything.
  if ((unassignedCount > 0 || usersWithoutMembership.length > 0) && !ownerEmail) {
    throw new Error('Backfill blocked: set LEGACY_OWNER_EMAIL to an explicitly approved existing workspace owner before assigning legacy records.');
  }
  const unmappedUsers = usersWithoutMembership.filter(user => user.email.toLowerCase() !== ownerEmail);
  if (unmappedUsers.length) {
    throw new Error(`Backfill blocked: ${unmappedUsers.length} user(s) have no organization membership. Resolve each user with an explicit, reviewed ownership mapping; this script will not grant them access automatically.`);
  }

  // Validate the explicitly selected owner before creating or mutating the legacy workspace.
  // A typo must not leave an empty workspace behind when the backfill aborts.
  const legacyOwner = ownerEmail ? await prisma.user.findUnique({ where: { email: ownerEmail }, select: { id: true, email: true } }) : null;
  if (ownerEmail && !legacyOwner) throw new Error('LEGACY_OWNER_EMAIL must identify an existing account.');

  let organization;
  await prisma.$transaction(async tx => {
    // Keep workspace creation in the same transaction as membership and record updates.
    // A failed backfill must not leave an empty legacy workspace behind.
    organization = await tx.organization.upsert({
      where: { slug: 'legacy-shared-workspace' },
      update: {},
      create: { name: 'Legacy Shared Workspace (Migrated)', slug: 'legacy-shared-workspace' }
    });

    if (legacyOwner) {
      await tx.organizationMembership.upsert({
        where: { organization_id_user_id: { organization_id: organization.id, user_id: legacyOwner.id } },
        // Preserve an existing membership role on reruns; never silently elevate it.
        update: {},
        create: { organization_id: organization.id, user_id: legacyOwner.id, role: 'OWNER' }
      });
    }

    await tx.asset.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.scan.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.vulnerability.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.assetVulnerability.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.remediationHistory.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });
    await tx.report.updateMany({ where: { organization_id: null }, data: { organization_id: organization.id } });

    const findings = await tx.assetVulnerability.findMany({
      where: { organization_id: { not: null } },
      include: { vulnerability: true }
    });
    const scopedVulnerabilities = new Map();
    for (const finding of findings) {
      const original = finding.vulnerability;
      if (original.organization_id === finding.organization_id) continue;
      const key = `${finding.organization_id}:${original.id}`;
      let scopedId = scopedVulnerabilities.get(key);
      if (!scopedId) {
        const scoped = await tx.vulnerability.create({
          data: {
            organization_id: finding.organization_id,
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
      await tx.assetVulnerability.update({ where: { id: finding.id }, data: { vulnerability_id: scopedId } });
    }

  });

  const remaining = await Promise.all([
    prisma.asset.count({ where: { organization_id: null } }),
    prisma.scan.count({ where: { organization_id: null } }),
    prisma.vulnerability.count({ where: { organization_id: null } }),
    prisma.assetVulnerability.count({ where: { organization_id: null } }),
    prisma.remediationHistory.count({ where: { organization_id: null } }),
    prisma.report.count({ where: { organization_id: null } })
  ]);
  if (remaining.some(count => count !== 0)) throw new Error('Backfill verification failed: some customer records remain unassigned.');

  console.log(JSON.stringify({
    workspaceId: organization.id,
    workspace: organization.name,
    legacyMembershipsCreated: legacyOwner ? 1 : 0,
    legacyRecordsAssigned: unassignedCount,
    explicitOwnerConfigured: Boolean(ownerEmail),
    unassignedRecords: 0
  }, null, 2));
}

backfillWorkspaces().catch(error => {
  console.error('Workspace backfill failed:', error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
