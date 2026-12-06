const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Cash = require('../models/Cash');
const CashTransfer = require('../models/CashTransfer');
const FeePayment = require('../models/FeePayment');
const Installment = require('../models/Installment');
const ReturnModel = require('../models/Return');
const ExpenseType = require('../models/ExpenseType');
const Expense = require('../models/Expense');
const IncomeType = require('../models/IncomeType');
const Income = require('../models/Income');
const CashMovement = require('../models/CashMovement');
const Student = require('../models/Student');
const Group = require('../models/Group');
const CompanyData = require('../models/CompanyData');

const {
  runInTransaction,
  recordCashMovement,
  computeSafeBalances,
  getSafeBalance
} = require('../services/cashLedger.service');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

function computeStudentBaseCost(student, group) {
  if (student.payType === 'exempt') return 0;
  if (student.payType === 'partial') return Number(student.paidPart) || 0;
  return Number(group.cost) || 0;
}

// ============================================================
// 1. Safes (Cash) CRUD — /api/finance/safes
// ============================================================

router.get('/safes', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search } = parsePagination(req.query);
    let safes = await computeSafeBalances(req.branchId);
    if (search) {
      const q = search.toLowerCase();
      safes = safes.filter(
        (s) =>
          String(s.name || '').toLowerCase().includes(q) ||
          String(s.keeperName || '').toLowerCase().includes(q) ||
          String(s.keeperPhone || '').toLowerCase().includes(q)
      );
    }
    return sendSuccess(res, {
      data: safes,
      message: 'تم جلب الخزائن وأرصدتها بنجاح',
      total: safes.length
    });
  } catch (err) {
    next(err);
  }
});

router.post('/safes', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { name, keeperName = '', keeperPhone = '', openingBalance = 0 } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم الخزينة مطلوب', 400);
    if (Number(openingBalance) < 0) return sendError(res, 'الرصيد الافتتاحي لا يمكن أن يكون سالباً', 400);

    const created = await Cash.create({
      name: String(name).trim(),
      keeperName: String(keeperName || '').trim(),
      keeperPhone: String(keeperPhone || '').trim(),
      openingBalance: Number(openingBalance) || 0,
      branchId: req.branchId,
      createdBy: req.userId
    });

    const enriched = await getSafeBalance(created._id, req.branchId);
    return sendSuccess(res, { data: enriched, message: 'تم إضافة الخزينة بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/safes/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { name, keeperName, keeperPhone, openingBalance } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم الخزينة مطلوب', 400);
    if (openingBalance !== undefined && Number(openingBalance) < 0) {
      return sendError(res, 'الرصيد الافتتاحي غير صالح', 400);
    }

    const updated = await Cash.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          name: String(name).trim(),
          keeperName: String(keeperName || '').trim(),
          keeperPhone: String(keeperPhone || '').trim(),
          ...(openingBalance !== undefined ? { openingBalance: Number(openingBalance) || 0 } : {})
        }
      },
      { new: true, runValidators: true }
    );
    if (!updated) return sendError(res, 'الخزينة غير موجودة', 404);

    const enriched = await getSafeBalance(updated._id, req.branchId);
    return sendSuccess(res, { data: enriched, message: 'تم تعديل الخزينة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/safes/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const movCount = await CashMovement.countDocuments({ cashId: req.params.id, branchId: req.branchId });
    if (movCount > 0) {
      return sendError(res, 'لا يمكن حذف الخزينة لوجود حركات مالية مسجلة عليها', 400);
    }
    const deleted = await Cash.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الخزينة غير موجودة', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الخزينة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. Cash Transfers — /api/finance/transfers
// ============================================================

router.get('/transfers', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.notes = new RegExp(escapeRegex(search), 'i');

    const query = CashTransfer.find(filter)
      .populate('fromCashId', 'name')
      .populate('toCashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), CashTransfer.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب التحويلات بين الخزائن', total });
  } catch (err) {
    next(err);
  }
});

