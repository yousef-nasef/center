const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Safe = require('../models/Safe');

router.get('/', async (req, res, next) => {
  try {
    const transactions = await Transaction.find()
      .populate('safe', 'name type')
      .populate('targetSafe', 'name type')
      .populate('student', 'name barcode')
      .populate('teacher', 'name')
      .populate('group', 'name')
      .sort({ transactionDate: -1 })
      .limit(100);
    res.json(transactions);
  } catch (err) {
    next(err);
  }
});

/**
 * Create a financial transaction atomically using MongoDB transactions.
 * Updates Safe balance(s) and records the Transaction document in one atomic unit.
 */
router.post('/', async (req, res, next) => {
  const { type, category, amount, safe, targetSafe, student, teacher, group, description } = req.body;
  const numericAmount = Number(amount);

  if (!numericAmount || numericAmount <= 0) {
    return res.status(400).json({ message: 'المبلغ يجب أن يكون أكبر من صفر' });
  }

  const executeFinancialOp = async (session) => {
    const safeDoc = await Safe.findById(safe).session(session);
    if (!safeDoc) {
      const err = new Error('الخزينة غير موجودة');
      err.status = 404;
      throw err;
    }

    if (type === 'income') {
      safeDoc.balance += numericAmount;
      await safeDoc.save({ session });
    } else if (type === 'expense') {
      if (safeDoc.balance < numericAmount) {
        const err = new Error('رصيد الخزينة غير كافٍ لإتمام العملية');
        err.status = 400;
        throw err;
      }
      safeDoc.balance -= numericAmount;
      await safeDoc.save({ session });
    } else if (type === 'transfer') {
      if (!targetSafe || String(targetSafe) === String(safe)) {
        const err = new Error('يرجى اختيار خزينة محول إليها مختلفة');
        err.status = 400;
        throw err;
      }
      const targetDoc = await Safe.findById(targetSafe).session(session);
      if (!targetDoc) {
        const err = new Error('الخزينة المحول إليها غير موجودة');
        err.status = 404;
        throw err;
      }
      if (safeDoc.balance < numericAmount) {
        const err = new Error('رصيد الخزينة غير كافٍ للتحويل');
        err.status = 400;
        throw err;
      }
      safeDoc.balance -= numericAmount;
      targetDoc.balance += numericAmount;
      await safeDoc.save({ session });
      await targetDoc.save({ session });
    }

    const [created] = await Transaction.create(
      [
        {
          type,
          category,
          amount: numericAmount,
          safe,
          targetSafe: type === 'transfer' ? targetSafe : undefined,
          student: student || undefined,
          teacher: teacher || undefined,
          group: group || undefined,
          description: description || ''
        }
      ],
      { session }
    );

    return created;
  };

  const session = await mongoose.startSession();
  try {
    let createdTx;
    await session.withTransaction(async () => {
      createdTx = await executeFinancialOp(session);
    });
    const populated = await Transaction.findById(createdTx._id)
      .populate('safe', 'name type')
      .populate('targetSafe', 'name type')
      .populate('student', 'name barcode')
      .populate('teacher', 'name');
    res.status(201).json(populated);
  } catch (err) {
    // Graceful fallback if local MongoDB is standalone (not a replica set)
    if (err.code === 20 || (err.message && err.message.includes('Transaction numbers are only allowed'))) {
      try {
        const createdTx = await executeFinancialOp(null);
        const populated = await Transaction.findById(createdTx._id)
          .populate('safe', 'name type')
          .populate('targetSafe', 'name type')
          .populate('student', 'name barcode')
          .populate('teacher', 'name');
        return res.status(201).json(populated);
      } catch (fallbackErr) {
        return next(fallbackErr);
      }
    }
    next(err);
  } finally {
    await session.endSession();
  }
});

module.exports = router;
