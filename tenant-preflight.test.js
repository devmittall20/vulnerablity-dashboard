const test = require('node:test');
const assert = require('node:assert/strict');
const {
  countRelationMismatches,
  countMissingOrganizationMemberships
} = require('./tenant-preflight');

test('tenant preflight counts missing related rows as integrity mismatches', async () => {
  const model = {
    async findMany() {
      return [
        { id: 'finding-1', organization_id: 'org-a', asset: { organization_id: 'org-a' } },
        { id: 'finding-2', organization_id: 'org-a', asset: null },
        { id: 'finding-3', organization_id: 'org-a', asset: { organization_id: 'org-b' } }
      ];
    }
  };

  const count = await countRelationMismatches(
    model,
    { asset: { select: { organization_id: true } } },
    row => [row.asset?.organization_id ?? null]
  );

  assert.equal(count, 2);
});

test('tenant preflight counts missing required actors and users outside the workspace', async () => {
  const model = {
    async findMany() {
      return [
        { id: 'scan-1', organization_id: 'org-a', user: null },
        { id: 'scan-2', organization_id: 'org-a', user: { memberships: [{ organization_id: 'org-b' }] } },
        { id: 'scan-3', organization_id: 'org-a', user: { memberships: [{ organization_id: 'org-a' }] } }
      ];
    }
  };

  const count = await countMissingOrganizationMemberships(model, 'user');

  assert.equal(count, 2);
});

test('tenant preflight permits a null optional finding assignee but checks non-null assignees', async () => {
  const model = {
    async findMany() {
      return [
        { id: 'finding-1', organization_id: 'org-a', user: null },
        { id: 'finding-2', organization_id: 'org-a', user: { memberships: [{ organization_id: 'org-b' }] } },
        { id: 'finding-3', organization_id: 'org-a', user: { memberships: [{ organization_id: 'org-a' }] } }
      ];
    }
  };

  const count = await countMissingOrganizationMemberships(model, 'user', false);

  assert.equal(count, 1);
});
