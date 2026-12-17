# API Reference

All API endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health |
| POST | `/auth/register` | Public, rate-limited | Create MEMBER account |
| POST | `/auth/login` | Public, rate-limited | Issue short-lived token |
| GET | `/dashboard/stats` | Authenticated, rate-limited | Shared-workspace dashboard metrics |
| GET | `/audit` | Authenticated, rate-limited | Latest 200 remediation status events |
| GET | `/assets` | Authenticated, rate-limited | Shared workspace asset inventory and active-risk summaries |
| GET | `/scans` | Authenticated, rate-limited | Recent shared workspace scan import history (latest 100) |
| GET | `/vulnerabilities` | Authenticated, rate-limited | Shared workspace findings with assets |
| PUT | `/vulnerabilities/:id` | Authenticated, rate-limited | Update shared workspace status, assignee, due date |
| GET | `/users` | Authenticated, rate-limited | List assignable user names and roles |
| POST | `/scans/import` | ADMIN / ANALYST, rate-limited | Import XML or CSV report |
| GET | `/reports/download?type=pdf` | Authenticated | Download executive PDF |
| GET | `/reports/download?type=csv` | Authenticated | Download technical CSV |

## Current workspace security boundary

The current application uses one shared workspace. All authenticated accounts can read shared assets, findings, dashboard data, audit events, scan history, user names/roles, and reports. MEMBER accounts can update remediation fields; only ADMIN / ANALYST accounts can import reports. This is not tenant isolation and must not be represented as a multi-tenant service.

Organization-based workspaces are the accepted target architecture, but membership, invitations, tenant-scoped queries, and tenant-isolation tests are not implemented yet. See [TENANCY_DESIGN.md](TENANCY_DESIGN.md).

## Registration body

```json
{ "name": "Example User", "email": "user@example.com", "password": "at-least-10-characters" }
```

Any role field is ignored. Public registrations are always MEMBER.

## Login body

```json
{ "email": "user@example.com", "password": "your-password" }
```

## Scan import

Use multipart form data:
- `file`: XML/Nessus or CSV report
- `scannerName`: source scanner label
- `fileType`: `xml` or `csv`

The default upload limit is 10 MB (configurable up to 50 MB). Unsupported, malformed, and empty imports are rejected.
