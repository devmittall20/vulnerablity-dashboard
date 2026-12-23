# Organization-based workspace architecture

**Status:** Core application enforcement implemented on the PR branch; full production migration and independent verification remain pending.

## Decision

VulnTrack uses organization-based workspaces. A user may belong to multiple organizations. A role is granted per organization membership, not globally. Assets, scans, imported vulnerability metadata, findings, remediation records, audit events, and reports are scoped to one organization.

## Implemented behavior

- Public signup creates a private workspace and an OWNER membership in one database transaction. Caller-supplied role and organization fields are ignored.
- Login selects the user's oldest membership by default, or a requested `organizationId` only when a matching membership exists.
- Protected-request middleware verifies the JWT and reloads the membership from the database on every request. The active organization and role are derived from that record; stale JWT role claims are not trusted.
- Users can list memberships, switch workspaces through a membership-checked endpoint, create invitations, and accept invitations.
- Invitation tokens are random, stored only as SHA-256 hashes, expire after seven days, require an exact account-email match, and are claimed atomically. The raw token is returned once because no email delivery provider is configured.
- OWNER can invite ADMIN / ANALYST / MEMBER. ADMIN can invite ANALYST / MEMBER. OWNER, ADMIN, and ANALYST can import scanner reports. MEMBER cannot import.
- Application queries scope assets, scans, findings, vulnerability metadata, audit events, dashboard aggregates, assignee lookup, member directory, and PDF/CSV exports to the active organization.
- Cross-workspace finding updates return not-found.
- The sidebar exposes a workspace selector when the user has multiple memberships, and the Workspace & Team page lets owners/admins create invitation links and lets users view workspace members.
- The protected invitation acceptance page preserves its destination through login and registration, accepts the invitation, and switches into the newly joined workspace.
- The legacy backfill command is deliberately fail-closed: it assigns unowned records only to the explicitly approved legacy workspace, adds at most the explicitly selected legacy owner, and refuses to proceed while any other user without a membership remains unmapped. It does not yet implement a per-user/per-record ownership-mapping input; that reviewed mapping is still required before a multi-user legacy migration can be safely completed. It clones imported vulnerability metadata per workspace and verifies that customer-owned rows are assigned.

## Data model

- `Organization` and `OrganizationMembership` hold tenant identity and per-workspace roles.
- `OrganizationInvitation` stores invitation metadata and a hashed token.
- `Asset`, `Scan`, `Vulnerability`, `AssetVulnerability`, `RemediationHistory`, and `Report` have organization references.
- Vulnerability metadata is tenant-owned because scanner-provided titles and descriptions may include customer-specific information.
- Tenant indexes support organization-scoped queries.

## Remaining production-hardening work

See [Production tenant migration plan](PRODUCTION_MIGRATION_PLAN.md) for the required ownership, database-integrity, cutover, rollback, and acceptance review gates. It is a planning document, not an executable migration.

The organization foreign keys are nullable temporarily so existing SQLite databases can be upgraded and backfilled in stages. New application writes set organization IDs; protected queries filter by the active organization and therefore ignore unassigned records.

Before production:
1. Back up the database and verify restore.
2. Apply a reviewed, versioned migration that backfills all customer records and makes organization references non-null.
3. Review the duplicate-identity report from tenant preflight, resolve every duplicate group deliberately, then add database-enforced composite uniqueness for asset IP, vulnerability identity, and asset/finding identity within each organization.
4. Add composite relation constraints or equivalent transactional validation to ensure a finding's asset, scan, and assignee all belong to the same organization.
5. Add invitation expiry, replay, cross-tenant read/write/export, role-escalation, and concurrency tests; run the full CI matrix.
6. Select a supported production database, versioned migration path, backup/restore policy, and deployment runbook. Do not use `prisma db push` in production.

The backfill script is explicit and does not run at application startup. For a legacy shared database, select `LEGACY_OWNER_EMAIL` deliberately. In production, the script also requires `CONFIRM_LEGACY_WORKSPACE_BACKFILL=true`; that flag does not replace a tested backup or maintenance approval.

## Security acceptance tests

The database-backed API suite exercises two organizations using the same asset IP, tenant-specific vulnerability records, scoped listings and exports, cross-tenant update rejection, invitation acceptance, and workspace switching. CI results must be checked for the current commit before calling these tests passed.

## Non-goals and limitations

VulnTrack does not perform active network scanning. The risk score remains a project heuristic, audit history is application-level and not tamper-proof, and SQLite remains local-development/CI only. Implementing organization IDs in the schema is not by itself proof of production-grade isolation; the remaining database constraints and operational controls above are required.

## Read-only migration preflight

Run `npm run db:tenant-preflight` against the exact database snapshot being considered for migration. The command reads in batches and reports:

- Unassigned tenant references across assets, scans, vulnerability metadata, findings, remediation history, and reports.
- Findings whose asset, vulnerability metadata, or scan organization differs from the finding organization, including a null related organization ID when the finding itself is assigned.
- Remediation-history rows whose finding organization differs from the history organization, including a null related organization ID when the history row is assigned.
- Scan importers, finding assignees, remediation actors, report generators, and invitation creators who do not have a membership in the row's organization (optional, unassigned finding assignees are ignored).
- Duplicate tenant-scoped identity groups and excess rows for assets grouped by `(organization_id, ip_address)`, vulnerabilities grouped by `(organization_id, title, cve_id)`, and findings grouped by `(organization_id, asset_id, vulnerability_id)`. The report includes up to ten sample groups per identity type; null organization IDs are included so legacy duplicates are visible.

The command does not mutate data. It exits with status 2 when it detects unassigned tenant records, checked cross-organization relationships, or missing memberships for the selected user-linked records. A null related organization ID is counted as a mismatch when its parent record already has an organization ID. A zero result is only a necessary signal: it does not validate complete user-membership ownership, backup integrity, restoreability, or production migration readiness. Those checks and a reviewed migration remain mandatory.

The current backfill command assigns every unassigned customer record (including vulnerability metadata) to one `legacy-shared-workspace`. It creates at most one membership: the explicitly selected `LEGACY_OWNER_EMAIL` account, and preserves that account's existing role on reruns. Any other user with no workspace membership blocks the entire operation. Users who already belong to other workspaces are not automatically added to the legacy workspace, so records assigned there may remain inaccessible to those users until a complete, reviewed per-user/per-record ownership migration is implemented. Selecting a legacy owner does not prove that this single-workspace assignment is correct for a multi-user database. Do not run this command on production data until the data owner has approved the ownership mapping and the separate production migration gates have been met.
