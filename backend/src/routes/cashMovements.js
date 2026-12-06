const express = require('express');
const router = express.Router();
const CashMovement = require('../models/CashMovement');
const { runInTransaction, recordCashMovement, getSafeBalance } = require('../services/cashLedger.service');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/cash-movements
router.get('/', requirePermission('cash.view', 'finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.direction && ['in', 'out'].includes(req.query.direction)) {
      filter.direction = req.query.direction;
    }
    if (req.query.sourceType) {
      filter.sourceType = String(req.query.sourceType).trim();
    }
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ note: regex }, { sourceType: regex }];
    }

    const query = CashMovement.find(filter)
      .populate('cashId', 'name balance')
      .populate('createdBy', 'name username')
      .sort(sort);

    if (!fetchAll) {
      query.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([query.lean(), CashMovement.countDocuments(filter)]);

    return sendSuccess(res, {
      data: items,
      message: 'تم جلب حركات الخزينة بنجاح',
      total
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/cash-movements
router.post('/', requirePermission('cash.create', 'finance.manage'), async (req, res, next) => {
  try {
    const movement = await runInTransaction(async (session) => {
      if (req.body?.direction === 'out' && req.body?.cashId) {
        const safe = await getSafeBalance(req.body.cashId, req.branchId, session);
        if (Number(req.body.amount) > safe.currentBalance) {
          const err = new Error(`رصيد الخزينة "${safe.name}" غير كافٍ (المتاح: ${safe.currentBalance} ج.م)`);
          err.status = 400;
          throw err;
        }
      }
      return recordCashMovement(
        {
          ...req.body,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
    });

    return sendSuccess(res, {
      data: movement,
      message: 'تم تسجيل الحركة النقدية بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
