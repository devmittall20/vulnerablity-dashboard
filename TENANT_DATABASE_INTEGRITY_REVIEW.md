# Tenant database integrity design review

**Status: staged schema hardening in progress — not a production migration.**
**Scope:** PR #1, branch engineering/production-readiness.
**Initial reviewed baseline:** 9f0ae4a88db4fa4577d4b64ba8e243df741af3d8.

This document records the design and safety gates for tenant integrity. It does not select a production database, authorize legacy backfill, or authorize production DDL.

## 1. Current schema findings and implemented first stage

The Prisma datasource remains SQLite. Tenant-owned models still have nullable organization_id fields: Asset, Scan, Vulnerability, AssetVulnerability, RemediationHistory, and Report.

The schema now adds candidate unique keys on (id, organization_id) for Asset, Scan, Vulnerability, and AssetVulnerability. It also models composite relations so a finding's asset_id, vulnerability_id, and scan_id must match the finding's organization_id; remediation history's asset_vuln_id must match its own organization_id.

**Important limitation:** these relations are optional because tenant keys remain nullable for legacy staging. A composite foreign key with a NULL component does not establish ownership for that row. The new constraints are intended to reject mismatched non-null tenant relationships; they do not prove every legacy row has an organization. Prisma validation, generated SQL inspection, and database-backed negative tests on the exact commit are still required before calling this verified.

OrganizationMembership already has a unique constraint on (organization_id, user_id). The schema does not yet enforce membership for scan importers, finding assignees, remediation actors, report generators, or invitation creators. Application checks and database membership constraints both need review.

## 2. Target invariants

After an approved backfill and cutover, the database must reject:
1. Tenant-owned rows with a missing organization.
2. Duplicate tenant membership pairs.
3. Duplicate asset identities under the approved normalization rule.
4. Duplicate vulnerability identities under a documented nullable-CVE/title rule.
5. Duplicate finding identities under the approved repeat-finding policy.
6. A finding linked to an asset, vulnerability, or scan from another organization.
7. Remediation history linked to a finding from another organization.
8. User-linked records whose actor/assignee is not a member of the row's organization, where required by product semantics.

A foreign key from a child organization_id to Organization.id alone is insufficient for same-tenant relation invariants.

## 3. Relational pattern

For tenant-owned parent tables, add a candidate key/unique constraint on (id, organization_id). Tenant-scoped child relations should use composite foreign keys containing the child's organization ID and referencing the parent's matching pair:
- Finding (asset_id, organization_id) → Asset (id, organization_id).
- Finding (vulnerability_id, organization_id) → Vulnerability (id, organization_id).
- Finding (scan_id, organization_id) → Scan (id, organization_id).
- Remediation history (asset_vuln_id, organization_id) → Finding (id, organization_id).

For user membership, consider composite references to membership (organization_id, user_id), with nullable-assignee and historical/system-actor semantics handled explicitly. Do not add these until their behavior is understood and tested.

The exact Prisma model syntax and generated DDL must be validated against the selected provider and Prisma version. If Prisma cannot express a required constraint, use a reviewed provider-specific SQL migration and database integration tests.

## 4. Identity and uniqueness policy decisions

Do not add domain-identity uniqueness constraints until these rules are decided and existing duplicates are reviewed:
- Asset identity: IP canonicalization; whether hostname participates; treatment of IPv6, ports, and multiple assets sharing an address.
- Vulnerability identity: whether a non-null CVE ID is authoritative; how records without CVE IDs are deduplicated; title normalization.
- Finding identity: whether the same asset/vulnerability pair may recur across scans or over time. If recurrence is supported, uniqueness on only (organization_id, asset_id, vulnerability_id) would be incorrect.

Never silently delete or merge duplicate records. Every duplicate group needs an approved disposition.

## 5. Safe staged migration

1. Select and record the production database provider/version and supported Prisma version.
2. Take a backup and successfully rehearse a restore in an isolated environment.
3. Freeze writes for the final ownership snapshot, or separately review a dual-write/cutover strategy.
4. Run read-only tenant preflight against the exact snapshot and retain the full output.
5. Review all unassigned tenant rows, cross-tenant relationships, user-membership gaps, and every duplicate group. Capped duplicate samples are not a complete duplicate export.
6. Obtain explicit data-owner approval for a complete ownership mapping. Do not infer ownership from email domains, global roles, or unrelated memberships.
7. Apply a reviewed, versioned migration that adds supporting keys/indexes and provider-appropriate transitional structures.
8. Backfill only from the approved mapping, preserving source records and recording row counts/checkpoints.
9. Re-run independent integrity queries and compare counts with the approved baseline.
10. Enforce non-null tenant keys and all required composite same-tenant foreign keys/uniqueness constraints.
11. Run database-level negative tests proving cross-tenant inserts and updates are rejected by the database itself.
12. Run API and browser tests on the exact release commit, then complete smoke tests and obtain deployment-owner sign-off.

Any unexplained ownership, row-count difference, or failed constraint test is a stop condition.

## 6. Provider-specific concerns

SQLite remains the development/CI database. Do not assume SQLite behavior or Prisma-generated DDL is an adequate proxy for the eventual production engine. Test SQLite foreign-key enforcement and migration behavior explicitly if it is ever selected for production.

If PostgreSQL or another server database is selected, review its exact constraint, index, transaction, locking, and online-migration behavior before authoring DDL. This document does not select a provider.

## 7. Acceptance evidence

The release record must contain:
- Approved provider/version and reviewed migration artifact.
- Complete, approved ownership mapping and duplicate-resolution record.
- Verified backup and restore evidence.
- Zero unexplained unassigned tenant rows or cross-tenant relationships.
- Database-enforced negative tests for cross-tenant relations and uniqueness.
- Passing unit, integration, and browser E2E checks on the exact release SHA.
- Production smoke-test and operational sign-off.

CI/CodeQL success does not replace data-integrity or operational acceptance evidence.

## 8. Explicitly out of scope

This design does not execute a production migration, mutate production data, assign legacy ownership, select a production database or license, or declare the product production-ready.
