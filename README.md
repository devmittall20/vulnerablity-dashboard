# VulnTrack

A defensive vulnerability-management dashboard for importing scanner exports, tracking affected assets, prioritizing remediation, and generating reports.

> **Scope:** VulnTrack manages findings supplied by authorized scanners or uploaded reports. It is not an exploit tool and does not independently scan networks.

## Features

- User registration and sign-in with role-aware access.
- Import XML/Nessus and CSV vulnerability reports.
- Asset inventory and recent scan-import history.
- Explainable risk-priority view using CVSS, asset criticality, and exposure.
- Asset and finding deduplication during imports.
- Severity normalization and explainable risk scoring.
- Remediation command center with configurable project target windows, overdue tracking, and deadline management.
- Evidence timeline showing the actor, timestamp, asset, and status transition for remediation changes.
- Remediation status, assignee, and due-date tracking.
- Dashboard summaries and PDF/CSV exports.
- API hardening, upload limits, and automated tests.

## Project direction and contribution

VulnTrack is being developed as a serious open-source engineering project. The priority is correctness, secure data handling, explainable risk decisions, reproducible development, and useful integrations—not feature count or unsupported production-readiness claims.

- [Engineering roadmap](ROADMAP.md) — milestones, acceptance priorities, and open-source collaboration path.
- [Contributing guide](CONTRIBUTING.md) — focused changes, tests, and pull-request expectations.
- [Architecture](ARCHITECTURE.md) · [Threat model](THREAT_MODEL.md) · [Testing](TESTING.md) · [Security policy](SECURITY.md)

## Verified checks and known limitations

The engineering pull-request branch now includes database-backed API integration tests. CI validates the Prisma schema, generates Prisma Client, runs unit tests, prepares a disposable SQLite database, runs the API integration suite, and builds the frontend. CodeQL runs separately. Always check the latest commit's workflow results before treating checks as passed. Playwright browser tests now cover protected-route redirects, registration, login, MEMBER role display, asset navigation, and sign-out. Broader cross-browser / mobile coverage and production database validation remain outstanding. SQLite is currently the local-development / CI database, and the application imports authorized scanner reports rather than actively scanning networks.

## Workspace boundary

The current app is a **single shared workspace**. Authenticated accounts share asset, finding, dashboard, audit, user-directory, and report data. ADMIN / ANALYST roles are required for scanner imports, while MEMBER accounts can update remediation fields. This is not multi-tenant isolation and must not be used to separate organizations or customers.

## Requirements

- Node.js 20+
- npm
- SQLite (local development) through Prisma

## Quick start

1. Copy `.env.example` to `.env` and set a unique `JWT_SECRET` (at least 32 characters).
2. Install dependencies: `npm install`
3. Generate Prisma Client: `npm run db:generate`
4. Create/update the local database: `npm run db:push`
5. Start frontend and API: `npm run dev`
6. Open the Vite URL shown in the terminal (normally http://localhost:5173).

The frontend proxies `/api` requests to the Express API on port 5000.

## Environment

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode |
| `PORT` | API port (default 5000) |
| `JWT_SECRET` | Required signing secret; never commit it |
| `DATABASE_URL` | Prisma SQLite URL |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins |
| `MAX_UPLOAD_MB` | Maximum scan upload size (default 10 MB) |

## Scripts

- `npm run dev` — frontend and API development servers
- `npm run build` — production frontend build
- `npm start` — API server
- `npm test` — unit tests
- `npm run test:integration` — database-backed API tests (enable with `RUN_DB_INTEGRATION=true` and a disposable database)
- `npm run test:e2e` — Playwright browser tests (Chromium required)
- `RUN_DB_INTEGRATION=true npm run test:integration` — database-backed API integration tests (use a disposable test database only)
- `npm run db:validate` — validate Prisma schema
- `npm run db:generate` — generate Prisma Client
- `npm run db:push` — apply schema to a development database

## Roles

- `MEMBER`: view findings and reports; manage permitted remediation fields.
- `ANALYST`: member capabilities plus scan imports.
- `ADMIN`: administrative role; assign it only through a trusted, local administrative procedure.

Public registration always creates a `MEMBER`. Never accept a role from a public request. To promote a verified account, set `ADMIN_EMAIL` to its exact email in a trusted local environment and run `npm run admin:promote`.

## Import formats

CSV accepts common headers such as `IP`, `IP Address`, `Hostname`, `OS`, `Title`, `Vulnerability`, `CVE`, `Severity`, `CVSS`, `Description`, and `Remediation`.

Nessus XML imports use report hosts and report items. Unsupported or empty files are rejected; the importer never invents sample findings.

## Security notes

- Keep `.env` private and use a long, random JWT secret.
- Run behind HTTPS in production.
- Configure `CLIENT_ORIGIN` to exact trusted origins.
- The checked-in Prisma schema currently targets SQLite for local development. Before a concurrent production deployment, migrate and test the Prisma provider against a managed database, then configure backups and least-privilege credentials.
- Tokens are kept in application memory; a page refresh signs the user out.
- Uploaded reports may contain sensitive infrastructure information. Restrict access and retention. Imports are parsed from bounded in-memory buffers; file uploads are size-limited and scan imports are rate-limited.
- Asset, scan-history, audit, vulnerability, user-directory, dashboard, remediation-update, and report-export endpoints have per-client request limits. These in-process limits are a baseline; use a shared rate-limit store when deploying multiple API instances.
- Email input validation avoids complex backtracking expressions. Remediation status and its history entry are written in the same database transaction, with the current status read inside that transaction.
- Review `SECURITY.md` before deploying.

## Quality checks

`npm test`, `npm run db:validate`, and `npm run build` are the minimum local checks. CI additionally pushes the Prisma schema to a disposable SQLite database, runs the API integration suite, installs Chromium, and runs Playwright browser tests.

## License

No license has been selected yet. Until one is added, standard copyright applies.

## Hackathon demo dataset (local development only)

VulnTrack includes a clearly labelled synthetic dataset to make a repeatable live demonstration possible without importing real customer or infrastructure data.

1. Create a local account through the registration screen.
2. In a local, non-production `.env`, set:
   ```env
   ENABLE_DEMO_SEED=true
   DEMO_USER_EMAIL=your-existing-local-account@example.com
   ```
3. Run `npm run demo:seed`.
4. Open Dashboard, Assets, Risk Intelligence, Remediation Center, and Audit Timeline.

The seed command refuses to run in production, requires explicit opt-in, and uses reserved documentation IP addresses (192.0.2.0/24). All seeded findings are labelled `DEMO` and are synthetic examples, not real scan results. The command does not create a default password or administrator account.
