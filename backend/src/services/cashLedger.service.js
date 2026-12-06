const mongoose = require('mongoose');
const CashMovement = require('../models/CashMovement');
const Cash = require('../models/Cash');

/**
 * Runs an async callback inside a MongoDB transaction session.
 * Gracefully falls back on standalone MongoDB instances without replica set.
 */
async function runInTransaction(workFn) {
  let session = null;
  try {
    let result;
    try {
      session = await mongoose.startSession();
      await session.withTransaction(async () => {
        result = await workFn(session);
      });
      return result;
    } catch (txErr) {
      const isNoReplicaSet =
        txErr?.code === 20 ||
        /Transaction numbers are only allowed on a replica set/i.test(txErr?.message || '');
      if (isNoReplicaSet) {
        return await workFn(null);
      }
      throw txErr;
    }
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

/**
 * Single Source of Truth Cash Ledger Service.
 * Records every financial inflow/outflow inside the provided MongoDB transaction session.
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

  if (session) {
    const created = await CashMovement.create([doc], { session });
    return created[0];
  }
  return CashMovement.create(doc);
}

/**
 * Computes totalIn, totalOut, and currentBalance for all Safes in a branch
 * directly from Cash.openingBalance + CashMovement aggregations.
 */
async function computeSafeBalances(branchId, cashIds = null) {
  const cashFilter = { branchId };
  if (Array.isArray(cashIds) && cashIds.length > 0) {
    cashFilter._id = { $in: cashIds };
  }

  const safes = await Cash.find(cashFilter).sort({ createdAt: 1 }).lean();
  if (safes.length === 0) return [];

  const ids = safes.map((s) => s._id);
  const agg = await CashMovement.aggregate([
    {
      $match: {
        branchId: new mongoose.Types.ObjectId(branchId),
        cashId: { $in: ids }
      }
    },
    {
      $group: {
        _id: { cashId: '$cashId', direction: '$direction' },
        total: { $sum: '$amount' }
      }
    }
  ]);

  const totalsMap = new Map();
  for (const row of agg) {
    const key = String(row._id.cashId);
    const entry = totalsMap.get(key) || { totalIn: 0, totalOut: 0 };
    if (row._id.direction === 'in') entry.totalIn = row.total;
    if (row._id.direction === 'out') entry.totalOut = row.total;
    totalsMap.set(key, entry);
  }

  return safes.map((s) => {
    const t = totalsMap.get(String(s._id)) || { totalIn: 0, totalOut: 0 };
    const opening = Number(s.openingBalance) || 0;
    const currentBalance = Number((opening + t.totalIn - t.totalOut).toFixed(2));
    return {
      ...s,
      totalIn: Number(t.totalIn.toFixed(2)),
      totalOut: Number(t.totalOut.toFixed(2)),
      currentBalance
    };
  });
}

async function getSafeBalance(cashId, branchId, session = null) {
  const opts = session ? { session } : {};
  const safe = await Cash.findOne({ _id: cashId, branchId }, null, opts).lean();
  if (!safe) {
    const err = new Error('الخزينة غير موجودة');
    err.status = 404;
    throw err;
  }

  const aggQuery = CashMovement.aggregate([
    {
      $match: {
        branchId: new mongoose.Types.ObjectId(branchId),
        cashId: new mongoose.Types.ObjectId(cashId)
      }
    },
    {
      $group: {
        _id: '$direction',
        total: { $sum: '$amount' }
      }
    }
  ]);
  if (session) aggQuery.session(session);
  const rows = await aggQuery;

  let totalIn = 0;
  let totalOut = 0;
  for (const r of rows) {
    if (r._id === 'in') totalIn = r.total;
    if (r._id === 'out') totalOut = r.total;
  }

  const currentBalance = Number(((Number(safe.openingBalance) || 0) + totalIn - totalOut).toFixed(2));
  return { ...safe, totalIn, totalOut, currentBalance };
}

/**
 * Computes today's income and expenses from CashMovement for a given branch.
 * Excludes internal transfers so dashboard reflects real income/expenses.
 */
async function getDailyCashSummary(branchId, targetDate = new Date()) {
  const start = new Date(targetDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(targetDate);
  end.setHours(23, 59, 59, 999);

  const match = {
    date: { $gte: start, $lte: end },
    sourceType: { $ne: 'CashTransfer' }
  };
  if (branchId) {
    match.branchId = new mongoose.Types.ObjectId(branchId);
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
  runInTransaction,
  recordCashMovement,
  computeSafeBalances,
  getSafeBalance,
  getDailyCashSummary
};
