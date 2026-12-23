# Architecture

## Runtime

- React 18 + Vite browser application.
- Express 4 API under `/api`.
- Prisma Client 5 with SQLite for local development and CI.
- Vite proxies `/api` to Express during development.

## Authentication and organization context

1. Signup creates a global user, a private organization, and an OWNER membership in one transaction.
2. Login verifies the password and selects a membership (oldest by default, or a requested organization ID only if the user belongs to it).
3. JWT contains user ID and active organization ID. The role claim is informational; authorization uses the membership loaded from the database.
4. Every protected request verifies that the user still has an active membership in the token's organization. The middleware derives `req.user.orgId`, `req.user.role`, and `req.organization` from that database record.
5. Workspace switching verifies membership before issuing a new scoped token.

## Organization data model

- `Organization` owns memberships and customer records.
- `OrganizationMembership` stores one role per user per organization.
- Roles are OWNER, ADMIN, ANALYST, and MEMBER.
- `OrganizationInvitation` stores a SHA-256 token hash, invited email, permitted role, creator, expiry, and acceptance timestamp. The raw token is returned once and is not persisted.
- Assets, scans, imported vulnerability metadata, findings, remediation history, and reports carry organization IDs.
- Vulnerability definitions are tenant-owned because scanner-provided descriptions and titles may contain customer-specific context.

## Tenant enforcement

Controllers scope all customer-data reads, writes, dashboard aggregates, assignment checks, audit events, scan history, and PDF/CSV exports to the active organization. Assignee selection checks membership in the same organization. Cross-organization finding updates return not-found. Organization IDs supplied by clients are never used as proof of access.

Tenant foreign keys remain nullable to support a staged backfill of existing SQLite data. New application writes set organization IDs. The backfill script is fail-closed: it requires an explicitly approved legacy owner, refuses to proceed if any other user has no membership, and does not infer membership from legacy roles or unrelated workspaces. A complete reviewed user/record ownership mapping is still needed for multi-user legacy migration; the script does not yet accept that mapping as input. It clones vulnerability metadata per organization and verifies no customer-owned rows remain unassigned. A reviewed versioned migration must later make these fields non-null and add database-enforced composite uniqueness and relation-consistency constraints.

## Main modules

- `auth.controller.js`: private workspace signup and membership-scoped login.
- `auth.middleware.js`: JWT verification and database-backed membership resolution.
- `workspaces.controller.js`: membership listing, switching, invitation creation/acceptance.
- `scan.controller.js`: tenant-scoped scan ingestion and history.
- `parser.service.js`: CSV and Nessus XML normalization.
- `risk.service.js`: severity and heuristic risk calculations.
- `vuln.controller.js`: tenant-scoped remediation lifecycle.
- `dashboard.controller.js`: tenant-scoped aggregates.
- `report.controller.js`: tenant-scoped PDF and CSV exports.
- `backfill-workspaces.js`: explicit legacy-data assignment and metadata cloning.
- `db.js`: shared Prisma Client.
- `app.js`: Express composition, independent from the process listener for API integration tests.

## Security boundaries and limitations

VulnTrack imports reports supplied by authorized scanners; it does not perform network scanning or exploit validation. Risk scores are prioritization aids, not certified ratings. Remediation history is application-level and not tamper-proof. SQLite is for development/CI; production database selection, reviewed migrations, backups, and restore testing remain outstanding.
