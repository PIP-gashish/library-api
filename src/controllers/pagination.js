function getPagination(query) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);
  if (!Number.isInteger(page) || page < 1) page = 1;
  if (!Number.isInteger(limit) || limit < 1) limit = 10;
  if (limit > 100) limit = 100;
  return { page, limit, offset: (page - 1) * limit };
}

function buildMeta(total, page, limit) {
  return { total, page, limit, pages: Math.ceil(total / limit) };
}

module.exports = { getPagination, buildMeta };
