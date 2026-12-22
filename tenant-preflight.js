require('dotenv').config();
const prisma = require('./db');

const BATCH_SIZE = 500;

/**
 * Read-only tenant migration preflight.
 * This command never creates, updates, or deletes database records.
 */
async function countRelationMismatches(model, include, getRelatedOrganizations) {
  let count = 0;
  let cursor;
  for (;;) {
    const rows = await model.findMany({
      select: { id: true, organization_id: true, ...include },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });
    if (!rows.length) break;
    for (const row of rows) {
      if (!row.organization_id) continue;
      for (const relatedOrganizationId of getRelatedOrganizations(row)) {
        if (relatedOrganizationId !== row.organization_id) count += 1;
      }
    }
    cursor = rows[rows.length - 1].id;
    if (rows.length < BATCH_SIZE) break;
  }
  return count;
}


async function countMissingOrganizationMemberships(model, relationName) {
  let count = 0;
  let cursor;
  for (;;) {
    const rows = await model.findMany({
      select: {
        id: true,
        organization_id: true,
        [relationName]: {
          select: { memberships: { select: { organization_id: true } } }
        }
      },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    });
    if (!rows.length) break;
    for (const row of rows) {
      if (!row.organization_id) continue;
      const relatedUser = row[relationName];
      if (!relatedUser) continue;
      if (!relatedUser.memberships.some(membership => membership.organization_id === row.organization_id)) {
        count += 1;
      }
    }
    cursor = rows[rows.length - 1].id;
    if (rows.length < BATCH_SIZE) break;
  }
  return count;
}

/**
 * Count duplicate tenant-scoped identities without changing the database.
 * Null organization IDs are deliberately included so legacy duplicate groups
 * are visible before any backfill or constraint migration is attempted.
 */
async function inspectDuplicateGroups(model, fields) {
  const groups = await model.groupBy({
    by: fields,
    _count: { _all: true }
  });
  const duplicates = groups.filter(group => group._count._all > 1);
  return {
    duplicateGroups: duplicates.length,
    recordsInDuplicateGroups: duplicates.reduce((total, group) => total + group._count._all, 0),
    excessRecords: duplicates.reduce((total, group) => total + group._count._all - 1, 0),
    sample: duplicates.slice(0, 10).map(group => ({
      identity: Object.fromEntries(fields.map(field => [field, group[field]])),
      count: group._count._all
    }))
  };
}

async function runTenantPreflight() {
  const unassigned = {
    assets: await prisma.asset.count({ where: { organization_id: null } }),
    scans: await prisma.scan.count({ where: { organization_id: null } }),
    vulnerabilities: await prisma.vulnerability.count({ where: { organization_id: null } }),
    findings: await prisma.assetVulnerability.count({ where: { organization_id: null } }),
    remediationHistory: await prisma.remediationHistory.count({ where: { organization_id: null } }),
    reports: await prisma.report.count({ where: { organization_id: null } })
  };

  const findingsWithCrossOrganizationRelations = await countRelationMismatches(
    prisma.assetVulnerability,
    {
      asset: { select: { organization_id: true } },
      vulnerability: { select: { organization_id: true } },
      scan: { select: { organization_id: true } }
    },
    row => [row.asset.organization_id, row.vulnerability.organization_id, row.scan.organization_id]
  );

  const historyWithCrossOrganizationFindings = await countRelationMismatches(
    prisma.remediationHistory,
    { assetVuln: { select: { organization_id: true } } },
    row => [row.assetVuln.organization_id]
  );

  const duplicateTenantScopedIdentities = {
    assetsByOrganizationAndIp: await inspectDuplicateGroups(prisma.asset, ['organization_id', 'ip_address']),
    vulnerabilitiesByOrganizationTitleAndCve: await inspectDuplicateGroups(prisma.vulnerability, ['organization_id', 'title', 'cve_id']),
    findingsByOrganizationAssetAndVulnerability: await inspectDuplicateGroups(prisma.assetVulnerability, ['organization_id', 'asset_id', 'vulnerability_id'])
  };

  const recordsWithoutMatchingUserMembership = {
    scanImporters: await countMissingOrganizationMemberships(prisma.scan, 'user'),
    findingAssignees: await countMissingOrganizationMemberships(prisma.assetVulnerability, 'user'),
    remediationActors: await countMissingOrganizationMemberships(prisma.remediationHistory, 'user'),
    reportGenerators: await countMissingOrganizationMemberships(prisma.report, 'user'),
    invitationCreators: await countMissingOrganizationMemberships(prisma.organizationInvitation, 'creator')
  };

  const report = {
    mode: 'read-only',
    generatedAt: new Date().toISOString(),
    batchSize: BATCH_SIZE,
    unassignedTenantRecords: unassigned,
    recordsWithoutMatchingUserMembership,
    crossOrganizationRelations: {
      findingsWithMismatchedAssetVulnerabilityOrScan: findingsWithCrossOrganizationRelations,
      historyWithMismatchedFinding: historyWithCrossOrganizationFindings
    },
    interpretation: {
      basicTenantChecksPass:
        Object.values(unassigned).every(count => count === 0) &&
        findingsWithCrossOrganizationRelations === 0 &&
        historyWithCrossOrganizationFindings === 0 &&
        Object.values(recordsWithoutMatchingUserMembership).every(count => count === 0) &&
        Object.values(duplicateTenantScopedIdentities).every(result => result.duplicateGroups === 0),
      note: 'A zero result is a necessary preflight signal, not approval to migrate. Review complete user-membership ownership, backups, restore evidence, and the target database migration separately. Duplicate identity samples are limited to ten groups per identity type.'
    }
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.interpretation.basicTenantChecksPass) process.exitCode = 2;
}

runTenantPreflight()
  .catch(error => {
    console.error('Tenant migration preflight failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
