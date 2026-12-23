# Threat Model

## Assets to protect

- User credentials, session tokens, and workspace memberships.
- Uploaded scanner exports and customer infrastructure metadata.
- Organization-owned assets, scans, imported vulnerability descriptions, findings, assignments, remediation history, and reports.
- Workspace ownership, invitation tokens, and database integrity.

## Trust boundaries

- Browser to API.
- Public registration and login endpoints.
- User identity versus organization-scoped membership roles.
- Active workspace selection and workspace switching.
- Invitation creation, token delivery, and acceptance.
- Uploaded files to parser and database.
- Application process to database and deployment environment.

## Threats and mitigations

| Threat | Mitigation |
| --- | --- |
| Privilege escalation during public registration | Public registration ignores role and organization fields; creates OWNER only in a newly created private workspace |
| Forged or stale workspace claims | JWT signature/issuer/audience/expiry validation plus database membership lookup on every protected request |
| Cross-tenant object access | Controllers scope reads, writes, aggregates, assignee checks, audit history, member directory, and exports to active organization |
| Unauthorized workspace switching | Switch endpoint requires an existing membership; caller-supplied organization ID alone is not authorization |
| Invitation theft or replay | High-entropy random token, SHA-256 hash at rest, seven-day expiry, exact email match, atomic single-use claim, and owner/admin revocation before acceptance |
| Invitation role escalation | Role allowlist; only OWNER can invite ADMIN; ADMIN can invite ANALYST/MEMBER |
| Credential guessing | Authentication endpoint rate limit; bcrypt password hashing |
| Oversized uploads | Multer file-size and part limits |
| Malformed or unsupported imports | XML validation, normalized field limits, reject empty imports |
| Partial scan writes | Database transaction |
| Cross-origin browser requests | Configurable CORS allowlist |
| Accidental secret exposure | Environment example only; .env ignored |

## Workspace isolation boundary

The application implements organization-scoped memberships and database-backed active-workspace authorization. Customer records are queried by the verified organization context; vulnerability metadata is tenant-owned; assignee lookup checks same-workspace membership; cross-tenant finding updates return not-found. Integration tests exercise same-IP assets across tenants, scoped listings/exports, assignment rejection, invitation expiry/replay, and workspace switching.

The schema retains nullable organization references temporarily to permit staged legacy backfill. New writes set organization IDs and application queries fail closed for unassigned records. Before production, a reviewed versioned migration must make these references non-null and add database-enforced composite uniqueness and relation-consistency constraints. Do not claim production-grade isolation until those constraints and the full CI matrix are verified.

## Residual risks

- Browser-memory JWTs are lost on refresh; production cookie-based sessions would require CSRF controls.
- Invitation tokens are returned once for trusted manual delivery; no email provider is configured. Workspace owners/administrators can revoke pending invitations.
- Nullable tenant references remain during staged migration; legacy backfill requires a verified backup and explicit owner selection.
- Imported reports can contain sensitive infrastructure data; retention, backups, and access logging need deployment-specific policy.
- The heuristic risk score is not CVSS, EPSS, or a certified risk model.
- Remediation history is application-level and not tamper-proof.
- SQLite is for local development and CI; production database selection, migration operations, and restore tests remain outstanding.
- In-process rate limits do not coordinate across multiple API instances; production horizontal scaling needs a shared rate-limit store.

## Assumptions

Users import reports they are authorized to access. Operators protect the database and JWT secret, share invitation tokens only with intended recipients, verify backups before migration, and enforce HTTPS and least privilege in production.
