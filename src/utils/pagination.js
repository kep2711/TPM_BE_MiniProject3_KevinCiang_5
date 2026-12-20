const { pagination } = require("../config/app.config");
function parsePaging(query) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const pageSize = Math.min(
    Math.max(parseInt(query.pageSize) || pagination.defaultPageSize, 1),
    pagination.maxPageSize,
  );
  return { page, pageSize, skip: (page - 1) * pageSize };
}

const buildMetadata = (total, page, pageSize) => ({
  total,
  page,
  pageSize,
  totalPages: Math.ceil(total / pageSize),
});

module.exports = { parsePaging, buildMetadata };
