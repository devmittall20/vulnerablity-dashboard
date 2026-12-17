# Security Policy

## Supported deployment
Use the latest reviewed branch and deploy only behind HTTPS. Do not expose a development server directly to the public internet.

## Reporting
Do not publish sensitive exploit details or real customer data in public issues. Contact the repository maintainer privately with a concise description, impact, and safe reproduction context.

## Safeguards
- Public registration always creates a MEMBER account.
- JWT signing fails closed when the secret is missing or too short.
- Tokens expire after one hour and issuer/audience are validated.
- Authentication endpoints are rate-limited.
- Authenticated asset, scan, audit, vulnerability, user-directory, and dashboard reads are rate-limited; report exports and remediation updates have dedicated limits.
- Helmet headers and a configurable CORS allowlist are enabled.
- JSON bodies and scan uploads have size limits.
- Uploads are temporary and cleaned up after processing.
- Empty or unsupported scan exports are rejected; no fabricated findings are inserted.
- Scan import and remediation history use database transactions.
- CSV report cells beginning with spreadsheet formula characters are neutralized before export.

## Workspace boundary

The current release is a single shared workspace. Authenticated accounts share asset, finding, dashboard, audit, user-directory, and report data. Only ADMIN / ANALYST roles can import scanner reports; MEMBER users can still update remediation fields. This is not multi-tenant isolation. Do not use it to separate organizations or customers. A multi-tenant deployment requires organization membership, tenant-scoped database queries and exports, and object-level authorization tests.

## Deployment checklist
- Set a unique random JWT_SECRET (32+ characters).
- Set NODE_ENV=production, CLIENT_ORIGIN, and a production database URL.
- Use HTTPS, database backups, least-privilege credentials, and log retention controls.
- Restrict administrator provisioning to a trusted operator.
- Review dependency alerts and run unit plus database-backed API integration tests before release.
- Run browser-based end-to-end checks and validate the production database migration plan before release.
- Treat scanner exports and reports as confidential.
