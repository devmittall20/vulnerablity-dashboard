# Testing

## Automated checks

Run from a clean checkout:
```sh
npm install
npm run db:validate
npm run db:generate
npm test
npm run build
```

## Unit coverage

- Severity mapping keeps High distinct from Critical.
- CVSS thresholds map to Low, Medium, High, and Critical.
- Risk scores are bounded and account for asset exposure.
- Remediation updates accept only supported status values.
- Assignee values are type-checked and empty assignments normalize to null.
- Due dates must be real calendar dates in YYYY-MM-DD format; timestamps and impossible dates are rejected.
- Empty or unsupported remediation update payloads are rejected.
- CSV and Nessus XML import parsing, including empty-report behavior.

## Manual acceptance checks

1. Register a new account and confirm its role is MEMBER.
2. Attempt to submit a role field during registration; confirm it is ignored.
3. Sign in with valid credentials; verify invalid credentials are rejected.
4. Upload a valid Nessus XML and CSV export; confirm scan and finding counts.
5. Upload an empty, malformed, oversized, or unsupported file; confirm it is rejected and no sample findings are created.
6. Change a finding's status and verify a remediation-history record exists.
7. Set, update, and clear a remediation deadline; verify date-only values persist without timezone shifts.
8. Export PDF and CSV reports.
9. Verify protected API routes reject missing, invalid, and expired tokens.
10. Verify vulnerability read and update endpoints enforce their rate limits.

## CI scope and limits

CI runs Prisma validation, client generation, the Node test suite, and a Vite production build on pushes and pull requests. This is not a substitute for browser-based end-to-end tests or database-backed API integration tests; those remain planned work.
