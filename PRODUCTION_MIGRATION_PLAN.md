# Production tenant migration plan

**Status: planning document only — not an executable migration.**

This document defines the review gates for moving VulnTrack from the current nullable-tenant staging schema to a production database with database-enforced tenant integrity. No production database provider has been selected, no production schema migration is approved, and this document must not be interpreted as authorization to run a migration.

## 1. Non-negotiable safety rules

- Never run `prisma db push` against a production database.
- Never run the legacy backfill against production without a verified backup, a tested restore, a named maintenance window, and explicit approval from the data owner.
- Never infer ownership from a user's global/legacy role, email domain, or current membership in an unrelated workspace.
- Never assign unowned records to the first administrator or to every user.
- Never drop legacy columns, tables, or records as part of a convenience cleanup.
- Stop if preflight output is incomplete, a relationship is unexplained, or row counts differ unexpectedly.
- Keep application writes disabled during the final backfill and constraint-enforcement window unless a separately reviewed dual-write/cutover design exists.

## 2. Decisions required before implementation

The maintainer and deployment owner must record:

| Decision | Required evidence |
| --- | --- |
| Production database provider and supported version | Provider/version, operational owner, and Prisma compatibility review |
| Migration execution mechanism | Versioned migration tool and immutable migration artifact |
| Backup and restore | Backup identifier, restore-test timestamp, measured restore result |
| Tenant ownership mapping | Approved mapping of every legacy record group to one organization |
| Duplicate resolution | Explicit disposition for every duplicate identity group |
| Downtime/cutover | Maintenance window, write freeze, rollback deadline, and communications owner |
| Integrity constraints | Reviewed DDL for tenant keys, unique identities, and same-tenant relations |
| Observability | Pre/post row counts, integrity queries, logs, and alert owner |

Do not begin implementation while any required decision is unresolved.

## 3. Inventory and ownership review

1. Identify the exact database snapshot and application commit being migrated.
2. Take a backup and restore it into an isolated environment. Record checksums/identifiers and verify the restored database is readable.
3. Run `npm run db:tenant-preflight` against the restored snapshot.
4. Preserve the complete JSON output with the migration review record.
5. Review all unassigned records, cross-organization relations, missing user memberships, and duplicate identity groups.
6. Produce an explicit ownership mapping for assets, scans, vulnerability metadata, findings, remediation history, and reports.
7. Review user-linked records separately: scan importers, finding assignees, remediation actors, report generators, and invitation creators.
8. Resolve ambiguous ownership manually with the data owner. Do not use automated heuristics to grant workspace access.

The current preflight is a necessary diagnostic, not a complete ownership proof. Its duplicate samples are capped; inspect all duplicate groups using a separately reviewed export/query before approving the migration.

## 4. Target database integrity design

The target schema must be reviewed against the selected provider before writing DDL. At minimum, the design must enforce:

- Required organization IDs for all tenant-owned records after backfill.
- Unique membership per `(organization_id, user_id)`.
- Unique asset identity per `(organization_id, normalized_ip_address)`, after the normalization policy is explicitly chosen.
- Unique vulnerability identity per organization using a documented identity rule for nullable CVE IDs and titles.
- Unique finding identity per `(organization_id, asset_id, vulnerability_id)`, if repeated findings are not a supported product concept. If repeat findings are valid, define the actual uniqueness key instead.
- Same-organization relationships for finding → asset, vulnerability, and scan.
- Same-organization relationship for remediation history → finding.
- Same-organization membership for scan importer, optional finding assignee, remediation actor, report generator, and invitation creator.
- Foreign-key behavior for organization deletion, membership deletion, and invitation deletion.

A simple foreign key from `organization_id` to `Organization.id` does not prove that related records share the same organization. Prefer composite foreign keys backed by matching unique keys where supported. If the chosen provider or Prisma schema cannot express a required constraint, use a reviewed provider-specific migration and add database integration tests that exercise the actual constraint.

Do not create the constraints until all legacy rows satisfy them and all duplicate groups have an approved resolution.

## 5. Staged cutover sequence

1. Freeze writes and record the application commit, database snapshot, and expected row counts.
2. Take the final backup and verify its restore in the isolated environment.
3. Run preflight again against the exact frozen snapshot.
4. Apply the reviewed versioned migration that introduces any required supporting indexes/keys without deleting data.
5. Apply the approved ownership mapping and backfill in a transaction or a provider-appropriate resumable process with documented checkpoints.
6. Clone tenant-owned vulnerability metadata where a finding's organization differs from its metadata record, preserving the original record until the mapping is verified.
7. Re-run all preflight and independent integrity queries. Compare row counts and duplicate totals with the approved baseline.
8. Enforce non-null tenant keys and same-tenant relation constraints.
9. Run database-backed integration tests against the target database engine, including deliberate cross-tenant insert/update attempts that must be rejected by the database.
10. Deploy the application version compatible with the target schema, then run smoke tests for signup, workspace switching, imports, findings, assignments, remediation history, and exports.
11. Re-enable writes only after the deployment owner signs off.

Any failed check is a stop condition. Do not bypass a constraint to make deployment proceed.

## 6. Rollback and recovery

The rollback plan must be provider-specific and rehearsed before production execution. It must state:

- The exact point after which rollback requires restoring the pre-migration backup.
- How writes are frozen and how post-cutover writes are preserved or deliberately discarded.
- How the previous application version is paired with the restored schema.
- Who can authorize restore and who verifies data integrity afterward.

Do not assume that reversing DDL is safe after application writes have resumed. If the target migration is not safely reversible, the tested backup/restore procedure is the rollback.

## 7. Acceptance evidence

The migration review is complete only when all of the following are attached to the release record:

- Approved ownership mapping and duplicate-resolution record.
- Successful backup restore evidence.
- Reviewed, versioned migration artifact and checksum.
- Zero unexplained unassigned tenant records.
- Zero unexplained cross-tenant relations.
- Zero unexplained missing user memberships.
- Zero unresolved duplicate identity groups.
- Database-enforced negative tests for cross-tenant relations and uniqueness.
- Passing unit, API integration, and browser E2E checks on the exact release commit.
- Production smoke-test results and operational sign-off.

CI and CodeQL success are useful evidence, but do not replace these migration and operational acceptance criteria.

## 8. Current project status

As of this plan's creation:

- The application schema still uses SQLite and nullable tenant references for staged legacy backfill.
- CI and CodeQL results must be checked against the exact PR head SHA; a previous commit's green checks do not validate a later documentation or code commit.
- The current `backfill-workspaces.js` does not consume a complete per-user/per-record ownership mapping. It assigns all unassigned tenant records to one `legacy-shared-workspace` and grants membership only to the explicitly selected legacy owner. This is not sufficient evidence for a multi-user/multi-tenant legacy database; do not run it on production until the data owner has approved that assignment or a mapping-aware migration has been implemented and reviewed.
- A production database provider and production migration artifact have not been selected or approved.
- Legacy ownership decisions, backup/restore evidence, and production operational sign-off remain outstanding.

**Conclusion:** this plan is a review checklist. It does not authorize production migration and does not make VulnTrack production-ready.
