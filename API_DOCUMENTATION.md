# API Reference

All API endpoints are prefixed with `/api`. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | API health |
| POST | `/auth/register` | Public, rate-limited | Create MEMBER account |
| POST | `/auth/login` | Public, rate-limited | Issue short-lived token |
| GET | `/dashboard/stats` | Authenticated | Dashboard metrics |
| GET | `/assets` | Authenticated | Asset inventory and active-risk summaries |
| GET | `/scans` | Authenticated | Recent scan import history (latest 100) |
| GET | `/vulnerabilities` | Authenticated | List findings with assets |
| PUT | `/vulnerabilities/:id` | Authenticated | Update status, assignee, due date |
| GET | `/users` | Authenticated | List assignable user names and IDs |
| POST | `/scans/import` | ADMIN / ANALYST | Import XML or CSV report |
| GET | `/reports/download?type=pdf` | Authenticated | Download executive PDF |
| GET | `/reports/download?type=csv` | Authenticated | Download technical CSV |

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
