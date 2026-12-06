const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const CashMovement = require('../models/CashMovement');
const FeePayment = require('../models/FeePayment');
const Installment = require('../models/Installment');
const BookDelivery = require('../models/BookDelivery');
const Asset = require('../models/Asset');
const AssetInstallment = require('../models/AssetInstallment');
const Group = require('../models/Group');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const MessageLog = require('../models/MessageLog');
const Employee = require('../models/Employee');
const HallBooking = require('../models/HallBooking');
const SalaryPayment = require('../models/SalaryPayment');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/apiResponse');

router.use(authenticate);
router.use(requirePermission('reports.view', 'finance.view'));

function parseDateRange(query = {}, defaultToToday = false) {
  const now = new Date();
  let start;
  let end;
  if (query.date) {
    start = new Date(query.date);
    end = new Date(query.date);
  } else {
    start = query.dateFrom
      ? new Date(query.dateFrom)
      : defaultToToday
      ? new Date(now)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    end = query.dateTo ? new Date(query.dateTo) : new Date(now);
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return {
    start,
    end,
    startStr: start.toISOString().slice(0, 10),
    endStr: end.toISOString().slice(0, 10)
  };
}

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

// ============================================================
// 1. GET /api/reports/daily-closing
// ============================================================
router.get('/daily-closing', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query, true);
    const branchId = req.branchId;

    const [movements, feeDebts, bookDebts, unpaidInst, assets] = await Promise.all([
      CashMovement.find({
        branchId,
        date: { $gte: start, $lte: end },
        sourceType: { $ne: 'CashTransfer' }
      })
        .populate('cashId', 'name')
        .sort({ date: -1 })
        .lean(),
      FeePayment.aggregate([
        { $match: { branchId: new mongoose.Types.ObjectId(branchId), remaining: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$remaining' } } }
      ]),
      BookDelivery.aggregate([
        { $match: { branchId: new mongoose.Types.ObjectId(branchId), remaining: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$remaining' } } }
      ]),
      AssetInstallment.aggregate([
        { $match: { branchId: new mongoose.Types.ObjectId(branchId), status: 'due' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Asset.aggregate([
        { $match: { branchId: new mongoose.Types.ObjectId(branchId) } },
        { $group: { _id: null, total: { $sum: '$totalCost' } } }
      ])
    ]);

    const totalIncome = round2(
      movements.filter((m) => m.direction === 'in').reduce((s, m) => s + (Number(m.amount) || 0), 0)
    );
    const totalExpenses = round2(
      movements.filter((m) => m.direction === 'out').reduce((s, m) => s + (Number(m.amount) || 0), 0)
    );
    const receivables = round2((feeDebts[0]?.total || 0) + (bookDebts[0]?.total || 0));
    const liabilities = round2(unpaidInst[0]?.total || 0);
    const fixedAssetsTotal = round2(assets[0]?.total || 0);

    const rows = movements.map((m) => ({
      date: m.date,
      direction: m.direction === 'in' ? 'وارد' : 'صادر',
      sourceType: m.sourceType,
      safeName: m.cashId?.name || '—',
      amount: m.amount,
      note: m.note || '—'
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          totalIncome,
          totalExpenses,
          netCashFlow: round2(totalIncome - totalExpenses),
          receivables,
          liabilities,
          fixedAssetsTotal
        },
        rows
      },
      message: 'تم إنشاء تقرير التقفيل اليومي',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. GET /api/reports/debts (Owed to center)
// ============================================================
router.get('/debts', async (req, res, next) => {
  try {
    const branchId = req.branchId;
    const [sessionFees, monthlyFees, installments, books] = await Promise.all([
      FeePayment.find({ branchId, payMode: 'session', remaining: { $gt: 0 } })
        .populate('studentId', 'name barcode phone1 phone2')
        .populate('groupId', 'name')
        .lean(),
      FeePayment.find({ branchId, payMode: 'monthly', remaining: { $gt: 0 } })
        .populate('studentId', 'name barcode phone1 phone2')
        .populate('groupId', 'name')
        .lean(),
      Installment.find({ branchId })
        .populate('studentId', 'name barcode phone1 phone2')
        .lean(),
      BookDelivery.find({ branchId, remaining: { $gt: 0 } })
        .populate('studentId', 'name barcode phone1 phone2')
        .populate('bookId', 'name')
        .lean()
    ]);

    const rows = [];
    for (const f of sessionFees) {
      rows.push({
        category: 'مصروفات حصص',
        studentName: f.studentId?.name || '—',
        phone: f.studentId?.phone2 || f.studentId?.phone1 || '—',
        details: `${f.groupId?.name || ''} (${f.sessionDate || ''})`,
        total: f.net,
        paid: f.paid,
        remaining: f.remaining
      });
    }
    for (const f of monthlyFees) {
      rows.push({
        category: 'مصروفات شهرية',
        studentName: f.studentId?.name || '—',
        phone: f.studentId?.phone2 || f.studentId?.phone1 || '—',
        details: `${f.groupId?.name || ''} (${f.month}/${f.year})`,
        total: f.net,
        paid: f.paid,
        remaining: f.remaining
      });
    }
    for (const b of books) {
      rows.push({
        category: 'متبقي كتب ومذكرات',
        studentName: b.studentId?.name || '—',
        phone: b.studentId?.phone2 || b.studentId?.phone1 || '—',
        details: b.bookId?.name || 'كتاب',
        total: b.price,
        paid: b.paid,
        remaining: b.remaining
      });
    }

    const sessionTotal = round2(sessionFees.reduce((s, x) => s + x.remaining, 0));
    const monthlyTotal = round2(monthlyFees.reduce((s, x) => s + x.remaining, 0));
    const bookTotal = round2(books.reduce((s, x) => s + x.remaining, 0));
    const installmentsCollected = round2(installments.reduce((s, x) => s + (Number(x.amount) || 0), 0));

    return sendSuccess(res, {
      data: {
        summary: {
          sessionTotal,
          monthlyTotal,
          bookTotal,
          installmentsCollected,
          grandTotalDebts: round2(sessionTotal + monthlyTotal + bookTotal)
        },
        rows
      },
      message: 'تم إنشاء تقرير المستحقات للسنتر (المديونيات)',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. GET /api/reports/liabilities (Unpaid AssetInstallments)
// ============================================================
router.get('/liabilities', async (req, res, next) => {
  try {
    const branchId = req.branchId;
    const items = await AssetInstallment.find({ branchId, status: 'due' })
      .populate('assetId', 'name category')
      .populate('supplierId', 'name phone type')
      .sort({ dueDate: 1 })
      .lean();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const rows = items.map((it) => {
      const due = new Date(it.dueDate);
      const isOverdue = due < today;
      return {
        supplierName: it.supplierId?.name || '—',
        supplierPhone: it.supplierId?.phone || '—',
        assetName: it.assetId?.name || '—',
        category: it.assetId?.category || '—',
        installmentNumber: it.installmentNumber,
        dueDate: it.dueDate,
        amount: it.amount,
        status: isOverdue ? 'متأخر' : 'مستحق'
      };
    });

    const totalLiabilities = round2(items.reduce((s, x) => s + (Number(x.amount) || 0), 0));
    const overdueTotal = round2(
      items
        .filter((x) => new Date(x.dueDate) < today)
        .reduce((s, x) => s + (Number(x.amount) || 0), 0)
    );

    return sendSuccess(res, {
      data: {
        summary: {
          count: rows.length,
          totalLiabilities,
          overdueTotal
        },
        rows
      },
      message: 'تم إنشاء تقرير التزامات السنتر (أقساط الأصول)',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. GET /api/reports/income-statement
// ============================================================
router.get('/income-statement', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query);
    const agg = await CashMovement.aggregate([
      {
        $match: {
          branchId: new mongoose.Types.ObjectId(req.branchId),
          date: { $gte: start, $lte: end },
          sourceType: { $ne: 'CashTransfer' }
        }
      },
      {
        $group: {
          _id: { direction: '$direction', sourceType: '$sourceType' },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.direction': 1, total: -1 } }
    ]);

    let totalRevenues = 0;
    let totalExpenses = 0;
    const rows = agg.map((r) => {
      const isIn = r._id.direction === 'in';
      if (isIn) totalRevenues += r.total;
      else totalExpenses += r.total;
      return {
        type: isIn ? 'إيراد' : 'مصروف',
        sourceType: r._id.sourceType,
        count: r.count,
        amount: round2(r.total)
      };
    });

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          totalRevenues: round2(totalRevenues),
          totalExpenses: round2(totalExpenses),
          netProfit: round2(totalRevenues - totalExpenses)
        },
        rows
      },
      message: 'تم إنشاء قائمة الدخل',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 5. GET /api/reports/safe-movement
// ============================================================
router.get('/safe-movement', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query);
    const filter = { branchId: req.branchId, date: { $gte: start, $lte: end } };
    if (req.query.cashId && mongoose.Types.ObjectId.isValid(req.query.cashId)) {
      filter.cashId = req.query.cashId;
    }
    if (req.query.sourceType && req.query.sourceType !== 'all') {
      filter.sourceType = req.query.sourceType;
    }

    const movements = await CashMovement.find(filter)
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort({ date: -1 })
      .lean();

    const totalIn = round2(
      movements.filter((m) => m.direction === 'in').reduce((s, m) => s + m.amount, 0)
    );
    const totalOut = round2(
      movements.filter((m) => m.direction === 'out').reduce((s, m) => s + m.amount, 0)
    );

    const rows = movements.map((m) => ({
      date: m.date,
      safeName: m.cashId?.name || '—',
      direction: m.direction === 'in' ? 'وارد' : 'صادر',
      sourceType: m.sourceType,
      amount: m.amount,
      userName: m.createdBy?.name || '—',
      note: m.note || '—'
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          totalIn,
          totalOut,
          netMovement: round2(totalIn - totalOut),
          count: rows.length
        },
        rows
      },
      message: 'تم إنشاء تقرير حركة الخزينة',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 6. GET /api/reports/income-expenses (Cumulative running balance)
// ============================================================
router.get('/income-expenses', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query);
    const filter = {
      branchId: req.branchId,
      date: { $gte: start, $lte: end },
      sourceType: { $ne: 'CashTransfer' }
    };
    if (req.query.cashId && mongoose.Types.ObjectId.isValid(req.query.cashId)) {
      filter.cashId = req.query.cashId;
    }

    const movements = await CashMovement.find(filter)
      .populate('cashId', 'name')
      .sort({ date: 1, createdAt: 1 })
      .lean();

    let running = 0;
    let totalIn = 0;
    let totalOut = 0;

    const rows = movements.map((m) => {
      const inAmt = m.direction === 'in' ? Number(m.amount) || 0 : 0;
      const outAmt = m.direction === 'out' ? Number(m.amount) || 0 : 0;
      totalIn += inAmt;
      totalOut += outAmt;
      running = round2(running + inAmt - outAmt);
      return {
        date: m.date,
        safeName: m.cashId?.name || '—',
        sourceType: m.sourceType,
        note: m.note || '—',
        inAmount: inAmt,
        outAmount: outAmt,
        runningBalance: running
      };
    });

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          totalIn: round2(totalIn),
          totalOut: round2(totalOut),
          closingBalance: round2(running)
        },
        rows
      },
      message: 'تم إنشاء تقرير الإيرادات والمصروفات التراكمي',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 7. GET /api/reports/group-attendance
// ============================================================
router.get('/group-attendance', async (req, res, next) => {
  try {
    const { groupId } = req.query || {};
    if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
      return sendSuccess(res, {
        data: { summary: { studentsCount: 0, totalSessions: 0, totalPresent: 0 }, rows: [] },
        message: 'يرجى اختيار المجموعة',
        total: 0
      });
    }

    const { startStr, endStr } = parseDateRange(req.query);
    const [students, attRows, waLogs] = await Promise.all([
      Student.find({ branchId: req.branchId, groupIds: groupId, accountStatus: 'active' })
        .select('name barcode phone1 phone2')
        .sort({ name: 1 })
        .lean(),
      Attendance.find({
        branchId: req.branchId,
        groupId,
        sessionDate: { $gte: startStr, $lte: endStr }
      }).lean(),
      MessageLog.find({ branchId: req.branchId, groupId })
        .sort({ createdAt: -1 })
        .lean()
    ]);

    const distinctDates = [...new Set(attRows.map((a) => a.sessionDate))].sort();
    const attByStudent = new Map();
    for (const a of attRows) {
      const k = String(a.studentId);
      attByStudent.set(k, (attByStudent.get(k) || 0) + 1);
    }

    const waByStudent = new Map();
    for (const l of waLogs) {
      const k = String(l.studentId);
      if (!waByStudent.has(k)) {
        waByStudent.set(k, l.status === 'sent' ? 'تم الإرسال' : 'فشل');
      }
    }

    const rows = students.map((st) => {
      const presentCount = attByStudent.get(String(st._id)) || 0;
      const absentCount = Math.max(0, distinctDates.length - presentCount);
      return {
        studentName: st.name,
        barcode: st.barcode,
        phone: st.phone2 || st.phone1,
        presentCount,
        absentCount,
        attendanceRate:
          distinctDates.length > 0 ? `${Math.round((presentCount / distinctDates.length) * 100)}%` : '0%',
        waStatus: waByStudent.get(String(st._id)) || 'لم يُرسل'
      };
    });

    return sendSuccess(res, {
      data: {
        summary: {
          studentsCount: students.length,
          totalSessions: distinctDates.length,
          totalPresent: attRows.length
        },
        rows
      },
      message: 'تم إنشاء تقرير حضور المجموعة',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 8. GET /api/reports/group-students
// ============================================================
router.get('/group-students', async (req, res, next) => {
  try {
    const filter = { branchId: req.branchId, accountStatus: 'active' };
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      filter.groupIds = req.query.groupId;
    }

    const students = await Student.find(filter)
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .sort({ name: 1 })
      .lean();

    const payLabel = { full: 'كامل', partial: 'جزئي', exempt: 'معفى' };
    const rows = students.map((st) => ({
      name: st.name,
      barcode: st.barcode,
      stageSection: `${st.stageId?.name || ''} - ${st.sectionId?.name || ''}`,
      phone1: st.phone1,
      phone2: st.phone2 || '—',
      payType: payLabel[st.payType] || st.payType,
      paidPart: st.payType === 'partial' ? st.paidPart : 0
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          totalStudents: rows.length,
          fullCount: students.filter((s) => s.payType === 'full').length,
          partialCount: students.filter((s) => s.payType === 'partial').length,
          exemptCount: students.filter((s) => s.payType === 'exempt').length
        },
        rows
      },
      message: 'تم إنشاء كشف طلاب المجموعة',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 9. GET /api/reports/student-attendance
// ============================================================
router.get('/student-attendance', async (req, res, next) => {
  try {
    const { studentId } = req.query || {};
    if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
      return sendSuccess(res, {
        data: { summary: { count: 0 }, rows: [] },
        message: 'يرجى اختيار الطالب',
        total: 0
      });
    }

    const { startStr, endStr } = parseDateRange(req.query);
    const records = await Attendance.find({
      branchId: req.branchId,
      studentId,
      sessionDate: { $gte: startStr, $lte: endStr }
    })
      .populate('groupId', 'name')
      .sort({ sessionDate: -1 })
      .lean();

    const rows = records.map((r) => ({
      sessionDate: r.sessionDate,
      groupName: r.groupId?.name || '—',
      time: r.time || '—',
      status: 'حاضر'
    }));

    return sendSuccess(res, {
      data: {
        summary: { count: rows.length, dateFrom: startStr, dateTo: endStr },
        rows
      },
      message: 'تم إنشاء سجل حضور الطالب',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 10. GET /api/reports/unpaid-students
// ============================================================
router.get('/unpaid-students', async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const sessionDate = req.query.sessionDate || now.toISOString().slice(0, 10);

    const groupFilter = { branchId: req.branchId };
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      groupFilter._id = req.query.groupId;
    }

    const groups = await Group.find(groupFilter).lean();
    const groupIds = groups.map((g) => g._id);
    const groupMap = new Map(groups.map((g) => [String(g._id), g]));

    const [students, payments] = await Promise.all([
      Student.find({
        branchId: req.branchId,
        groupIds: { $in: groupIds },
        accountStatus: 'active',
        payType: { $ne: 'exempt' }
      })
        .select('name barcode phone1 phone2 payType paidPart groupIds')
        .lean(),
      FeePayment.find({
        branchId: req.branchId,
        groupId: { $in: groupIds },
        $or: [
          { payMode: 'monthly', month, year },
          { payMode: 'session', sessionDate }
        ]
      }).lean()
    ]);

    const paidMap = new Map();
    for (const p of payments) {
      const key = `${p.studentId}_${p.groupId}`;
      paidMap.set(key, (paidMap.get(key) || 0) + (Number(p.paid) || 0));
    }

    const rows = [];
    let totalDue = 0;
    for (const st of students) {
      for (const gid of st.groupIds || []) {
        const grp = groupMap.get(String(gid));
        if (!grp) continue;
        const baseCost = st.payType === 'partial' ? Number(st.paidPart) || 0 : Number(grp.cost) || 0;
        const paid = paidMap.get(`${st._id}_${grp._id}`) || 0;
        if (paid < baseCost) {
          const remaining = round2(baseCost - paid);
          totalDue += remaining;
          rows.push({
            studentName: st.name,
            barcode: st.barcode,
            phone: st.phone2 || st.phone1,
            groupName: grp.name,
            payMode: grp.payMode === 'session' ? `حصة (${sessionDate})` : `شهري (${month}/${year})`,
            required: baseCost,
            paid,
            remaining
          });
        }
      }
    }

    return sendSuccess(res, {
      data: {
        summary: { count: rows.length, totalDue: round2(totalDue) },
        rows
      },
      message: 'تم إنشاء تقرير الطلاب غير المسددين',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 11. GET /api/reports/paid-students
// ============================================================
router.get('/paid-students', async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();

    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
    const filter = {
      branchId: req.branchId,
      paid: { $gt: 0 },
      $or: [
        { month, year },
        { payMode: 'session', sessionDate: new RegExp(`^${monthPrefix}`) }
      ]
    };
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      filter.groupId = req.query.groupId;
    }

    const payments = await FeePayment.find(filter)
      .populate('studentId', 'name barcode phone1')
      .populate('groupId', 'name')
      .populate('cashId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const rows = payments.map((p) => ({
      receiptNumber: p.receiptNumber,
      studentName: p.studentId?.name || '—',
      barcode: p.studentId?.barcode || '—',
      groupName: p.groupId?.name || '—',
      net: p.net,
      paid: p.paid,
      remaining: p.remaining,
      safeName: p.cashId?.name || '—',
      date: p.createdAt
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          count: rows.length,
          totalPaid: round2(payments.reduce((s, p) => s + (Number(p.paid) || 0), 0)),
          month,
          year
        },
        rows
      },
      message: 'تم إنشاء تقرير الطلاب المسددين',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 12. GET /api/reports/teacher-classes
// ============================================================
router.get('/teacher-classes', async (req, res, next) => {
  try {
    const { startStr, endStr } = parseDateRange(req.query);
    const groupFilter = { branchId: req.branchId };
    if (req.query.teacherId && mongoose.Types.ObjectId.isValid(req.query.teacherId)) {
      groupFilter.teacherId = req.query.teacherId;
    }

    const groups = await Group.find(groupFilter).populate('teacherId', 'name').lean();
    const groupIds = groups.map((g) => g._id);
    const groupMap = new Map(groups.map((g) => [String(g._id), g]));

    const agg = await Attendance.aggregate([
      {
        $match: {
          branchId: new mongoose.Types.ObjectId(req.branchId),
          groupId: { $in: groupIds },
          sessionDate: { $gte: startStr, $lte: endStr }
        }
      },
      {
        $group: {
          _id: { groupId: '$groupId', sessionDate: '$sessionDate' },
          presentCount: { $sum: 1 }
        }
      },
      { $sort: { '_id.sessionDate': -1 } }
    ]);

    const rows = agg.map((r) => {
      const grp = groupMap.get(String(r._id.groupId));
      return {
        sessionDate: r._id.sessionDate,
        teacherName: grp?.teacherId?.name || '—',
        groupName: grp?.name || '—',
        presentCount: r.presentCount
      };
    });

    return sendSuccess(res, {
      data: {
        summary: {
          totalSessions: rows.length,
          totalAttendance: rows.reduce((s, r) => s + r.presentCount, 0)
        },
        rows
      },
      message: 'تم إنشاء تقرير حصص المدرسين',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 13. GET /api/reports/teacher-dues
// ============================================================
router.get('/teacher-dues', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query);
    const teacherFilter = { branchId: req.branchId, isTeacher: true };
    if (req.query.teacherId && mongoose.Types.ObjectId.isValid(req.query.teacherId)) {
      teacherFilter._id = req.query.teacherId;
    }

    const [teachers, groups, feePayments] = await Promise.all([
      Employee.find(teacherFilter).lean(),
      Group.find({ branchId: req.branchId }).lean(),
      FeePayment.find({ branchId: req.branchId, createdAt: { $gte: start, $lte: end } }).lean()
    ]);

    const groupToTeacher = new Map(groups.map((g) => [String(g._id), String(g.teacherId)]));
    const collectedByTeacher = new Map();
    for (const f of feePayments) {
      const tid = groupToTeacher.get(String(f.groupId));
      if (!tid) continue;
      collectedByTeacher.set(tid, (collectedByTeacher.get(tid) || 0) + (Number(f.paid) || 0));
    }

    const rows = teachers.map((t) => {
      const collected = round2(collectedByTeacher.get(String(t._id)) || 0);
      const teacherShare =
        t.payType === 'fixed'
          ? round2(t.salary)
          : round2((collected * (Number(t.teacherPercent) || 0)) / 100);
      const centerShare = round2(Math.max(0, collected - teacherShare));
      return {
        teacherName: t.name,
        phone: t.phone,
        payType: t.payType === 'fixed' ? 'راتب ثابت' : `نسبة ${t.teacherPercent}%`,
        collected,
        teacherShare,
        centerShare
      };
    });

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          totalCollected: round2(rows.reduce((s, r) => s + r.collected, 0)),
          totalTeacherShare: round2(rows.reduce((s, r) => s + r.teacherShare, 0)),
          totalCenterShare: round2(rows.reduce((s, r) => s + r.centerShare, 0))
        },
        rows
      },
      message: 'تم إنشاء تقرير مستحقات المدرسين',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 14a. GET /api/reports/hall-rent
// ============================================================
router.get('/hall-rent', async (req, res, next) => {
  try {
    const { start, end, startStr, endStr } = parseDateRange(req.query);
    const filter = { branchId: req.branchId, date: { $gte: start, $lte: end } };
    if (req.query.hallId && mongoose.Types.ObjectId.isValid(req.query.hallId)) {
      filter.hallId = req.query.hallId;
    }

    const bookings = await HallBooking.find(filter)
      .populate('hallId', 'name')
      .populate('groupId', 'name')
      .sort({ date: -1 })
      .lean();

    const rows = bookings.map((b) => ({
      date: b.date,
      hallName: b.hallId?.name || '—',
      timeRange: `${b.from} - ${b.to}`,
      groupName: b.groupId?.name || '—',
      totalCost: b.totalCost,
      notes: b.notes || '—'
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          dateFrom: startStr,
          dateTo: endStr,
          bookingsCount: rows.length,
          totalRent: round2(bookings.reduce((s, b) => s + (Number(b.totalCost) || 0), 0))
        },
        rows
      },
      message: 'تم إنشاء تقرير إيجار وحجوزات القاعات',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 14b. GET /api/reports/employee-salaries
// ============================================================
router.get('/employee-salaries', async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();

    const payments = await SalaryPayment.find({ branchId: req.branchId, month, year })
      .populate({
        path: 'employeeId',
        select: 'name phone jobId',
        populate: { path: 'jobId', select: 'name' }
      })
      .populate('cashId', 'name')
      .sort({ payDate: -1 })
      .lean();

    const rows = payments.map((p) => ({
      employeeName: p.employeeId?.name || '—',
      jobName: p.employeeId?.jobId?.name || '—',
      payDate: p.payDate,
      baseSalary: p.baseSalary,
      deductions: p.deductions,
      bonus: p.bonus,
      netPaid: p.netPaid,
      safeName: p.cashId?.name || '—'
    }));

    return sendSuccess(res, {
      data: {
        summary: {
          month,
          year,
          paidCount: rows.length,
          totalBase: round2(payments.reduce((s, p) => s + p.baseSalary, 0)),
          totalDeductions: round2(payments.reduce((s, p) => s + p.deductions, 0)),
          totalBonus: round2(payments.reduce((s, p) => s + p.bonus, 0)),
          totalNetPaid: round2(payments.reduce((s, p) => s + p.netPaid, 0))
        },
        rows
      },
      message: 'تم إنشاء تقرير رواتب الموظفين',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
