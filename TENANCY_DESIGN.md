# Multi-tenant workspace decision

**Status:** Accepted design decision; implementation is not yet enabled.

## Decision

VulnTrack will use organization-based workspaces. A user may belong to one or more organizations, and access is granted through an organization membership. Assets, scans, findings, remediation records, audit events, and generated reports belong to exactly one organization. Users from the same organization collaborate; users in different organizations are isolated.

The vulnerability definition/catalog may remain global and read-only because it describes vulnerability metadata rather than customer-owned infrastructure. No customer-specific asset, scan, finding, remediation, audit, or report data may be shared globally.

## Authorization model

- A user's identity is global; their role is scoped to an organization membership.
- Membership roles: OWNER, ADMIN, ANALYST, MEMBER. OWNER controls organization lifecycle and membership administration; ADMIN manages members and workspace settings; ANALYST imports scanner reports and manages findings; MEMBER reads workspace data and performs permitted remediation work.
- Public signup must never accept a requested role or organization ID.
- A new signup creates a private organization owned by the registering user, unless the user accepts a valid, single-use, expiring invitation.
- Invitations are created only by an authorized organization member, store a hash rather than a raw token, expire, and are consumed atomically.
- Every tenant-scoped request derives organization context from a verified membership. A client-supplied organization ID is never sufficient authorization.
- All reads, writes, exports, aggregates, assignee lookups, and nested relations must be scoped to the active organization. Cross-organization IDs must return a non-disclosing not-found response.
- Roles must be checked from the active membership, not from a global user role or untrusted client state.

## Data model direction

Add Organization and OrganizationMembership. Add a required organization foreign key to Asset, Scan, AssetVulnerability, RemediationHistory, and Report. Keep Vulnerability as a shared catalog only if it contains no tenant-specific notes or metadata; otherwise split global definitions from organization-owned observations.

Enforce tenant-aware uniqueness (for example, asset IP uniqueness within an organization, and one asset-vulnerability pair within an organization). Add indexes beginning with organization_id for common list and aggregate queries. Ensure relation constraints prevent connecting records from different organizations.

## Safe migration plan

1. Back up the existing database and verify a restore before any schema migration.
2. Create a clearly named legacy workspace and attach all existing shared records to it. Preserve existing user roles as membership roles; do not guess which historical records belong to which customer.
3. Require an explicit owner bootstrap for that legacy workspace. Do not grant ownership based on public registration.
4. New signups create isolated organizations; existing users remain in the legacy workspace until an authorized owner invites them elsewhere or a reviewed data-migration process assigns records.
5. Backfill and validate every organization foreign key before making it non-null.
6. Add cross-tenant API tests for every resource and export, plus invitation expiry, replay, and role-escalation tests.
7. Only after tests pass, enable tenant-aware UI navigation and remove the old global role behavior.

## Deployment and compatibility safeguards

- Do not run an automatic production data migration from application startup.
- Do not use Prisma db push against production. Use reviewed, versioned migrations and a tested rollback/restore plan.
- Keep the current single-workspace behavior explicitly documented until tenant enforcement is implemented and tested.
- Treat this design document as a target architecture, not a claim that tenant isolation already exists.

## Acceptance criteria

- Two organizations can contain identical private asset identifiers without collisions.
- A user in organization A cannot list, read, mutate, assign, export, or infer records belonging to organization B.
- An organization member cannot elevate their membership role through signup, request payloads, JWT claims, or invitation replay.
- All dashboard totals, scan history, audit events, remediation queues, and reports are tenant-scoped.
- Automated integration tests prove isolation at the API/database boundary, not only in the frontend.
