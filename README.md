# VulnTrack

A defensive vulnerability-management dashboard for importing authorized scanner exports, tracking affected assets, prioritizing remediation, and coordinating remediation across isolated organization workspaces.

> **Scope:** VulnTrack manages findings supplied by authorized scanners or uploaded reports. It is not an exploit tool and does not independently scan networks.

## Features

- Private organization workspace created at public signup; new user is OWNER only within that workspace.
- Organization-scoped membership roles: OWNER, ADMIN, ANALYST, MEMBER.
- Secure, expiring, single-use invitations with a Workspace & Team page, authenticated acceptance flow, and verified workspace switching.
- Server-side tenant scoping for assets, scans, findings, vulnerability metadata, audit history, members, dashboard aggregates, assignments, and exports.
- Import XML/Nessus and CSV vulnerability reports.
- Explainable risk-priority view using CVSS, asset criticality, and exposure.
- Remediation Center, project target windows, overdue tracking, deadlines, and status updates.
- Application-level audit timeline for remediation status changes.
- PDF/CSV exports, bounded uploads, API hardening, unit/API/E2E tests.

## Project direction and contribution

The priority is correctness, secure data handling, explainable risk decisions, reproducible development, and useful integrations—not feature count or unsupported production-readiness claims.

- [Engineering roadmap](ROADMAP.md)
- [Production tenant migration plan](PRODUCTION_MIGRATION_PLAN.md) — review gates only; not an executable migration.
- [Contributing guide](CONTRIBUTING.md)
- [Architecture](ARCHITECTURE.md) · [Tenant design](TENANCY_DESIGN.md) · [Threat model](THREAT_MODEL.md) · [Testing](TESTING.md) · [Security policy](SECURITY.md) · [API reference](API_DOCUMENTATION.md)

## Verification and known limitations

Check the latest PR branch CI and CodeQL runs before relying on a verification claim. The current engineering branch has passing CI and CodeQL workflows for its latest verified commit; these automated checks are not a security certification. Tenant-isolation tests are included in the database-backed API suite.

**Not production-ready yet:** tenant foreign keys remain nullable for staged legacy backfill; a reviewed migration must make them mandatory and add database-enforced composite uniqueness and relation consistency. SQLite remains local-development/CI only. A production database, reviewed versioned migrations, backups/restore tests, operational deployment review, and an explicit open-source license decision remain outstanding.

Risk scores are project heuristics, remediation target windows are project defaults rather than regulatory SLAs, and audit history is application-level rather than tamper-proof.

## Requirements

- Node.js 20+
- npm
- SQLite through Prisma for local development and CI

## Quick start — fresh local database

1. Copy `.env.example` to `.env` and set a unique random `JWT_SECRET` (at least 32 characters).
2. Install dependencies: `npm ci`
3. Generate Prisma Client: `npm run db:generate`
4. Create/update the local database: `npm run db:push`
5. Start frontend and API: `npm run dev`
6. Register a new account. Signup creates a private workspace with the new account as OWNER.

## Existing database upgrade — do not skip the backup

The tenant schema adds nullable organization references so legacy data can be assigned deliberately. Do not run this against production without a tested backup and restore.

1. Stop the application and make a verified backup of the existing database.
2. Deploy the tenant-aware code and run `npm run db:generate`.
3. Apply the development schema update with `npm run db:push` (do not use `db push` for production).
4. For a legacy database, choose the exact existing account that should own the old shared workspace and set:
   ```env
   LEGACY_OWNER_EMAIL=verified-existing-account@example.com
   ```
5. Run `npm run db:backfill-workspaces`. It creates/uses a clearly named legacy workspace, adds memberships only for accounts with no existing workspace membership (plus the explicitly selected legacy owner), assigns unscoped customer records, and clones imported vulnerability metadata into the appropriate workspace. It does not give newly registered accounts automatic access to legacy data.
6. Verify the reported unassigned-record count is zero, test login and access for the legacy owner, and inspect the migrated records before reopening access.

For production, the script also requires `CONFIRM_LEGACY_WORKSPACE_BACKFILL=true`; this explicit flag does not replace a backup, restore test, maintenance plan, or review. If no `LEGACY_OWNER_EMAIL` is provided, the script preserves legacy roles but does not invent an OWNER. Existing users who already have a workspace are not silently added to the legacy workspace; only the exact LEGACY_OWNER_EMAIL account is added if explicitly selected.

## Workspace roles

- `OWNER`: full workspace control, can invite ADMIN / ANALYST / MEMBER, and can import reports.
- `ADMIN`: can invite ANALYST / MEMBER and import reports.
- `ANALYST`: can import scanner reports.
- `MEMBER`: can view workspace data and perform permitted remediation updates.

Roles are stored on organization memberships, not trusted from public registration or client-supplied organization IDs. A user can belong to multiple workspaces; use the workspace selector in the sidebar to switch. Each switch obtains a new signed token after the server verifies membership.

## Scripts

- `npm run dev` — frontend and API development servers
- `npm run build` — production frontend build
- `npm start` — API server
- `npm test` — unit tests
- `RUN_DB_INTEGRATION=true npm run test:integration` — database-backed API and tenant-isolation tests using a disposable database
- `npm run test:e2e` — Playwright browser tests
- `npm run db:validate` — validate Prisma schema
- `npm run db:generate` — generate Prisma Client
- `npm run db:push` — apply schema to a development database
- `npm run db:backfill-workspaces` — explicit legacy workspace backfill

## Security notes

- Keep `.env` private; use a long, random JWT secret and HTTPS in production.
- Configure `CLIENT_ORIGIN` to exact trusted origins.
- The active workspace is derived from a verified membership on every protected request. Changing a membership role takes effect on the next request.
- Invitations store only token hashes, expire after seven days, are single-use, and require an email match. The token is returned once; share it only through a trusted channel. No email provider is configured.
- Uploaded reports may contain sensitive infrastructure information. Restrict access and retention. Imports are parsed from bounded in-memory buffers and rate-limited.
- In-process rate limits are a baseline; use a shared rate-limit store for multiple API instances.
- Tokens are kept in application memory; a page refresh signs the user out.
- The current schema intentionally allows nullable tenant references during staged migration. Do not treat this as a production migration complete: add non-null constraints and composite integrity constraints through reviewed, versioned migrations before production.
- Review `SECURITY.md` and `THREAT_MODEL.md` before deploying.

## License

No license has been selected. Until one is added, standard copyright applies.

## Synthetic demo dataset

The demo seed is local-development only, requires `ENABLE_DEMO_SEED=true` and `DEMO_USER_EMAIL` for an existing workspace member, uses reserved documentation IP addresses (192.0.2.0/24), and labels every record as synthetic DEMO data. It does not create default credentials.
