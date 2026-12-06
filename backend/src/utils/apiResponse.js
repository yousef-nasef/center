/**
 * Standardized API response helpers: { success, data, message, total }
 */
function sendSuccess(res, { data = null, message = 'تمت العملية بنجاح', total, status = 200 } = {}) {
  const computedTotal =
    total !== undefined ? total : Array.isArray(data) ? data.length : data ? 1 : 0;

  return res.status(status).json({
    success: true,
    data,
    message,
    total: computedTotal
  });
}

function sendError(res, message = 'حدث خطأ أثناء تنفيذ الطلب', status = 400, data = null) {
  return res.status(status).json({
    success: false,
    data,
    message,
    total: 0
  });
}

/**
 * Parses ?search&page&limit&sortBy&sortDir query parameters.
 * Supports limit=all or limit=0 to fetch all records.
 */
function parsePagination(query = {}) {
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const page = Math.max(parseInt(query.page, 10) || 1, 1);

  const rawLimit = String(query.limit ?? '25').toLowerCase();
  const fetchAll = rawLimit === 'all' || rawLimit === '0';
  const limit = fetchAll ? 0 : Math.min(Math.max(parseInt(rawLimit, 10) || 25, 1), 500);
  const skip = fetchAll ? 0 : (page - 1) * limit;

  const sortBy = typeof query.sortBy === 'string' && query.sortBy.trim() ? query.sortBy.trim() : 'createdAt';
  const sortDir = String(query.sortDir || 'desc').toLowerCase() === 'asc' ? 1 : -1;

  return {
    search,
    page,
    limit,
    skip,
    fetchAll,
    sort: { [sortBy]: sortDir }
  };
}

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  sendSuccess,
  sendError,
  parsePagination,
  escapeRegex
};
