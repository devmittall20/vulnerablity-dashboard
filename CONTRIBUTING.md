# Contributing

1. Create a feature branch from `main`.
2. Keep changes scoped and explain security-sensitive decisions.
3. Add or update tests for behavior changes.
4. Run `npm run db:validate`, `npm test`, and `npm run build`.
5. Open a pull request with a summary, test evidence, and any migration notes.
6. Never include real scan exports, customer information, passwords, tokens, or database files in commits.

Security fixes should include a regression test where practical. Do not add exploit or offensive scanning features; this project is a defensive vulnerability management dashboard.
