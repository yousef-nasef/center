const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Employee = require('../models/Employee');
const Job = require('../models/Job');
const Group = require('../models/Group');
const ScheduleSlot = require('../models/ScheduleSlot');
const CashMovement = require('../models/CashMovement');
const Attendance = require('../models/Attendance');
const SalaryPayment = require('../models/SalaryPayment');
const EmployeeAttendance = require('../models/EmployeeAttendance');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/teachers/stats
router.get('/stats', requirePermission('teachers.view'), async (req, res, next) => {
  try {
    const teachers = await Employee.find({ branchId: req.branchId, isTeacher: true }).lean();
    const count = teachers.length;
    const percentageTeachers = teachers.filter((t) => t.payType === 'percentage');
    const fixedTeachers = teachers.filter((t) => t.payType === 'fixed');

    const avgTeacherPercent =
      percentageTeachers.length > 0
        ? Number(
            (
              percentageTeachers.reduce((sum, t) => sum + (Number(t.teacherPercent) || 0), 0) /
              percentageTeachers.length
            ).toFixed(1)
          )
        : 0;

    const avgCenterPercent =
      percentageTeachers.length > 0 ? Number((100 - avgTeacherPercent).toFixed(1)) : 0;

    return sendSuccess(res, {
      data: {
        count,
        percentageCount: percentageTeachers.length,
        fixedCount: fixedTeachers.length,
        avgTeacherPercent,
        avgCenterPercent
      },
      message: 'تم جلب إحصائيات المدرسين',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/teachers/:id/dues?dateFrom&dateTo
router.get('/:id/dues', requirePermission('teachers.view', 'finance.view'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, 'معرف المدرس غير صالح', 400);
    }

    const teacher = await Employee.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('jobId', 'name')
      .lean();
    if (!teacher) {
      return sendError(res, 'المدرس غير موجود', 404);
    }

    const now = new Date();
    const dateFrom = req.query.dateFrom
      ? new Date(req.query.dateFrom)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    dateFrom.setHours(0, 0, 0, 0);

    const dateTo = req.query.dateTo ? new Date(req.query.dateTo) : new Date(now);
    dateTo.setHours(23, 59, 59, 999);

    const groups = await Group.find({ branchId: req.branchId, teacherId: teacher._id })
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .lean();

    const groupIds = groups.map((g) => g._id);

    const fromIso = dateFrom.toISOString().slice(0, 10);
    const toIso = dateTo.toISOString().slice(0, 10);

    const [slots, attendanceRows, incomeMovements, payoutMovements] = await Promise.all([
      ScheduleSlot.find({ branchId: req.branchId, groupId: { $in: groupIds } })
        .populate('hallId', 'name')
        .lean(),
      Attendance.find({
        branchId: req.branchId,
        groupId: { $in: groupIds },
        sessionDate: { $gte: fromIso, $lte: toIso },
        status: 'present'
      }).lean(),
      CashMovement.find({
        branchId: req.branchId,
        direction: 'in',
        date: { $gte: dateFrom, $lte: dateTo },
        sourceId: { $in: [...groupIds, teacher._id] }
      }).lean(),
      CashMovement.find({
        branchId: req.branchId,
        direction: 'out',
        date: { $gte: dateFrom, $lte: dateTo },
        sourceId: teacher._id
      }).lean()
    ]);

    const teacherPercent = teacher.payType === 'percentage' ? Number(teacher.teacherPercent) || 0 : 0;
    const centerPercent = teacher.payType === 'percentage' ? Number(teacher.centerPercent) || 0 : 100;

    const groupBreakdown = groups.map((g) => {
      const gid = String(g._id);
      const groupSlots = slots.filter((s) => String(s.groupId) === gid);
      const presentCount = attendanceRows.filter((a) => String(a.groupId) === gid).length;
      const recordedIncome = incomeMovements
        .filter((m) => String(m.sourceId) === gid)
        .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);

      // Estimate collected amount from recorded cash movements, falling back to attendance * group cost
      const collected = recordedIncome > 0 ? recordedIncome : presentCount * (Number(g.cost) || 0);
      const teacherShare =
        teacher.payType === 'percentage' ? Number(((collected * teacherPercent) / 100).toFixed(2)) : 0;
      const centerShare = Number((collected - teacherShare).toFixed(2));

      return {
        groupId: gid,
        groupName: g.name,
        stageName: g.stageId?.name || '—',
        sectionName: g.sectionId?.name || '—',
        subjectName: g.subjectId?.name || '—',
        payMode: g.payMode,
        cost: g.cost,
        slotsCount: groupSlots.length,
        presentCount,
        collected,
        teacherShare,
        centerShare
      };
    });

    const directTeacherIncome = incomeMovements
      .filter((m) => String(m.sourceId) === String(teacher._id))
      .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);

    const totalCollected = Number(
      (
        groupBreakdown.reduce((sum, g) => sum + g.collected, 0) + directTeacherIncome
      ).toFixed(2)
    );

    const percentageDue = Number(((totalCollected * teacherPercent) / 100).toFixed(2));
    const fixedSalary = teacher.payType === 'fixed' ? Number(teacher.salary) || 0 : 0;
    const totalDue = teacher.payType === 'fixed' ? fixedSalary : percentageDue;
    const centerShareTotal = Number((totalCollected - (teacher.payType === 'percentage' ? percentageDue : 0)).toFixed(2));
    const alreadyPaid = Number(
      payoutMovements.reduce((sum, m) => sum + (Number(m.amount) || 0), 0).toFixed(2)
    );
    const netDue = Number(Math.max(0, totalDue - alreadyPaid).toFixed(2));

    return sendSuccess(res, {
      data: {
        teacher,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
        summary: {
          groupsCount: groups.length,
          totalCollected,
          teacherPercent,
          centerPercent,
          fixedSalary,
          totalDue,
          centerShareTotal,
          alreadyPaid,
          netDue
        },
        groupBreakdown,
        payouts: payoutMovements
      },
      message: 'تم احتساب مستحقات المدرس بنجاح',
      total: groupBreakdown.length
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/teachers
router.get('/', requirePermission('teachers.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.all !== 'true') {
      filter.isTeacher = true;
    }
    if (req.query.payType && ['percentage', 'fixed'].includes(req.query.payType)) {
      filter.payType = req.query.payType;
    }
    if (req.query.jobId && mongoose.Types.ObjectId.isValid(req.query.jobId)) {
      filter.jobId = req.query.jobId;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { ssn: regex }, { address: regex }];
    }

    const query = Employee.find(filter).populate('jobId', 'name').sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Employee.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المدرسين بنجاح', total });
  } catch (err) {
    next(err);
  }
});

// GET /api/teachers/:id
router.get('/:id', requirePermission('teachers.view'), async (req, res, next) => {
  try {
    const item = await Employee.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('jobId', 'name')
      .lean();
    if (!item) return sendError(res, 'المدرس/الموظف غير موجود', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات المدرس', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/teachers
router.post('/', requirePermission('teachers.manage'), async (req, res, next) => {
  try {
    const {
      name,
      phone,
      ssn = '',
      address = '',
      jobId,
      isTeacher = true,
      payType = 'percentage',
      salary = 0,
      teacherPercent = 70
    } = req.body || {};

    if (!name || !String(name).trim() || !phone || !String(phone).trim() || !jobId) {
      return sendError(res, 'الاسم ورقم الهاتف والوظيفة حقول مطلوبة', 400);
    }

    const jobExists = await Job.findOne({ _id: jobId, branchId: req.branchId });
    if (!jobExists) return sendError(res, 'الوظيفة المختارة غير موجودة', 404);

    const resolvedPayType = payType === 'fixed' ? 'fixed' : 'percentage';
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
    const tp = resolvedPayType === 'fixed' ? 0 : Number(teacherPercent ?? 70);

    const created = await Employee.create({
      name: String(name).trim(),
      phone: String(phone).trim(),
      ssn: String(ssn || '').trim(),
      address: String(address || '').trim(),
      jobId,
      isTeacher: Boolean(isTeacher),
      payType: payType === 'fixed' ? 'fixed' : 'percentage',
      salary: Number(salary) || 0,
      teacherPercent: tp,
      centerPercent: Number((100 - tp).toFixed(2)),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await Employee.findById(created._id).populate('jobId', 'name').lean();
    return sendSuccess(res, { data: populated, message: 'تم إضافة المدرس بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

// PUT /api/teachers/:id
router.put('/:id', requirePermission('teachers.manage'), async (req, res, next) => {
  try {
    const emp = await Employee.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!emp) return sendError(res, 'المدرس/الموظف غير موجود', 404);

    const { name, phone, ssn, address, jobId, isTeacher, payType, salary, teacherPercent, centerPercent } = req.body || {};

    const nextPayType = payType !== undefined ? (payType === 'fixed' ? 'fixed' : 'percentage') : emp.payType;
    if (nextPayType === 'percentage' && teacherPercent !== undefined) {
      const tpNum = Number(teacherPercent);
      if (!Number.isFinite(tpNum) || tpNum < 0 || tpNum > 100) {
        return sendError(res, 'نسبة المدرس يجب أن تكون بين 0 و 100', 400);
      }
      if (centerPercent !== undefined && Math.abs(tpNum + Number(centerPercent) - 100) > 0.01) {
        return sendError(res, 'مجموع نسبة المدرس ونسبة السنتر يجب أن يساوي 100%', 400);
      }
    }

    if (name !== undefined) emp.name = String(name).trim();
    if (phone !== undefined) emp.phone = String(phone).trim();
    if (ssn !== undefined) emp.ssn = String(ssn || '').trim();
    if (address !== undefined) emp.address = String(address || '').trim();
    if (jobId !== undefined) emp.jobId = jobId;
    if (isTeacher !== undefined) emp.isTeacher = Boolean(isTeacher);
    if (payType !== undefined) emp.payType = payType === 'fixed' ? 'fixed' : 'percentage';
    if (salary !== undefined) emp.salary = Number(salary) || 0;
    if (teacherPercent !== undefined) emp.teacherPercent = Number(teacherPercent);

    await emp.save();

    const populated = await Employee.findById(emp._id).populate('jobId', 'name').lean();
    return sendSuccess(res, { data: populated, message: 'تم تعديل بيانات المدرس بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/teachers/:id
router.delete('/:id', requirePermission('teachers.manage'), async (req, res, next) => {
  try {
    const [hasGroups, hasSalaries] = await Promise.all([
      Group.countDocuments({ teacherId: req.params.id, branchId: req.branchId }),
      SalaryPayment.countDocuments({ employeeId: req.params.id, branchId: req.branchId })
    ]);
    if (hasGroups > 0) {
      return sendError(res, 'لا يمكن حذف المدرس لوجود مجموعات مرتبطة به', 400);
    }
    if (hasSalaries > 0) {
      return sendError(res, 'لا يمكن حذف المدرس لوجود رواتب مصروفة له', 400);
    }

    const deleted = await Employee.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'المدرس/الموظف غير موجود', 404);
    await EmployeeAttendance.deleteMany({ employeeId: req.params.id, branchId: req.branchId });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المدرس بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
