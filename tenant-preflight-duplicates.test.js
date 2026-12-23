const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectDuplicateGroups } = require('./tenant-preflight-duplicates');

test('duplicate identity preflight groups by the requested fields and reports duplicate totals', async () => {
  let received;
  const model = {
    async groupBy(args) {
      received = args;
      return [
        { organization_id: 'org-a', ip_address: '192.0.2.10', _count: { _all: 3 } },
        { organization_id: 'org-a', ip_address: '192.0.2.11', _count: { _all: 1 } },
        { organization_id: null, ip_address: '192.0.2.10', _count: { _all: 2 } }
      ];
    }
  };

  const result = await inspectDuplicateGroups(model, ['organization_id', 'ip_address']);

  assert.deepEqual(received, {
    by: ['organization_id', 'ip_address'],
    _count: { _all: true }
  });
  assert.equal(result.duplicateGroups, 2);
  assert.equal(result.recordsInDuplicateGroups, 5);
  assert.equal(result.excessRecords, 3);
  assert.deepEqual(result.sample, [
    { identity: { organization_id: 'org-a', ip_address: '192.0.2.10' }, count: 3 },
    { identity: { organization_id: null, ip_address: '192.0.2.10' }, count: 2 }
  ]);
});

test('duplicate identity preflight limits diagnostic samples to ten groups without changing totals', async () => {
  const model = {
    async groupBy() {
      return Array.from({ length: 12 }, (_, index) => ({
        organization_id: 'org-a',
        ip_address: `192.0.2.${index + 1}`,
        _count: { _all: 2 }
      }));
    }
  };

  const result = await inspectDuplicateGroups(model, ['organization_id', 'ip_address']);

  assert.equal(result.duplicateGroups, 12);
  assert.equal(result.recordsInDuplicateGroups, 24);
  assert.equal(result.excessRecords, 12);
  assert.equal(result.sample.length, 10);
});

test('duplicate identity preflight returns zero totals when there are no duplicates', async () => {
  const result = await inspectDuplicateGroups({
    async groupBy() {
      return [{ organization_id: 'org-a', ip_address: '192.0.2.20', _count: { _all: 1 } }];
    }
  }, ['organization_id', 'ip_address']);

  assert.deepEqual(result, {
    duplicateGroups: 0,
    recordsInDuplicateGroups: 0,
    excessRecords: 0,
    sample: []
  });
});

test('duplicate identity preflight rejects invalid model and grouping fields', async () => {
  await assert.rejects(() => inspectDuplicateGroups({}, ['id']), /groupBy/);
  await assert.rejects(() => inspectDuplicateGroups({ groupBy() {} }, []), /grouping field/);
  await assert.rejects(() => inspectDuplicateGroups({ groupBy() {} }, ['organization_id', null]), /grouping field/);
});
