# Contributing

Thanks for helping improve VulnTrack. Contributions should strengthen defensive vulnerability management, reliability, explainability, accessibility, or documentation.

## Before opening an issue

- Use the Bug report or Feature request templates so maintainers receive actionable details.
- Do not publish credentials, tokens, personal information, customer data, real scan exports, or sensitive infrastructure details.
- Report security vulnerabilities privately using the process in [SECURITY.md](SECURITY.md), not through a public issue.

## Development workflow

1. Create a feature branch from `main`.
2. Keep changes scoped and explain security-sensitive decisions.
3. Add or update tests for behavior changes.
4. Run `npm run db:validate`, `npm test`, and `npm run build` as applicable.
5. Open a pull request using the repository checklist. Include a summary, test evidence, migration notes, and known limitations.
6. Never include real scan exports, customer information, passwords, tokens, database files, or generated secrets in commits.

## Review expectations

- Prefer small, reviewable pull requests.
- Validate untrusted input at system boundaries.
- Preserve authorization checks and apply appropriate rate limits to API routes.
- Add regression tests for security-sensitive fixes where practical.
- Update API, architecture, testing, or threat-model documentation when behavior or trust boundaries change.
- Do not claim tests or manual checks were run unless they were actually performed.

## Project scope

VulnTrack imports authorized scanner reports and helps teams prioritize and track remediation. It is not an active network scanner or exploitation tool. Contributions should remain within this defensive scope.

## Licensing

The repository's open-source license has not yet been selected. Until maintainers publish explicit licensing terms, do not assume that the code is available for unrestricted reuse or redistribution.
