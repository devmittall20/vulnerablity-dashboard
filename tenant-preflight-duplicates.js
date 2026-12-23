/**
 * Summarize duplicate tenant-scoped identities returned by Prisma groupBy.
 * The caller supplies the grouping fields so this helper can be tested without
 * connecting to or mutating an application database.
 */
async function inspectDuplicateGroups(model, fields) {
  if (!model || typeof model.groupBy !== 'function') {
    throw new TypeError('A Prisma model with groupBy() is required');
  }
  if (!Array.isArray(fields) || fields.length === 0 || fields.some(field => typeof field !== 'string' || !field)) {
    throw new TypeError('At least one valid grouping field is required');
  }

  const groups = await model.groupBy({
    by: fields,
    _count: { _all: true }
  });
  const duplicates = groups.filter(group => group._count._all > 1);

  return {
    duplicateGroups: duplicates.length,
    recordsInDuplicateGroups: duplicates.reduce((total, group) => total + group._count._all, 0),
    excessRecords: duplicates.reduce((total, group) => total + group._count._all - 1, 0),
    sample: duplicates.slice(0, 10).map(group => ({
      identity: Object.fromEntries(fields.map(field => [field, group[field]])),
      count: group._count._all
    }))
  };
}

module.exports = { inspectDuplicateGroups };
