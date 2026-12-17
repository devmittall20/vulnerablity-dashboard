# Architecture

## Runtime
- React 18 + Vite provides the browser application.
- Express 4 exposes JSON endpoints under `/api`.
- Prisma Client 5 uses SQLite for local development.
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

## Workspace and authorization boundary

The current data model is a **single shared workspace**, not multi-tenant. Authenticated users can view the shared asset, finding, dashboard, audit, user-directory, and report data. ADMIN / ANALYST roles are required for scanner imports; ordinary MEMBER accounts can still update remediation fields. This is appropriate only for a trusted team that intentionally shares one workspace. Do not deploy this as an organization-isolated SaaS service. Tenant isolation and object-level authorization are not implemented and must be designed and tested before multi-organization use.

## Data model
Users import scans. Scans connect to asset-vulnerability records. Asset-vulnerability records link assets and normalized vulnerability definitions and retain remediation state, assignee, due date, and risk score. Remediation history records status changes.

## Design constraints
VulnTrack imports findings from supplied reports; it does not perform network scanning or exploit validation. Risk scores are prioritization aids, not a substitute for analyst judgment.