router.post('/transfers', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { fromCashId, toCashId, amount, datetime, notes = '' } = req.body || {};
    if (!fromCashId || !toCashId) return sendError(res, 'يرجى اختيار الخزينة المحوّل منها والمحوّل إليها', 400);
    if (String(fromCashId) === String(toCashId)) {
      return sendError(res, 'لا يمكن التحويل من نفس الخزينة إلى نفسها', 400);
    }
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return sendError(res, 'مبلغ التحويل يجب أن يكون أكبر من صفر', 400);
    }

    const transfer = await runInTransaction(async (session) => {
      const sourceSafe = await getSafeBalance(fromCashId, req.branchId, session);
      const targetSafe = await getSafeBalance(toCashId, req.branchId, session);

      if (numericAmount > sourceSafe.currentBalance) {
        const err = new Error(
          `رصيد الخزينة "${sourceSafe.name}" غير كافٍ (المتاح: ${sourceSafe.currentBalance} ج.م)`
        );
        err.status = 400;
        throw err;
      }

      const dt = datetime ? new Date(datetime) : new Date();
      const doc = {
        fromCashId,
        toCashId,
        amount: numericAmount,
        datetime: dt,
        notes: String(notes || '').trim(),
        branchId: req.branchId,
        createdBy: req.userId
      };

      const created = session
        ? (await CashTransfer.create([doc], { session }))[0]
        : await CashTransfer.create(doc);

      await recordCashMovement(
        {
          cashId: fromCashId,
          direction: 'out',
          amount: numericAmount,
          date: dt,
          sourceType: 'CashTransfer',
          sourceId: created._id,
          note: `تحويل إلى ${targetSafe.name}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );

      await recordCashMovement(
        {
          cashId: toCashId,
          direction: 'in',
          amount: numericAmount,
          date: dt,
          sourceType: 'CashTransfer',
          sourceId: created._id,
          note: `تحويل من ${sourceSafe.name}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );

      return created;
    });

    const populated = await CashTransfer.findById(transfer._id)
      .populate('fromCashId', 'name')
      .populate('toCashId', 'name')
      .populate('createdBy', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: 'تم تنفيذ التحويل بين الخزائن بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. Course Fee Payments — /api/finance/fees/*
// ============================================================

// GET /api/finance/fees/status?studentId|groupId&payMode&month&year&sessionDate
router.get('/fees/status', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { studentId, groupId, payMode = 'monthly', month, year, sessionDate } = req.query;
    const now = new Date();
    const targetMonth = Number(month) || now.getMonth() + 1;
    const targetYear = Number(year) || now.getFullYear();
    const targetSessionDate = sessionDate ? String(sessionDate).trim() : now.toISOString().slice(0, 10);

    if (!studentId && !groupId) {
      return sendError(res, 'يرجى تحديد الطالب أو المجموعة للاستعلام عن المصروفات', 400);
    }

    const rows = [];

    if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      const student = await Student.findOne({ _id: studentId, branchId: req.branchId })
        .populate('stageId', 'name')
        .populate('sectionId', 'name')
        .populate({
          path: 'groupIds',
          populate: [
            { path: 'subjectId', select: 'name' },
            { path: 'teacherId', select: 'name' }
          ]
        })
        .lean();
      if (!student) return sendError(res, 'الطالب غير موجود', 404);

      const groups = (student.groupIds || []).filter((g) => !payMode || g.payMode === payMode || payMode === 'all');
      const paymentFilter = {
        branchId: req.branchId,
        studentId: student._id
      };
      if (payMode === 'monthly') {
        paymentFilter.payMode = 'monthly';
        paymentFilter.month = targetMonth;
        paymentFilter.year = targetYear;
      } else if (payMode === 'session') {
        paymentFilter.payMode = 'session';
        paymentFilter.sessionDate = targetSessionDate;
      }

      const payments = await FeePayment.find(paymentFilter).populate('cashId', 'name').sort({ createdAt: -1 }).lean();

      for (const group of groups) {
        const gPayments = payments.filter((p) => String(p.groupId) === String(group._id));
        const baseCost = computeStudentBaseCost(student, group);
        const totalDiscount = gPayments.reduce((s, p) => s + (Number(p.discount) || 0), 0);
        const totalExtra = gPayments.reduce((s, p) => s + (Number(p.extra) || 0), 0);
        const totalPaid = gPayments.reduce((s, p) => s + (Number(p.paid) || 0), 0);
        const netDue = Math.max(0, Number((baseCost - totalDiscount + totalExtra).toFixed(2)));
        const remaining = Math.max(0, Number((netDue - totalPaid).toFixed(2)));
        const status = netDue === 0 || remaining === 0 ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid';

        rows.push({
          student: {
            _id: String(student._id),
            name: student.name,
            barcode: student.barcode,
            phone1: student.phone1,
            payType: student.payType,
            paidPart: student.paidPart
          },
          group: {
            _id: String(group._id),
            name: group.name,
            cost: group.cost,
            payMode: group.payMode,
            subjectName: group.subjectId?.name || '',
            teacherName: group.teacherId?.name || ''
          },
          payMode: group.payMode,
          month: group.payMode === 'monthly' ? targetMonth : null,
          year: group.payMode === 'monthly' ? targetYear : null,
          sessionDate: group.payMode === 'session' ? targetSessionDate : '',
          baseCost,
          totalDiscount,
          totalExtra,
          netDue,
          totalPaid,
          remaining,
          status,
          lastPaymentId: gPayments[0]?._id ? String(gPayments[0]._id) : null,
          payments: gPayments
        });
      }
    } else if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
      const group = await Group.findOne({ _id: groupId, branchId: req.branchId })
        .populate('subjectId', 'name')
        .populate('teacherId', 'name')
        .lean();
      if (!group) return sendError(res, 'المجموعة غير موجودة', 404);

      const students = await Student.find({
        branchId: req.branchId,
        groupIds: group._id,
        accountStatus: 'active'
      })
        .sort({ name: 1 })
        .lean();

      const effectiveMode = group.payMode;
      const paymentFilter = {
        branchId: req.branchId,
        groupId: group._id,
        payMode: effectiveMode
      };
      if (effectiveMode === 'monthly') {
        paymentFilter.month = targetMonth;
        paymentFilter.year = targetYear;
      } else {
        paymentFilter.sessionDate = targetSessionDate;
      }

      const payments = await FeePayment.find(paymentFilter).populate('cashId', 'name').sort({ createdAt: -1 }).lean();

      for (const student of students) {
        const sPayments = payments.filter((p) => String(p.studentId) === String(student._id));
        const baseCost = computeStudentBaseCost(student, group);
        const totalDiscount = sPayments.reduce((s, p) => s + (Number(p.discount) || 0), 0);
        const totalExtra = sPayments.reduce((s, p) => s + (Number(p.extra) || 0), 0);
        const totalPaid = sPayments.reduce((s, p) => s + (Number(p.paid) || 0), 0);
        const netDue = Math.max(0, Number((baseCost - totalDiscount + totalExtra).toFixed(2)));
        const remaining = Math.max(0, Number((netDue - totalPaid).toFixed(2)));
        const status = netDue === 0 || remaining === 0 ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid';

        rows.push({
          student: {
            _id: String(student._id),
            name: student.name,
            barcode: student.barcode,
            phone1: student.phone1,
            payType: student.payType,
            paidPart: student.paidPart
          },
          group: {
            _id: String(group._id),
            name: group.name,
            cost: group.cost,
            payMode: group.payMode,
            subjectName: group.subjectId?.name || '',
            teacherName: group.teacherId?.name || ''
          },
          payMode: effectiveMode,
          month: effectiveMode === 'monthly' ? targetMonth : null,
          year: effectiveMode === 'monthly' ? targetYear : null,
          sessionDate: effectiveMode === 'session' ? targetSessionDate : '',
          baseCost,
          totalDiscount,
          totalExtra,
          netDue,
          totalPaid,
          remaining,
          status,
          lastPaymentId: sPayments[0]?._id ? String(sPayments[0]._id) : null,
          payments: sPayments
        });
      }
    }

    return sendSuccess(res, {
      data: rows,
      message: 'تم جلب حالة المصروفات بنجاح',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

async function createSingleFeePayment(item, req, session) {
  const {
    studentId,
    groupId,
    payMode,
    month,
    year,
    sessionDate = '',
    discount = 0,
    extra = 0,
    paid,
    cashId,
    notes = ''
  } = item || {};

  if (!studentId || !groupId || !cashId) {
    const err = new Error('الطالب والمجموعة والخزينة حقول مطلوبة');
    err.status = 400;
    throw err;
  }

  const opts = session ? { session } : {};
  const [student, group, safe] = await Promise.all([
    Student.findOne({ _id: studentId, branchId: req.branchId }, null, opts).lean(),
    Group.findOne({ _id: groupId, branchId: req.branchId }, null, opts).lean(),
    Cash.findOne({ _id: cashId, branchId: req.branchId }, null, opts).lean()
  ]);

  if (!student) {
    const err = new Error('الطالب غير موجود');
    err.status = 404;
    throw err;
  }
  if (!group) {
    const err = new Error('المجموعة غير موجودة');
    err.status = 404;
    throw err;
  }
  if (!safe) {
    const err = new Error('الخزينة غير موجودة');
    err.status = 404;
    throw err;
  }

  const effectiveMode = payMode || group.payMode || 'monthly';
  const now = new Date();
  const resolvedMonth = effectiveMode === 'monthly' ? Number(month) || now.getMonth() + 1 : null;
  const resolvedYear = effectiveMode === 'monthly' ? Number(year) || now.getFullYear() : null;
  const resolvedSessionDate =
    effectiveMode === 'session' ? sessionDate || now.toISOString().slice(0, 10) : '';

  const periodFilter = {
    branchId: req.branchId,
    studentId,
    groupId,
    payMode: effectiveMode,
    ...(effectiveMode === 'monthly'
      ? { month: resolvedMonth, year: resolvedYear }
      : { sessionDate: resolvedSessionDate })
  };

  const priorPayments = await FeePayment.find(periodFilter, null, opts).lean();
  const fullBaseCost = computeStudentBaseCost(student, group);
  const priorDiscount = priorPayments.reduce((s, p) => s + (Number(p.discount) || 0), 0);
  const priorExtra = priorPayments.reduce((s, p) => s + (Number(p.extra) || 0), 0);
  const priorPaid = priorPayments.reduce((s, p) => s + (Number(p.paid) || 0), 0);

  const baseCost =
    priorPayments.length > 0
      ? Math.max(0, Number((fullBaseCost - priorDiscount + priorExtra - priorPaid).toFixed(2)))
      : fullBaseCost;

  const disc = Math.max(0, Number(discount) || 0);
  const ext = Math.max(0, Number(extra) || 0);
  const net = Math.max(0, Number((baseCost - disc + ext).toFixed(2)));
  const paidNum = Math.max(0, Number(paid ?? net));
  if (paidNum > net) {
    const err = new Error(`المبلغ المدفوع (${paidNum}) يتجاوز صافي المستحق (${net})`);
    err.status = 400;
    throw err;
  }
  const remaining = Math.max(0, Number((net - paidNum).toFixed(2)));
  const status = net === 0 || paidNum >= net ? 'paid' : paidNum > 0 ? 'partial' : 'unpaid';

  if (priorPayments.length > 0) {
    await FeePayment.updateMany(
      { _id: { $in: priorPayments.map((p) => p._id) } },
      { $set: { remaining: 0, status: remaining === 0 ? 'paid' : 'partial' } },
      opts
    );
  }

  const doc = {
    studentId,
    groupId,
    payMode: effectiveMode,
    month: resolvedMonth,
    year: resolvedYear,
    sessionDate: resolvedSessionDate,
    baseCost,
    discount: disc,
    extra: ext,
    net,
    paid: paidNum,
    remaining,
    status,
    cashId,
    notes: String(notes || '').trim(),
    branchId: req.branchId,
    createdBy: req.userId
  };

  const payment = session
    ? (await FeePayment.create([doc], { session }))[0]
    : await FeePayment.create(doc);

  if (paidNum > 0) {
    await recordCashMovement(
      {
        cashId,
        direction: 'in',
        amount: paidNum,
        date: new Date(),
        sourceType: 'FeePayment',
        sourceId: group._id,
        note: `تحصيل مصروفات: ${student.name} - ${group.name}${notes ? ' (' + notes + ')' : ''}`,
        branchId: req.branchId,
        createdBy: req.userId
      },
      session
    );
  }

  return payment;
}

// POST /api/finance/fees/pay
router.post('/fees/pay', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const payment = await runInTransaction((session) => createSingleFeePayment(req.body, req, session));

    const populated = await FeePayment.findById(payment._id)
      .populate('studentId', 'name barcode phone1 payType')
      .populate('groupId', 'name cost payMode')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: 'تم تحصيل المصروفات بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/finance/fees/pay-multiple
router.post('/fees/pay-multiple', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return sendError(res, 'يرجى تحديد مجموعة واحدة على الأقل للتحصيل', 400);
    }

    const createdList = await runInTransaction(async (session) => {
      const results = [];
      for (const item of items) {
        const p = await createSingleFeePayment(item, req, session);
        results.push(p);
      }
      return results;
    });

    const ids = createdList.map((p) => p._id);
    const populated = await FeePayment.find({ _id: { $in: ids } })
      .populate('studentId', 'name barcode phone1')
      .populate('groupId', 'name cost payMode')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: `تم تحصيل ${populated.length} إيصال مصروفات بنجاح`,
      total: populated.length,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/finance/fees/receipt/:id
router.get('/fees/receipt/:id', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const payment = await FeePayment.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('studentId', 'name barcode phone1 payType')
      .populate({
        path: 'groupId',
        select: 'name cost payMode subjectId teacherId',
        populate: [
          { path: 'subjectId', select: 'name' },
          { path: 'teacherId', select: 'name' }
        ]
      })
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .lean();

    if (!payment) return sendError(res, 'الإيصال غير موجود', 404);

    const company = await CompanyData.findOne({ branchId: req.branchId }).lean();

    return sendSuccess(res, {
      data: {
        company: company || {
          name: 'السنتر التعليمي',
          phone: '',
          address: '',
          logoUrl: '',
          receiptPrintStyle: '80mm',
          receiptNotes: ''
        },
        branchName: req.user?.branch?.name || 'الفرع الرئيسي',
        payment
      },
      message: 'تم تجهيز إيصال الدفع',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. Installments (Money In) — /api/finance/installments
// ============================================================

router.get('/installments', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const students = await Student.find({ branchId: req.branchId, name: regex }).select('_id').lean();
      filter.$or = [{ notes: regex }, { studentId: { $in: students.map((s) => s._id) } }];
    }

    const query = Installment.find(filter)
      .populate('studentId', 'name barcode phone1')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Installment.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب الأقساط بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/installments', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { studentId, amount, cashId, date, notes = '' } = req.body || {};
    if (!studentId || !cashId || !(Number(amount) > 0)) {
      return sendError(res, 'الطالب والخزينة والمبلغ (أكبر من صفر) حقول مطلوبة', 400);
    }

    const created = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [student, safe] = await Promise.all([
        Student.findOne({ _id: studentId, branchId: req.branchId }, null, opts).lean(),
        Cash.findOne({ _id: cashId, branchId: req.branchId }, null, opts).lean()
      ]);
      if (!student) {
        const err = new Error('الطالب غير موجود');
        err.status = 404;
        throw err;
      }
      if (!safe) {
        const err = new Error('الخزينة غير موجودة');
        err.status = 404;
        throw err;
      }

      const dt = date ? new Date(date) : new Date();
      const doc = {
        studentId,
        amount: Number(amount),
        cashId,
        date: dt,
        notes: String(notes || '').trim(),
        branchId: req.branchId,
        createdBy: req.userId
      };

      const inst = session
        ? (await Installment.create([doc], { session }))[0]
        : await Installment.create(doc);

      await recordCashMovement(
        {
          cashId,
          direction: 'in',
          amount: Number(amount),
          date: dt,
          sourceType: 'Installment',
          sourceId: inst._id,
          note: `قسط طالب: ${student.name}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
      return inst;
    });

    const populated = await Installment.findById(created._id)
      .populate('studentId', 'name barcode phone1')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم تسجيل القسط بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/installments/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const deleted = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const doc = await Installment.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }, opts).lean();
      if (!doc) {
        const err = new Error('القسط غير موجود');
        err.status = 404;
        throw err;
      }
      await CashMovement.deleteMany({ sourceType: 'Installment', sourceId: doc._id, branchId: req.branchId }, opts);
      return doc;
    });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف القسط بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 5. Returns / Refunds (Money Out, validate balance) — /api/finance/returns
// ============================================================

router.get('/returns', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const students = await Student.find({ branchId: req.branchId, name: regex }).select('_id').lean();
      filter.$or = [{ reason: regex }, { notes: regex }, { studentId: { $in: students.map((s) => s._id) } }];
    }

    const query = ReturnModel.find(filter)
      .populate('studentId', 'name barcode phone1')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), ReturnModel.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المرتجعات بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/returns', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { studentId, amount, cashId, date, reason = '', notes = '' } = req.body || {};
    if (!studentId || !cashId || !(Number(amount) > 0)) {
      return sendError(res, 'الطالب والخزينة والمبلغ (أكبر من صفر) حقول مطلوبة', 400);
    }

    const created = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const student = await Student.findOne({ _id: studentId, branchId: req.branchId }, null, opts).lean();
      if (!student) {
        const err = new Error('الطالب غير موجود');
        err.status = 404;
        throw err;
      }

      const safe = await getSafeBalance(cashId, req.branchId, session);
      if (Number(amount) > safe.currentBalance) {
        const err = new Error(`رصيد الخزينة "${safe.name}" غير كافٍ لصرف المرتجع (المتاح: ${safe.currentBalance} ج.م)`);
        err.status = 400;
        throw err;
      }

      const dt = date ? new Date(date) : new Date();
      const doc = {
        studentId,
        amount: Number(amount),
        cashId,
        date: dt,
        reason: String(reason || '').trim(),
        notes: String(notes || '').trim(),
        branchId: req.branchId,
        createdBy: req.userId
      };

      const ret = session
        ? (await ReturnModel.create([doc], { session }))[0]
        : await ReturnModel.create(doc);

      await recordCashMovement(
        {
          cashId,
          direction: 'out',
          amount: Number(amount),
          date: dt,
          sourceType: 'Return',
          sourceId: ret._id,
          note: `مرتجع طالب: ${student.name}${reason ? ' - ' + reason : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
      return ret;
    });

    const populated = await ReturnModel.findById(created._id)
      .populate('studentId', 'name barcode phone1')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم تسجيل المرتجع وصرفه من الخزينة بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/returns/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const deleted = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const doc = await ReturnModel.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }, opts).lean();
      if (!doc) {
        const err = new Error('المرتجع غير موجود');
        err.status = 404;
        throw err;
      }
      await CashMovement.deleteMany({ sourceType: 'Return', sourceId: doc._id, branchId: req.branchId }, opts);
      return doc;
    });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المرتجع بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 6. Expense Types & Expenses (Money Out)
// ============================================================

router.get('/expense-types', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const items = await ExpenseType.find({ branchId: req.branchId }).sort({ name: 1 }).lean();
    return sendSuccess(res, { data: items, message: 'تم جلب بنود المصروفات', total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/expense-types', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم بند المصروف مطلوب', 400);
    const created = await ExpenseType.create({ name, branchId: req.branchId, createdBy: req.userId });
    return sendSuccess(res, { data: created, message: 'تم إضافة بند المصروف بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/expense-types/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const used = await Expense.countDocuments({ expenseTypeId: req.params.id, branchId: req.branchId });
    if (used > 0) return sendError(res, 'لا يمكن حذف البند لوجود مصروفات مرتبطة به', 400);
    const deleted = await ExpenseType.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'بند المصروف غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف بند المصروف', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.get('/expenses', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.notes = new RegExp(escapeRegex(search), 'i');

    const query = Expense.find(filter)
      .populate('expenseTypeId', 'name')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Expense.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المصروفات بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/expenses', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { expenseTypeId, amount, cashId, date, notes = '' } = req.body || {};
    if (!expenseTypeId || !cashId || !(Number(amount) > 0)) {
      return sendError(res, 'بند المصروف والخزينة والمبلغ (أكبر من صفر) حقول مطلوبة', 400);
    }

    const created = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const typeDoc = await ExpenseType.findOne({ _id: expenseTypeId, branchId: req.branchId }, null, opts).lean();
      if (!typeDoc) {
        const err = new Error('بند المصروف غير موجود');
        err.status = 404;
        throw err;
      }

      const safe = await getSafeBalance(cashId, req.branchId, session);
      if (Number(amount) > safe.currentBalance) {
        const err = new Error(`رصيد الخزينة "${safe.name}" غير كافٍ (المتاح: ${safe.currentBalance} ج.م)`);
        err.status = 400;
        throw err;
      }

      const dt = date ? new Date(date) : new Date();
      const doc = {
        expenseTypeId,
        amount: Number(amount),
        cashId,
        date: dt,
        notes: String(notes || '').trim(),
        branchId: req.branchId,
        createdBy: req.userId
      };

      const exp = session
        ? (await Expense.create([doc], { session }))[0]
        : await Expense.create(doc);

      await recordCashMovement(
        {
          cashId,
          direction: 'out',
          amount: Number(amount),
          date: dt,
          sourceType: 'Expense',
          sourceId: exp._id,
          note: `مصروف (${typeDoc.name})${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
      return exp;
    });

    const populated = await Expense.findById(created._id)
      .populate('expenseTypeId', 'name')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم تسجيل المصروف بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/expenses/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const deleted = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const doc = await Expense.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }, opts).lean();
      if (!doc) {
        const err = new Error('المصروف غير موجود');
        err.status = 404;
        throw err;
      }
      await CashMovement.deleteMany({ sourceType: 'Expense', sourceId: doc._id, branchId: req.branchId }, opts);
      return doc;
    });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المصروف بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 7. Income Types & Incomes (Money In)
// ============================================================

router.get('/income-types', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const items = await IncomeType.find({ branchId: req.branchId }).sort({ name: 1 }).lean();
    return sendSuccess(res, { data: items, message: 'تم جلب بنود الإيرادات', total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/income-types', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم بند الإيراد مطلوب', 400);
    const created = await IncomeType.create({ name, branchId: req.branchId, createdBy: req.userId });
    return sendSuccess(res, { data: created, message: 'تم إضافة بند الإيراد بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/income-types/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const used = await Income.countDocuments({ incomeTypeId: req.params.id, branchId: req.branchId });
    if (used > 0) return sendError(res, 'لا يمكن حذف البند لوجود إيرادات مرتبطة به', 400);
    const deleted = await IncomeType.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'بند الإيراد غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف بند الإيراد', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.get('/incomes', requirePermission('finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.notes = new RegExp(escapeRegex(search), 'i');

    const query = Income.find(filter)
      .populate('incomeTypeId', 'name')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Income.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب الإيرادات الأخرى بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/incomes', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const { incomeTypeId, amount, cashId, date, notes = '' } = req.body || {};
    if (!incomeTypeId || !cashId || !(Number(amount) > 0)) {
      return sendError(res, 'بند الإيراد والخزينة والمبلغ (أكبر من صفر) حقول مطلوبة', 400);
    }

    const created = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const [typeDoc, safe] = await Promise.all([
        IncomeType.findOne({ _id: incomeTypeId, branchId: req.branchId }, null, opts).lean(),
        Cash.findOne({ _id: cashId, branchId: req.branchId }, null, opts).lean()
      ]);
      if (!typeDoc) {
        const err = new Error('بند الإيراد غير موجود');
        err.status = 404;
        throw err;
      }
      if (!safe) {
        const err = new Error('الخزينة غير موجودة');
        err.status = 404;
        throw err;
      }

      const dt = date ? new Date(date) : new Date();
      const doc = {
        incomeTypeId,
        amount: Number(amount),
        cashId,
        date: dt,
        notes: String(notes || '').trim(),
        branchId: req.branchId,
        createdBy: req.userId
      };

      const inc = session
        ? (await Income.create([doc], { session }))[0]
        : await Income.create(doc);

      await recordCashMovement(
        {
          cashId,
          direction: 'in',
          amount: Number(amount),
          date: dt,
          sourceType: 'Income',
          sourceId: inc._id,
          note: `إيراد (${typeDoc.name})${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
      return inc;
    });

    const populated = await Income.findById(created._id)
      .populate('incomeTypeId', 'name')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم تسجيل الإيراد بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.delete('/incomes/:id', requirePermission('finance.manage'), async (req, res, next) => {
  try {
    const deleted = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const doc = await Income.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }, opts).lean();
      if (!doc) {
        const err = new Error('الإيراد غير موجود');
        err.status = 404;
        throw err;
      }
      await CashMovement.deleteMany({ sourceType: 'Income', sourceId: doc._id, branchId: req.branchId }, opts);
      return doc;
    });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الإيراد بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
