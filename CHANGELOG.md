# Changelog

## Unreleased — Engineering hardening
- Added a remediation command center with transparent severity-based target windows, overdue and unscheduled queues, editable deadlines, and status updates.
- Fixed root-level frontend and backend module paths.
- Standardized the React/Vite and Express application scripts.
- Removed incompatible Prisma adapter/configuration leftovers and aligned Prisma dependencies.
- Prevented public role assignment and required a strong JWT secret.
- Added authentication rate limiting, CORS allowlisting, and security headers.
- Added bounded scan uploads and safe temporary-file cleanup.
- Corrected severity normalization and removed fabricated parser fallback findings.
- Made scan import and remediation status/history updates transactional.
- Added schema indexes, tests, CI, and engineering/security documentation.
- Improved mobile layout and keyboard focus styles.
