# Testing

## Automated checks
Run:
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

## Manual acceptance checks
1. Register a new account and confirm its role is MEMBER.
2. Attempt to submit a role field during registration; confirm it is ignored.
3. Sign in with valid credentials; verify invalid credentials are rejected.
4. Upload a valid Nessus XML and CSV export; confirm scan and finding counts.
5. Upload an empty, malformed, oversized, or unsupported file; confirm it is rejected and no sample findings are created.
6. Change a finding's status and verify a remediation-history record exists.
7. Export PDF and CSV reports.
8. Verify protected API routes reject missing, invalid, and expired tokens.

CI runs Prisma validation, client generation, unit tests, and a production frontend build on pushes and pull requests.
