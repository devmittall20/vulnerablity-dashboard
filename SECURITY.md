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
- Helmet headers and a configurable CORS allowlist are enabled.
- JSON bodies and scan uploads have size limits.
- Uploads are temporary and cleaned up after processing.
- Empty or unsupported scan exports are rejected; no fabricated findings are inserted.
- Scan import and remediation history use database transactions.

## Deployment checklist
- Set a unique random JWT_SECRET (32+ characters).
- Set NODE_ENV=production, CLIENT_ORIGIN, and a production database URL.
- Use HTTPS, database backups, least-privilege credentials, and log retention controls.
- Restrict administrator provisioning to a trusted operator.
- Review dependency alerts and run tests before release.
- Treat scanner exports and reports as confidential.
