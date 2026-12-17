# Architecture

## Runtime
- React 18 + Vite provides the browser application.
- Express 4 exposes JSON endpoints under `/api`.
- Prisma Client 5 currently uses SQLite for local development and CI.
- Vite proxies `/api` to the local Express process during development.

## Request flow
1. Browser submits credentials to `POST /api/auth/login`.
2. API verifies the password hash and issues a short-lived JWT.
3. Browser keeps the token in application memory and sends it as a Bearer token.
4. API middleware validates signature, issuer, audience, and expiry.
5. Controllers use the shared Prisma client.
6. Scan imports parse and normalize the uploaded report, then commit related database writes in one transaction.

## Main modules
- `auth.controller.js`: registration and login.
- `auth.middleware.js`: JWT verification.
- `scan.routes.js` / `scan.controller.js`: constrained file ingestion.
- `parser.service.js`: CSV and Nessus XML normalization.
- `risk.service.js`: severity and risk calculations.
- `vuln.controller.js`: remediation lifecycle.
- `dashboard.controller.js`: aggregate metrics.
- `report.controller.js`: PDF and CSV exports.
- `db.js`: shared Prisma Client.
- `app.js`: Express application composition, exported independently from the process listener so API integration tests can exercise the real middleware and routes.

## Current workspace boundary

The checked-in application still uses **one shared workspace**. Authenticated users share asset, finding, dashboard, audit, user-directory, scan-history, and report data. ADMIN / ANALYST roles are required for scanner imports; MEMBER accounts can update remediation fields. This is not tenant isolation and must not be used to separate organizations or customers.

## Accepted target: organization-based workspaces

VulnTrack's target architecture is organization-based multi-tenancy. Organization membership will own the role and determine the active workspace. All customer-owned records and every API operation, aggregate, assignment, and export must be scoped to that organization on the server. The client must never choose an arbitrary organization ID as proof of access.

See [TENANCY_DESIGN.md](TENANCY_DESIGN.md) for the accepted authorization model, data model, migration safeguards, and testable acceptance criteria. The design is accepted, but implementation is not yet enabled; the current shared-workspace warning remains in force.

## Data model today

Users import scans. Scans connect to asset-vulnerability records. Asset-vulnerability records link assets and normalized vulnerability definitions and retain remediation state, assignee, due date, and risk score. Remediation history records status changes.

## Design constraints
VulnTrack imports findings from supplied reports; it does not perform network scanning or exploit validation. Risk scores are prioritization aids, not a substitute for analyst judgment.
