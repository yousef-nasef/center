const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Group = require('../models/Group');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/apiResponse');

router.use(authenticate);

function normalizeDate(value) {
  if (!value) return new Date().toISOString().slice(0, 10);
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

function currentTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

// GET /api/attendance/roll?groupId&sessionDate
router.get('/roll', requirePermission('attendance.view'), async (req, res, next) => {
  try {
    const { groupId } = req.query;
    const sessionDate = normalizeDate(req.query.sessionDate);

    if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
      return sendError(res, 'يرجى اختيار المجموعة', 400);
    }

    const group = await Group.findOne({ _id: groupId, branchId: req.branchId })
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name')
      .lean();

    if (!group) return sendError(res, 'المجموعة غير موجودة', 404);

    const [students, attendanceDocs] = await Promise.all([
      Student.find({
        branchId: req.branchId,
        groupIds: groupId,
        accountStatus: 'active'
      })
        .sort({ name: 1 })
        .select('name barcode phone1 payType paidPart')
        .lean(),
      Attendance.find({
        branchId: req.branchId,
        groupId,
        sessionDate
      }).lean()
    ]);

    const attMap = new Map(attendanceDocs.map((a) => [String(a.studentId), a]));

    const roll = students.map((st) => {
      const rec = attMap.get(String(st._id));
      return {
        studentId: String(st._id),
        name: st.name,
        barcode: st.barcode,
        phone1: st.phone1,
        payType: st.payType,
        present: Boolean(rec),
        time: rec?.time || '',
        attendanceId: rec ? String(rec._id) : null
      };
    });

    const presentCount = roll.filter((r) => r.present).length;

    return sendSuccess(res, {
      data: {
        group,
        sessionDate,
        summary: {
          totalStudents: roll.length,
          presentCount,
          absentCount: roll.length - presentCount
        },
        roll
      },
      message: 'تم جلب كشف الحضور بنجاح',
      total: roll.length
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/attendance/scan
router.post('/scan', requirePermission('attendance.manage'), async (req, res, next) => {
  try {
    const { barcode, studentId, groupId } = req.body || {};
    const sessionDate = normalizeDate(req.body?.sessionDate);

    if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
      return sendError(res, 'يرجى اختيار المجموعة أولاً', 400);
    }

    let student;
    if (barcode && String(barcode).trim()) {
      student = await Student.findOne({
        branchId: req.branchId,
        barcode: String(barcode).trim()
      });
    } else if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
      student = await Student.findOne({ _id: studentId, branchId: req.branchId });
    } else {
      return sendError(res, 'يرجى مسح الباركود أو اختيار الطالب', 400);
    }

    if (!student) {
      return sendError(res, 'لم يتم العثور على طالب بهذا الباركود', 404);
    }

    if (student.accountStatus !== 'active') {
      return sendError(res, `حساب الطالب "${student.name}" موقوف حالياً`, 403);
    }

    const belongsToGroup = (student.groupIds || []).some((gid) => String(gid) === String(groupId));
    if (!belongsToGroup) {
      return sendError(res, `الطالب "${student.name}" غير مسجل في هذه المجموعة`, 400);
    }

    const existing = await Attendance.findOne({
      branchId: req.branchId,
      studentId: student._id,
      groupId,
      sessionDate
    }).lean();

    const nowTime = currentTimeHHMM();
    const attendance = await Attendance.findOneAndUpdate(
      {
        branchId: req.branchId,
        studentId: student._id,
        groupId,
        sessionDate
      },
      {
        $setOnInsert: {
          time: nowTime,
          status: 'present',
          createdBy: req.userId
        }
      },
      { new: true, upsert: true }
    ).lean();

    return sendSuccess(res, {
      data: {
        student: {
          _id: String(student._id),
          name: student.name,
          barcode: student.barcode,
          phone1: student.phone1,
          payType: student.payType
        },
        attendance,
        alreadyScanned: Boolean(existing)
      },
      message: existing
        ? `تم تسجيل حضور الطالب "${student.name}" مسبقاً في هذه الحصة`
        : `تم تسجيل حضور الطالب "${student.name}" بنجاح`,
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
