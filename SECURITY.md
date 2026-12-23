# Security Policy

## Supported status

VulnTrack is a defensive vulnerability-management application for importing authorized scanner exports and coordinating remediation. The current repository is under active engineering review and is **not yet approved for production or multi-customer deployment**.

Do not expose a development server directly to the public internet. Any deployment must use HTTPS, a reviewed production database and migration plan, backups with restore tests, least-privilege credentials, and operational monitoring.

## Reporting a vulnerability

Do not publish credentials, private scan exports, customer data, IP addresses, or sensitive exploit details in public issues. Contact the repository maintainer privately with a concise description, impact, affected version/commit, and safe reproduction context. Use synthetic or sanitized data.

## Implemented safeguards

The production-readiness branch includes the following application-level controls; these are not a substitute for an independent security assessment:

- Registration creates a private workspace and OWNER membership transactionally; the account's legacy role field is not used for authorization.
- Workspace roles are OWNER, ADMIN, ANALYST, and MEMBER. Protected requests reload membership from the database rather than trusting role claims in a JWT.
- Invitation tokens are random, stored as SHA-256 hashes, expire, require an exact account-email match, are claimed atomically, and can be revoked by workspace owners/administrators before acceptance.
- Authenticated data access, report exports, remediation updates, and scan imports are scoped to the active workspace in application queries.
- JWT signing requires a configured secret of at least 32 characters; tokens have issuer, audience, and expiry validation.
- Authentication and sensitive routes are rate-limited.
- Helmet headers, an explicit CORS allowlist, JSON/upload limits, and temporary in-memory scan uploads are configured.
- CSV export cells beginning with spreadsheet formula characters are neutralized.
- Scan imports and remediation status/history updates use database transactions.
- CI includes dependency auditing, Prisma validation, unit tests, database-backed API integration tests, frontend builds, and Playwright end-to-end tests. CodeQL analysis is configured.

## Known limitations — release blockers

- Tenant identifiers remain nullable on legacy-capable data models while the staged backfill is pending. Database-enforced tenant consistency, non-null constraints, and composite relation/uniqueness guarantees are not complete.
- Application-level tenant filters and authorization tests do not by themselves prove database-level isolation.
- SQLite is currently the configured database for local development and CI. A production database choice, reviewed versioned migrations, deployment configuration, backup/restore validation, and operational review are outstanding.
- Invitation links are shared manually; automated email delivery is not configured. Pending invitations can be revoked in the Workspace & Team UI.
- Risk scores and remediation target windows are project heuristics, not certified risk ratings or compliance determinations.
- Remediation history is application-level and is not tamper-proof.
- The application imports scanner reports; it does not actively scan networks.
- An open-source license has not yet been selected.

## Deployment checklist

Before any production use:

1. Complete and independently review the tenant-isolation migration, including non-null tenant keys and database-enforced cross-tenant relation constraints.
2. Select and configure a supported production database; use reviewed, versioned migrations rather than an unreviewed schema push.
3. Validate backup and restore procedures in a non-production environment.
4. Set a unique random `JWT_SECRET` (at least 32 characters), `NODE_ENV=production`, and an exact `CLIENT_ORIGIN` allowlist.
5. Deploy behind HTTPS with least-privilege database credentials and appropriate log retention.
6. Review all dependency alerts and require passing CI, CodeQL, integration, and browser end-to-end checks for the exact release commit.
7. Review administrator provisioning, invitation handling, data retention, incident response, and access revocation.
8. Treat scanner exports, vulnerability details, and generated reports as confidential.

A successful CI or CodeQL run does not mean the application is vulnerability-free or production-ready.