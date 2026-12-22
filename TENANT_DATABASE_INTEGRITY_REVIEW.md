# Tenant database integrity design review

**Status: design review proposal — not an executable migration.**
**Scope:** PR #1, branch `engineering/production-readiness`.
**Reviewed baseline:** PR head `9f0ae4a88db4fa4577d4b64ba8e243df741af3d8`.

This document records the database-integrity design required before a production tenant migration. It does not select a production database, authorize data backfill, or authorize production DDL.

## 1. Current schema findings

The current Prisma datasource is SQLite. Tenant-owned models have nullable `organization_id` fields: `Asset`, `Scan`, `Vulnerability`, `AssetVulnerability`, `RemediationHistory`, and `Report`. Their organization relations reference only `Organization.id`.

The schema has tenant-prefixed lookup indexes, but indexes are not uniqueness constraints. In particular, the current schema does not enforce that a finding's asset, vulnerability, and scan belong to the same organization, nor that remediation history belongs to the same organization as its finding. User-linked relations (importer, assignee, actor, report generator, invitation creator) also need an organization-membership invariant.

`OrganizationMembership` already has a unique constraint on `(organization_id, user_id)`. Invitation tokens have a unique hash. These do not close the remaining cross-tenant relation gaps.

## 2. Target invariants

After an approved backfill and cutover, the database must reject:

1. Tenant-owned rows with a missing organization.
2. Duplicate tenant membership pairs.
3. Duplicate asset identities under the approved normalization rule.
4. Duplicate vulnerability identities under a documented nullable-CVE/title rule.
5. Duplicate finding identities under the approved repeat-finding policy.
6. A finding linked to an asset, vulnerability, or scan from another organization.
7. Remediation history linked to a finding from another organization.
8. An importer, assignee, remediation actor, report generator, or invitation creator who is not a member of the row's organization, where the product's relationship semantics require membership.

A foreign key from a child `organization_id` to `Organization.id` alone is insufficient for invariants 6–8.

## 3. Recommended relational pattern

For tenant-owned parent tables, add a candidate key/unique constraint on `(id, organization_id)`. For each tenant-scoped child relation, use a composite foreign key that includes the child's organization ID and references the parent's `(id, organization_id)` key. For example:

- Finding `(asset_id, organization_id)` → Asset `(id, organization_id)`.
- Finding `(vulnerability_id, organization_id)` → Vulnerability `(id, organization_id)`.
- Finding `(scan_id, organization_id)` → Scan `(id, organization_id)`.
- Remediation history `(asset_vuln_id, organization_id)` → Finding `(id, organization_id)`.

For user membership, consider a composite reference from `(organization_id, assigned_to)` to membership `(organization_id, user_id)`, with nullable-assignee semantics handled explicitly. Apply equivalent membership constraints to importer, actor, report generator, and invitation creator only after confirming whether historical/system actors are permitted.

The exact Prisma model syntax and generated DDL must be validated against the selected database provider and Prisma version. If Prisma cannot express a required constraint, use a checked-in provider-specific SQL migration and database integration tests. Do not rely on application-only checks as a substitute.

## 4. Identity and uniqueness policy decisions

Do not add uniqueness constraints until these rules are explicitly decided and existing duplicates are reviewed:

- **Asset identity:** whether IP addresses are canonicalized; whether hostname participates; treatment of IPv6, ports, and multiple assets sharing an address.
- **Vulnerability identity:** whether a non-null CVE ID is authoritative; how records without CVE IDs are deduplicated; whether title comparison is case/whitespace normalized.
- **Finding identity:** whether the same asset/vulnerability pair may legitimately recur across scans or over time. If recurrence is supported, a simple unique key on `(organization_id, asset_id, vulnerability_id)` is incorrect; include the appropriate scan/version identity or use another documented model.

A uniqueness migration must not silently delete or merge records. Every duplicate group needs an approved disposition.

## 5. Safe staged migration

1. Select and record the production database provider/version and supported Prisma version.
2. Take a production backup and successfully rehearse a restore into an isolated environment.
3. Freeze writes for the final ownership snapshot, or separately review a dual-write/cutover strategy.
4. Run the read-only tenant preflight against the exact snapshot; retain the full output.
5. Review all unassigned tenant rows, cross-tenant relationships, user-membership gaps, and every duplicate group. The existing preflight's capped duplicate samples are not a complete duplicate export.
6. Obtain explicit data-owner approval for a complete ownership mapping. Do not infer ownership from email domains, global roles, or unrelated memberships.
7. Apply a versioned migration that first adds supporting keys/indexes and any nullable transitional structures required by the provider.
8. Backfill only from the approved mapping, preserving source records and recording row counts/checkpoints.
9. Re-run independent integrity queries and compare counts with the approved baseline.
10. Enforce non-null tenant keys and composite same-tenant foreign keys/uniqueness constraints.
11. Run database-level negative tests that attempt cross-tenant inserts and updates and verify that the database itself rejects them.
12. Run API and browser tests on the exact release commit, then complete operational smoke tests and obtain deployment-owner sign-off.

Any unexplained ownership, row-count difference, or failed constraint test is a stop condition.

## 6. Provider-specific concerns

The repository currently uses SQLite for development/CI. Do not assume that SQLite behavior or Prisma-generated DDL is an adequate proxy for the eventual production engine. SQLite table-rebuild behavior, foreign-key enforcement configuration, and migration semantics must be tested explicitly if SQLite is ever a production target.

If PostgreSQL or another server database is selected, review its exact constraint, index, transaction, locking, and online-migration behavior before authoring DDL. Do not select a provider implicitly through this design document.

## 7. Acceptance evidence

This work is not complete until the release record contains:

- Approved provider/version and reviewed migration artifact.
- Complete, approved ownership mapping and duplicate-resolution record.
- Verified backup and restore evidence.
- Zero unexplained unassigned tenant rows or cross-tenant relationships.
- Database-enforced negative tests for cross-tenant relations and uniqueness.
- Passing unit, integration, and browser E2E checks on the exact release SHA.
- Production smoke-test and operational sign-off.

CI/CodeQL success is useful but does not prove these data-integrity or operational conditions.

## 8. Explicitly out of scope

This design does not execute a migration, mutate production data, assign legacy ownership, select a production database, select an open-source license, or declare the product production-ready.
