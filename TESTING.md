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

## Database-backed API integration tests

CI creates a disposable SQLite database, pushes the Prisma schema, and runs:
```sh
RUN_DB_INTEGRATION=true npm run test:integration
```

The integration suite exercises the real Express app and Prisma client. It verifies:
- Protected API routes reject anonymous and invalid-token requests.
- Public registration ignores caller-supplied privileged roles and creates MEMBER accounts.
- Login issues a token accepted by authenticated routes.
- MEMBER users are denied scanner imports; an ANALYST can import a valid synthetic CSV report and the expected asset/finding/scan records are persisted.
- Invalid remediation states are rejected by the API.
- A valid status transition persists both the finding update and its remediation-history record.
- The authenticated audit endpoint returns the persisted event.
- PDF and CSV report endpoints return usable exports; CSV formula prefixes are neutralized.

The integration test uses synthetic data and clears its test database tables before execution. Never point this test at a production or shared database.

## Manual acceptance checks

1. Upload a valid Nessus XML and CSV export; confirm scan and finding counts.
2. Upload an empty, malformed, oversized, or unsupported file; confirm it is rejected and no sample findings are created.
3. Set, update, and clear a remediation deadline; verify date-only values persist without timezone shifts.
4. Export PDF and CSV reports.
5. Verify browser navigation, registration, login, logout, dashboard, remediation, and report-download flows in a real browser.
6. Verify rate-limit responses for authentication, report import, and read/update endpoints.
7. Run `npm run test:e2e` with the API and Vite development server available; Playwright starts both services from its configuration.

## CI scope and limits

CI runs Prisma validation, client generation, unit tests, database-backed API integration tests, and a Vite production build. Playwright browser tests cover protected-route redirects, registration, login, MEMBER role display, asset navigation, and sign-out. Broader cross-browser/mobile coverage, Nessus XML import edge cases, full UI import/remediation workflows, and production deployment verification remain outstanding.
