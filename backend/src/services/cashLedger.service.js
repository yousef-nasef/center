const CashMovement = require('../models/CashMovement');
const Safe = require('../models/Safe');

/**
 * Single Source of Truth Cash Ledger Service.
 * Records every financial inflow/outflow and optionally updates the linked Safe balance
 * inside the same MongoDB transaction session when provided.
 */
async function recordCashMovement(payload, session = null) {
  const {
    cashId = null,
    direction,
    amount,
    date = new Date(),
    sourceType,
    sourceId = null,
    note = '',
    branchId,
    createdBy = null
  } = payload || {};

  if (!['in', 'out'].includes(direction)) {
    const err = new Error('اتجاه الحركة النقدية يجب أن يكون in أو out');
    err.status = 400;
    throw err;
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    const err = new Error('المبلغ يجب أن يكون رقماً أكبر من صفر');
    err.status = 400;
    throw err;
  }

  if (!sourceType || !String(sourceType).trim()) {
    const err = new Error('نوع المصدر (sourceType) مطلوب');
    err.status = 400;
    throw err;
  }

  if (!branchId) {
    const err = new Error('معرف الفرع (branchId) مطلوب');
    err.status = 400;
    throw err;
  }

  const doc = {
    cashId: cashId || null,
    direction,
    amount: numericAmount,
    date: date ? new Date(date) : new Date(),
    sourceType: String(sourceType).trim(),
    sourceId: sourceId || null,
    note: note ? String(note).trim() : '',
    branchId,
    createdBy: createdBy || null
  };

  let movement;
  if (session) {
    const created = await CashMovement.create([doc], { session });
    movement = created[0];
  } else {
    movement = await CashMovement.create(doc);
  }

  if (cashId) {
    const delta = direction === 'in' ? numericAmount : -numericAmount;
    const options = session ? { session } : {};
    await Safe.findByIdAndUpdate(cashId, { $inc: { balance: delta } }, options);
  }

  return movement;
}

/**
 * Computes today's income and expenses from CashMovement for a given branch.
 */
async function getDailyCashSummary(branchId, targetDate = new Date()) {
  const start = new Date(targetDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(targetDate);
  end.setHours(23, 59, 59, 999);

  const match = {
    date: { $gte: start, $lte: end }
  };
  if (branchId) {
    match.branchId = branchId;
  }

  const rows = await CashMovement.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$direction',
        total: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    }
  ]);

  let todayIncome = 0;
  let todayExpenses = 0;
  let count = 0;
  for (const row of rows) {
    count += row.count;
    if (row._id === 'in') todayIncome = row.total;
    if (row._id === 'out') todayExpenses = row.total;
  }

  return { todayIncome, todayExpenses, count };
}

module.exports = {
  recordCashMovement,
  getDailyCashSummary
};
