# VulnTrack Engineering Roadmap

VulnTrack is an open-source learning and engineering project for defensive vulnerability management. The roadmap prioritizes correctness, security boundaries, reproducibility, and useful integrations over feature count.

This roadmap is aspirational. A milestone is complete only when its implementation, tests, documentation, and review evidence are present in the repository.

## Project principles

- Defensive use only: ingest reports from systems the operator is authorized to assess; do not add exploit automation or unauthorized network scanning.
- Explainable decisions: every risk priority must expose its inputs, assumptions, and limitations.
- Secure defaults: least privilege, bounded input, explicit configuration, and safe failure behavior.
- Reproducible engineering: automated tests, deterministic CI, migration discipline, and documented local setup.
- Open collaboration: small reviewable changes, good first issues, clear contribution guidance, and transparent limitations.

## Milestones

### 1. Trustworthy engineering baseline

- [x] CI validates the Prisma schema, generates the client, runs the current automated test suite, and builds the frontend.
- [x] CodeQL static analysis runs on the pull-request branch.
- [x] Document architecture, threat model, security policy, and local setup.
- [x] Add database-backed API integration tests for registration, role-gated imports, protected reads, remediation updates, audit history, and PDF/CSV exports.
- [x] Add initial Playwright browser coverage for protected-route redirects, registration, login, MEMBER role display, asset navigation, and sign-out.
- [x] Expand browser coverage to scan imports, remediation workflows, reports, mobile viewports, and cross-browser execution.
- [ ] Add coverage reporting and publish a measured baseline; do not advertise an arbitrary coverage percentage.
- [ ] Replace CI dependency installation with a reproducible lockfile-based install and verify clean-install behavior.

### 2. Data integrity and access boundaries

- [x] Add organization membership, private workspace signup, verified workspace switching, and expiring single-use invitations.
- [x] Enforce application-level tenant scoping for reads, writes, exports, aggregates, assignee lookup, and audit queries.
- [x] Add database-backed cross-tenant API tests for same-IP assets, private findings, exports, assignments, invitation replay/expiry, and workspace switching.
- [ ] Make tenant foreign keys non-null and add database-enforced composite uniqueness / cross-organization relation constraints through reviewed versioned migrations.
- [ ] Add concurrency and migration rollback tests for asset/finding identity and remediation history.
- [ ] Define retention, deletion, backup, and restore procedures for uploaded security data.

### 3. Reliable ingestion pipeline

- [ ] Add parser fixtures from sanitized, redistributable scanner examples.
- [ ] Test malformed XML, invalid encodings, duplicate rows, missing identifiers, extreme field lengths, and oversized row counts.
- [ ] Add explicit import limits for total findings and processing time, with clear partial-failure semantics.
- [ ] Add import previews and validation summaries before committing records.
- [ ] Preserve source provenance and import metadata without storing unnecessary sensitive raw data.

### 4. Explainable risk intelligence

- [ ] Version the risk model and document every factor and weight.
- [ ] Add independent unit tests for boundary values and missing/invalid inputs.
- [ ] Evaluate optional enrichment from trusted vulnerability intelligence feeds (for example CVE metadata and EPSS) with timestamps and source attribution.
- [ ] Keep enrichment optional and never present a heuristic score as a certified rating.
- [ ] Add prioritization explanations and model-change history.

### 5. Deployment and operations

- [ ] Add a supported production database target and checked-in, reviewed schema migrations.
- [ ] Add structured logs, request correlation IDs, health/readiness checks, and graceful shutdown tests.
- [ ] Add containerized local development and a minimal deployment example.
- [ ] Add backup/restore validation and operational runbooks.
- [ ] Add dependency and secret scanning policy with a documented alert-triage process.

### 6. Open-source collaboration

- [ ] Select and add an explicit open-source license before inviting external contributions.
- [ ] Add issue forms and a pull-request template with test evidence and security-impact prompts.
- [ ] Maintain beginner-friendly issues only when the task is genuinely scoped and has acceptance criteria.
- [ ] Publish design proposals for cross-cutting changes before implementation.
- [ ] Keep a changelog and release notes tied to verified behavior.

## Current verified baseline

The current pull-request branch now runs GitHub Actions CI with Prisma validation/client generation, Node unit tests, a disposable SQLite database push, database-backed API integration tests, and a Vite production build. CodeQL runs separately on the pull-request branch. Confirm the latest head's run results before describing them as passing.

These checks do not prove that the application is production-ready. Playwright browser tests cover protected-route redirects, registration, login, membership roles, asset navigation, sign-out, scan imports, remediation, audit, reports, mobile viewport, and Chromium/Firefox/WebKit. Application-level tenant scoping and integration tests are implemented on the PR branch; non-null database constraints, reviewed production migrations, production database validation, and a full operational review remain outstanding.

## Contribution path

Start with a focused issue, explain the expected behavior, add a regression test, update relevant documentation, and submit a small pull request. See [CONTRIBUTING.md](CONTRIBUTING.md), [ARCHITECTURE.md](ARCHITECTURE.md), [THREAT_MODEL.md](THREAT_MODEL.md), and [TESTING.md](TESTING.md).

## License status

No license has been selected yet. Until a license is added by the maintainer, the repository is not explicitly granted open-source reuse rights. See the repository's README and choose a license deliberately before accepting external contributions.
