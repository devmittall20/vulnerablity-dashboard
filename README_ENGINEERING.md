# Engineering Guide

## Repository layout
The project intentionally keeps the current application modules at the repository root:
- Browser entry: `index.html` → `main.jsx` → `App.jsx`
- React pages and shared auth state: `Dashboard.jsx`, `Vulnerabilities.jsx`, `ImportScan.jsx`, `Reports.jsx`, `Sidebar.jsx`, `AuthContext.jsx`
- API entry: `index.js`
- API routes, controllers, middleware, and services are root-level CommonJS modules.
- Prisma schema: `schema.prisma`

## Local development
1. Use Node.js 20 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and replace the JWT secret.
4. Run `npm run db:generate` and `npm run db:push`.
5. Run `npm run dev`.

## Engineering conventions
- Keep secrets in environment variables; never commit credentials.
- Public registration cannot grant roles.
- Validate all request data at the API boundary.
- Keep database mutations atomic when a workflow spans multiple records.
- Do not insert sample/demo findings into real scan imports.
- Use relative `/api` URLs in browser code; Vite owns the local API proxy.
- Add unit tests for parsing, risk calculations, and state transitions.
- Keep changes on a feature branch and use pull requests for review.

## Administrator provisioning
Create the account through the public registration flow, then set `ADMIN_EMAIL` to the exact account email and run `npm run admin:promote` in a trusted local environment. Never expose this operation as a public endpoint.
