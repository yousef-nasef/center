const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Employee = require('../models/Employee');
const EmployeeAttendance = require('../models/EmployeeAttendance');
const SalaryPayment = require('../models/SalaryPayment');
const Job = require('../models/Job');
const Cash = require('../models/Cash');
const Group = require('../models/Group');

const { runInTransaction, recordCashMovement, getSafeBalance } = require('../services/cashLedger.service');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// ============================================================
// 1. Employees CRUD (All Staff: Teachers & Non-Teachers)
//    /api/staff/employees
// ============================================================

router.get('/employees', requirePermission('staff.view', 'teachers.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.isTeacher === 'true') filter.isTeacher = true;
    else if (req.query.isTeacher === 'false') filter.isTeacher = false;

    if (req.query.isActive === 'true') filter.isActive = true;
    else if (req.query.isActive === 'false') filter.isActive = false;

    if (req.query.jobId && mongoose.Types.ObjectId.isValid(req.query.jobId)) {
      filter.jobId = req.query.jobId;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { ssn: rx }, { address: rx }];
    }

    const query = Employee.find(filter).populate('jobId', 'name').sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Employee.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب الموظفين بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/employees', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const {
      name,
      phone,
      ssn = '',
      address = '',
      jobId,
      isTeacher = false,
      payType,
      salary = 0,
      teacherPercent = 70,
      isActive = true
    } = req.body || {};

    if (!name || !String(name).trim()) return sendError(res, 'اسم الموظف مطلوب', 400);
    if (!phone || !String(phone).trim()) return sendError(res, 'رقم الهاتف مطلوب', 400);
    if (!jobId) return sendError(res, 'الوظيفة مطلوبة', 400);

    const job = await Job.findOne({ _id: jobId, branchId: req.branchId }).lean();
    if (!job) return sendError(res, 'الوظيفة المختارة غير موجودة', 404);

    const resolvedPayType = payType || (isTeacher ? 'percentage' : 'fixed');
    if (resolvedPayType === 'percentage') {
      const tpNum = Number(teacherPercent ?? 70);
      if (!Number.isFinite(tpNum) || tpNum < 0 || tpNum > 100) {
        return sendError(res, 'نسبة المدرس يجب أن تكون بين 0 و 100', 400);
      }
      if (
        req.body?.centerPercent !== undefined &&
        Math.abs(tpNum + Number(req.body.centerPercent) - 100) > 0.01
      ) {
        return sendError(res, 'مجموع نسبة المدرس ونسبة السنتر يجب أن يساوي 100%', 400);
      }
    }

    const created = await Employee.create({
      name: String(name).trim(),
      phone: String(phone).trim(),
      ssn: String(ssn || '').trim(),
      address: String(address || '').trim(),
      jobId,
      isTeacher: Boolean(isTeacher),
      payType: resolvedPayType,
      salary: Number(salary) || 0,
      teacherPercent: resolvedPayType === 'percentage' ? Number(teacherPercent ?? 70) : 0,
      isActive: Boolean(isActive),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await Employee.findById(created._id).populate('jobId', 'name').lean();
    return sendSuccess(res, {
      data: populated,
      message: 'تم إضافة الموظف بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

router.put('/employees/:id', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const {
      name,
      phone,
      ssn = '',
      address = '',
      jobId,
      isTeacher,
      payType,
      salary,
      teacherPercent,
      isActive
    } = req.body || {};

    const existing = await Employee.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!existing) return sendError(res, 'الموظف غير موجود', 404);

    if (name !== undefined) existing.name = String(name).trim();
    if (phone !== undefined) existing.phone = String(phone).trim();
    if (ssn !== undefined) existing.ssn = String(ssn || '').trim();
    if (address !== undefined) existing.address = String(address || '').trim();
    if (jobId !== undefined) {
      const job = await Job.findOne({ _id: jobId, branchId: req.branchId }).lean();
      if (!job) return sendError(res, 'الوظيفة المختارة غير موجودة', 404);
      existing.jobId = jobId;
    }
    const nextPayType = payType !== undefined ? payType : existing.payType;
    if (nextPayType === 'percentage' && teacherPercent !== undefined) {
      const tpNum = Number(teacherPercent);
      if (!Number.isFinite(tpNum) || tpNum < 0 || tpNum > 100) {
        return sendError(res, 'نسبة المدرس يجب أن تكون بين 0 و 100', 400);
      }
      if (
        req.body?.centerPercent !== undefined &&
        Math.abs(tpNum + Number(req.body.centerPercent) - 100) > 0.01
      ) {
        return sendError(res, 'مجموع نسبة المدرس ونسبة السنتر يجب أن يساوي 100%', 400);
      }
    }
    if (isTeacher !== undefined) existing.isTeacher = Boolean(isTeacher);
    if (payType !== undefined) existing.payType = payType;
    if (salary !== undefined) existing.salary = Number(salary) || 0;
    if (teacherPercent !== undefined) existing.teacherPercent = Number(teacherPercent) || 0;
    if (isActive !== undefined) existing.isActive = Boolean(isActive);

    await existing.save();
    const populated = await Employee.findById(existing._id).populate('jobId', 'name').lean();
    return sendSuccess(res, { data: populated, message: 'تم تعديل بيانات الموظف بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/employees/:id', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const [salaryCount, groupCount] = await Promise.all([
      SalaryPayment.countDocuments({ employeeId: req.params.id, branchId: req.branchId }),
      Group.countDocuments({ teacherId: req.params.id, branchId: req.branchId })
    ]);
    if (salaryCount > 0) {
      return sendError(res, 'لا يمكن حذف الموظف لوجود رواتب مصروفة له، يمكنك إيقاف تفعيله بدلاً من ذلك', 400);
    }
    if (groupCount > 0) {
      return sendError(res, 'لا يمكن حذف الموظف لارتباطه بمجموعات دراسية', 400);
    }

    const deleted = await Employee.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الموظف غير موجود', 404);

    await EmployeeAttendance.deleteMany({ employeeId: req.params.id, branchId: req.branchId });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الموظف بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. Employee Attendance — /api/staff/attendance
// ============================================================

router.get('/attendance', requirePermission('staff.view', 'teachers.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) {
      filter.employeeId = req.query.employeeId;
    }

    if (req.query.dateFrom || req.query.dateTo) {
      filter.date = {};
      if (req.query.dateFrom) filter.date.$gte = String(req.query.dateFrom).trim();
      if (req.query.dateTo) filter.date.$lte = String(req.query.dateTo).trim();
    }

    let items = await EmployeeAttendance.find(filter)
      .populate({
        path: 'employeeId',
        select: 'name phone jobId isTeacher',
        populate: { path: 'jobId', select: 'name' }
      })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (it) =>
          String(it.employeeId?.name || '').toLowerCase().includes(q) ||
          String(it.date || '').includes(q) ||
          String(it.notes || '').toLowerCase().includes(q)
      );
    }

    const total = items.length;
    if (!fetchAll) {
      items = items.slice(skip, skip + limit);
    }

    return sendSuccess(res, { data: items, message: 'تم جلب سجل حضور وانصراف الموظفين', total });
  } catch (err) {
    next(err);
  }
});

router.post('/attendance', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { employeeId, date, checkInTime = '', checkOutTime = '', notes = '' } = req.body || {};
    if (!employeeId) return sendError(res, 'يرجى اختيار الموظف', 400);
    if (!date) return sendError(res, 'التاريخ مطلوب', 400);

    const emp = await Employee.findOne({ _id: employeeId, branchId: req.branchId }).lean();
    if (!emp) return sendError(res, 'الموظف غير موجود', 404);

    const created = await EmployeeAttendance.create({
      employeeId,
      date: String(date).trim(),
      checkInTime: String(checkInTime || '').trim(),
      checkOutTime: String(checkOutTime || '').trim(),
      notes: String(notes || '').trim(),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await EmployeeAttendance.findById(created._id)
      .populate({
        path: 'employeeId',
        select: 'name phone jobId isTeacher',
        populate: { path: 'jobId', select: 'name' }
      })
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: 'تم تسجيل الحضور والانصراف بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

router.put('/attendance/:id', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { date, checkInTime, checkOutTime, notes } = req.body || {};
    const update = {};
    if (date !== undefined) update.date = String(date).trim();
    if (checkInTime !== undefined) update.checkInTime = String(checkInTime || '').trim();
    if (checkOutTime !== undefined) update.checkOutTime = String(checkOutTime || '').trim();
    if (notes !== undefined) update.notes = String(notes || '').trim();

    const updated = await EmployeeAttendance.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      { $set: update },
      { new: true, runValidators: true }
    )
      .populate({
        path: 'employeeId',
        select: 'name phone jobId isTeacher',
        populate: { path: 'jobId', select: 'name' }
      })
      .lean();

    if (!updated) return sendError(res, 'سجل الحضور غير موجود', 404);
    return sendSuccess(res, { data: updated, message: 'تم تحديث سجل الحضور بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/attendance/:id', requirePermission('staff.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const deleted = await EmployeeAttendance.findOneAndDelete({
      _id: req.params.id,
      branchId: req.branchId
    }).lean();
    if (!deleted) return sendError(res, 'سجل الحضور غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف سجل الحضور بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. Monthly Salaries — GET /api/staff/salaries & POST /pay
// ============================================================

router.get('/salaries', requirePermission('staff.view', 'finance.view'), async (req, res, next) => {
  try {
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    if (month < 1 || month > 12) return sendError(res, 'الشهر يجب أن يكون بين 1 و 12', 400);

    const [employees, payments] = await Promise.all([
      Employee.find({ branchId: req.branchId, isActive: { $ne: false } })
        .populate('jobId', 'name')
        .sort({ isTeacher: 1, name: 1 })
        .lean(),
      SalaryPayment.find({ branchId: req.branchId, month, year })
        .populate('cashId', 'name')
        .lean()
    ]);

    const paymentMap = new Map(payments.map((p) => [String(p.employeeId), p]));

    let rows = employees.map((emp) => {
      const payment = paymentMap.get(String(emp._id)) || null;
      return {
        employee: emp,
        month,
        year,
        baseSalary: payment ? payment.baseSalary : Number(emp.salary) || 0,
        deductions: payment ? payment.deductions : 0,
        bonus: payment ? payment.bonus : 0,
        netPaid: payment ? payment.netPaid : 0,
        status: payment ? 'paid' : 'unpaid',
        payment
      };
    });

    if (search) {
      rows = rows.filter(
        (r) =>
          String(r.employee.name || '').toLowerCase().includes(search) ||
          String(r.employee.phone || '').toLowerCase().includes(search) ||
          String(r.employee.jobId?.name || '').toLowerCase().includes(search)
      );
    }

    return sendSuccess(res, {
      data: rows,
      message: `تم جلب كشف الرواتب لشهر ${month}/${year}`,
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

router.post('/salaries/pay', requirePermission('staff.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const {
      employeeId,
      month,
      year,
      payDate,
      baseSalary,
      deductions = 0,
      bonus = 0,
      cashId,
      notes = ''
    } = req.body || {};

    if (!employeeId) return sendError(res, 'يرجى اختيار الموظف', 400);
    const numMonth = parseInt(month, 10);
    const numYear = parseInt(year, 10);
    if (!numMonth || numMonth < 1 || numMonth > 12) return sendError(res, 'الشهر غير صالح', 400);
    if (!numYear || numYear < 2020) return sendError(res, 'السنة غير صالحة', 400);
    if (!cashId) return sendError(res, 'يرجى اختيار الخزينة', 400);

    const numBase = Number(baseSalary);
    const numDed = Number(deductions) || 0;
    const numBonus = Number(bonus) || 0;
    if (!Number.isFinite(numBase) || numBase < 0) return sendError(res, 'الراتب الأساسي غير صالح', 400);
    if (numDed < 0 || numBonus < 0) return sendError(res, 'الخصومات والحوافز لا يمكن أن تكون سالبة', 400);

    const netPaid = Number((numBase - numDed + numBonus).toFixed(2));
    if (netPaid <= 0) {
      return sendError(res, 'صافي الراتب يجب أن يكون أكبر من صفر', 400);
    }

    const [emp, safe, existing] = await Promise.all([
      Employee.findOne({ _id: employeeId, branchId: req.branchId }).lean(),
      Cash.findOne({ _id: cashId, branchId: req.branchId }).lean(),
      SalaryPayment.findOne({ branchId: req.branchId, employeeId, month: numMonth, year: numYear }).lean()
    ]);

    if (!emp) return sendError(res, 'الموظف غير موجود', 404);
    if (!safe) return sendError(res, 'الخزينة غير موجودة', 404);
    if (existing) {
      return sendError(res, `تم صرف راتب ${emp.name} لشهر ${numMonth}/${numYear} بالفعل`, 409);
    }

    const pDate = payDate ? new Date(payDate) : new Date();

    const created = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const safeBalance = await getSafeBalance(cashId, req.branchId, session);
      if (netPaid > safeBalance.currentBalance) {
        const err = new Error(
          `رصيد الخزينة "${safeBalance.name}" غير كافٍ لصرف الراتب (المتاح: ${safeBalance.currentBalance} ج.م)`
        );
        err.status = 400;
        throw err;
      }

      const [payment] = await SalaryPayment.create(
        [
          {
            employeeId,
            month: numMonth,
            year: numYear,
            payDate: pDate,
            baseSalary: numBase,
            deductions: numDed,
            bonus: numBonus,
            netPaid,
            cashId,
            notes: String(notes || '').trim(),
            branchId: req.branchId,
            createdBy: req.userId
          }
        ],
        opts
      );

      await recordCashMovement(
        {
          cashId,
          direction: 'out',
          amount: netPaid,
          date: pDate,
          sourceType: 'SalaryPayment',
          sourceId: payment._id,
          note: `صرف راتب ${emp.name} عن شهر ${numMonth}/${numYear}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );

      return payment;
    });

    const populated = await SalaryPayment.findById(created._id)
      .populate('employeeId', 'name phone')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: `تم صرف راتب ${emp.name} بنجاح`,
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
