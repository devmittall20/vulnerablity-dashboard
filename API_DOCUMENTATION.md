# API Reference

All endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`. The token is scoped to one organization. Middleware reloads the user's membership on every protected request, so role changes and membership removal take effect without trusting stale role claims.

## Authentication and workspaces

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health |
| POST | `/auth/register` | Public, rate-limited | Create a user and a private OWNER workspace |
| POST | `/auth/login` | Public, rate-limited | Issue a workspace-scoped token; optional `organizationId` selects a verified membership |
| GET | `/workspaces` | Authenticated | List only the caller's memberships |
| POST | `/workspaces/switch` | Authenticated | Issue a new token after verifying membership in the selected workspace |
| GET | `/workspaces/invitations` | OWNER / ADMIN | List up to 100 unexpired pending invitations in the active workspace |
| POST | `/workspaces/invitations` | OWNER / ADMIN | Create a single-use invitation expiring after seven days |
| POST | `/workspaces/invitations/:id/revoke` | OWNER / ADMIN | Revoke an unaccepted invitation in the active workspace |
| POST | `/workspaces/invitations/accept` | Authenticated | Accept an invitation addressed to the signed-in account |

The Workspace & Team page creates and displays a one-time invitation link; the recipient signs in or registers, then accepts it on the protected invitation page. Invitation creation returns the raw token once so the inviter can share it through a trusted channel. Owners and administrators can list pending invitations and revoke an unaccepted invitation; revoked tokens cannot be accepted. No email delivery provider is configured. Only OWNER can invite ADMIN; OWNER and ADMIN can invite ANALYST or MEMBER. Invitation acceptance requires the authenticated account email to match the invitation. Tokens are stored as SHA-256 hashes, expire, and are claimed atomically.

## Tenant-scoped application endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/dashboard/stats` | Authenticated | Active-workspace dashboard metrics |
| GET | `/audit` | Authenticated | Latest 200 remediation events in active workspace |
| GET | `/assets` | Authenticated | Active-workspace asset inventory |
| GET | `/scans` | Authenticated | Active-workspace scan history (latest 100) |
| GET | `/vulnerabilities` | Authenticated | Active-workspace findings |
| PUT | `/vulnerabilities/:id` | Authenticated | Update a finding only if it belongs to active workspace |
| GET | `/users` | Authenticated | Active-workspace member names and membership roles |
| POST | `/scans/import` | OWNER / ADMIN / ANALYST | Import XML/Nessus or CSV report into active workspace |
| GET | `/reports/download?type=pdf` | Authenticated | Active-workspace executive PDF |
| GET | `/reports/download?type=csv` | Authenticated | Active-workspace technical CSV |

## Registration body

```json
{ "name": "Example User", "email": "user@example.com", "password": "at-least-10-characters" }
```

A public role or organization field is never accepted. Each public registration creates a new private workspace and grants OWNER only within that newly created workspace.

## Login body

```json
{ "email": "user@example.com", "password": "your-password", "organizationId": "optional-membership-id" }
```

Without `organizationId`, login selects the user's oldest workspace membership. A requested organization is accepted only when a matching membership exists. The authenticated workspace can also be changed through `POST /workspaces/switch`.

## Invitation request bodies

Create invitation:

```json
{ "email": "teammate@example.com", "role": "ANALYST" }
```

Accept invitation:

```json
{ "token": "one-time-invitation-token" }
```

## Scan import

Use multipart form data:
- `file`: XML/Nessus or CSV report
- `scannerName`: source scanner label
- `fileType`: `xml` or `csv`

The default upload limit is 10 MB (configurable up to 50 MB). Unsupported, malformed, and empty imports are rejected.

## Tenant security boundary and limitations

The API derives active organization from a verified membership, never from a caller-supplied organization ID. Assets, scans, findings, imported vulnerability metadata, remediation history, assignee selection, dashboard aggregates, member directory, and exports are scoped by the active organization. Cross-workspace finding updates return not-found. Legacy records need the explicit backfill procedure in [README.md](README.md) before existing accounts can sign in.

The schema currently retains nullable organization foreign keys to permit a safe, staged legacy-data backfill. Application queries fail closed for records without a matching organization. Before production, complete a reviewed versioned migration that makes tenant ownership mandatory and adds database-enforced composite uniqueness/consistency constraints. SQLite remains the development/CI database; production database selection, backups, and restore testing remain outstanding.
