# Threat Model

## Assets to protect
- User credentials and session tokens.
- Uploaded scanner exports and infrastructure metadata.
- Asset inventory, vulnerability findings, assignments, and reports.
- Administrator privileges and database integrity.

## Trust boundaries
- Browser to API.
- Public registration and login endpoints.
- Authenticated users and privileged scan-import operations.
- Uploaded files to parser and database.
- Application process to database and deployment environment.

## Threats and mitigations
| Threat | Mitigation |
| --- | --- |
| Privilege escalation during registration | Server always assigns MEMBER; admin promotion is a trusted operator task |
| Credential guessing | Authentication endpoint rate limit; bcrypt password hashing |
| Forged or expired tokens | Required secret, issuer/audience checks, short expiry |
| Oversized uploads | Multer file-size and part limits |
| Malformed or unsupported imports | XML validation, normalized field limits, reject empty imports |
| Partial scan writes | Database transaction |
| Cross-origin browser requests | Configurable CORS allowlist |
| Accidental secret exposure | Environment example only; .env ignored |
| Sensitive inventory disclosure | Authenticated routes and deployment access controls |

## Workspace boundary

The current data model is a single shared workspace. Every authenticated account can read shared assets, findings, dashboard summaries, audit events, user directory entries, and report exports. MEMBER accounts can update remediation fields; ADMIN / ANALYST roles are required for scanner imports. This is a deliberate current limitation, not tenant isolation. Do not deploy it to separate customers or organizations. Multi-tenant use requires organization membership, tenant-scoped queries and exports, and object-level authorization regression tests across every API route.

## Residual risks
- Browser-memory JWTs are lost on refresh; a production cookie-based session design would need CSRF controls.
- Uploaded report data can still be sensitive; retention, backups, and access logging need deployment-specific policy.
- The heuristic risk score is not CVSS, EPSS, or a certified risk model.
- SQLite is suitable for local development, not necessarily concurrent production workloads.
- In-process rate limits do not coordinate across multiple API instances; production horizontal scaling needs a shared rate-limit store.
- The current shared-workspace model has no organization-level isolation.

## Assumptions
Users import reports they are authorized to access. Operators provision privileged roles through a controlled process. Production deployments enforce HTTPS and least privilege.
