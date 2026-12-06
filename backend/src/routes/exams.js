const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Exam = require('../models/Exam');
const Grade = require('../models/Grade');
const Section = require('../models/Section');
const Student = require('../models/Student');
const Group = require('../models/Group');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// ============================================================
// 1. Stats — GET /api/exams/stats
// ============================================================

router.get('/stats', requirePermission('exams.view'), async (req, res, next) => {
  try {
    const branchObjId = new mongoose.Types.ObjectId(req.branchId);
    const [totalExams, gradeAgg] = await Promise.all([
      Exam.countDocuments({ branchId: req.branchId }),
      Grade.aggregate([
        { $match: { branchId: branchObjId } },
        {
          $lookup: {
            from: 'exams',
            localField: 'examId',
            foreignField: '_id',
            as: 'exam'
          }
        },
        { $unwind: { path: '$exam', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: null,
            totalGrades: { $sum: 1 },
            passedCount: { $sum: { $cond: ['$passed', 1, 0] } },
            avgPercent: {
              $avg: {
                $cond: [
                  { $gt: ['$exam.maxMark', 0] },
                  { $multiply: [{ $divide: ['$mark', '$exam.maxMark'] }, 100] },
                  0
                ]
              }
            }
          }
        }
      ])
    ]);

    const g = gradeAgg[0] || { totalGrades: 0, passedCount: 0, avgPercent: 0 };
    const failedCount = g.totalGrades - g.passedCount;
    const passRate =
      g.totalGrades > 0 ? Number(((g.passedCount / g.totalGrades) * 100).toFixed(1)) : 0;

    return sendSuccess(res, {
      data: {
        totalExams,
        totalGrades: g.totalGrades,
        passedCount: g.passedCount,
        failedCount,
        passRate,
        avgPercent: Number((g.avgPercent || 0).toFixed(1))
      },
      message: 'تم جلب إحصائيات الامتحانات والدرجات',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. Student Progress Chart — GET /api/exams/student-chart
// ============================================================

router.get('/student-chart', requirePermission('exams.view'), async (req, res, next) => {
  try {
    const { studentId, groupId, dateFrom, dateTo } = req.query || {};
    if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
      return sendError(res, 'يرجى اختيار الطالب', 400);
    }

    const student = await Student.findOne({ _id: studentId, branchId: req.branchId })
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('groupIds', 'name')
      .lean();
    if (!student) return sendError(res, 'الطالب غير موجود', 404);

    const filter = { branchId: req.branchId, studentId };
    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
      filter.groupId = groupId;
    }
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) {
        const dFrom = new Date(dateFrom);
        dFrom.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = dFrom;
      }
      if (dateTo) {
        const dTo = new Date(dateTo);
        dTo.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = dTo;
      }
    }

    const grades = await Grade.find(filter)
      .populate({
        path: 'examId',
        select: 'name month maxMark passMark sectionId',
        populate: { path: 'sectionId', select: 'name' }
      })
      .populate('groupId', 'name')
      .sort({ createdAt: 1 })
      .lean();

    const points = grades
      .filter((g) => g.examId)
      .map((g) => {
        const maxMark = Number(g.examId.maxMark) || 1;
        const mark = Number(g.mark) || 0;
        const percent = Number(((mark / maxMark) * 100).toFixed(1));
        return {
          gradeId: String(g._id),
          examId: String(g.examId._id),
          examName: g.examId.name,
          month: g.examId.month,
          sectionName: g.examId.sectionId?.name || '',
          groupName: g.groupId?.name || '',
          mark,
          maxMark,
          passMark: Number(g.examId.passMark) || 0,
          percent,
          passed: Boolean(g.passed),
          notes: g.notes || '',
          date: g.updatedAt || g.createdAt
        };
      });

    const count = points.length;
    const passedCount = points.filter((p) => p.passed).length;
    const failedCount = count - passedCount;
    const avgPercent =
      count > 0
        ? Number((points.reduce((s, p) => s + p.percent, 0) / count).toFixed(1))
        : 0;
    const bestPercent = count > 0 ? Math.max(...points.map((p) => p.percent)) : 0;

    return sendSuccess(res, {
      data: {
        student,
        summary: { count, passedCount, failedCount, avgPercent, bestPercent },
        points
      },
      message: 'تم جلب تقرير تطور درجات الطالب',
      total: count
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. Bulk Create Exams — POST /api/exams/bulk
// ============================================================

router.post('/bulk', requirePermission('exams.manage'), async (req, res, next) => {
  try {
    const { sectionId, month, exams } = req.body || {};
    if (!sectionId || !mongoose.Types.ObjectId.isValid(sectionId)) {
      return sendError(res, 'يرجى اختيار الصف / القسم', 400);
    }
    const numMonth = parseInt(month, 10);
    if (!numMonth || numMonth < 1 || numMonth > 12) {
      return sendError(res, 'الشهر يجب أن يكون بين 1 و 12', 400);
    }
    if (!Array.isArray(exams) || exams.length === 0) {
      return sendError(res, 'يرجى إضافة امتحان واحد على الأقل', 400);
    }

    const section = await Section.findOne({ _id: sectionId, branchId: req.branchId }).lean();
    if (!section) return sendError(res, 'الصف / القسم غير موجود', 404);

    const docs = [];
    for (let i = 0; i < exams.length; i++) {
      const row = exams[i] || {};
      const name = String(row.name || '').trim();
      const maxMark = Number(row.maxMark);
      const passMark = Number(row.passMark);
      if (!name) return sendError(res, `اسم الامتحان في السطر ${i + 1} مطلوب`, 400);
      if (!Number.isFinite(maxMark) || maxMark < 1) {
        return sendError(res, `الدرجة العظمى في السطر ${i + 1} غير صالحة`, 400);
      }
      if (!Number.isFinite(passMark) || passMark < 0 || passMark > maxMark) {
        return sendError(res, `درجة النجاح في السطر ${i + 1} يجب أن تكون بين 0 و ${maxMark}`, 400);
      }
      docs.push({
        name,
        sectionId,
        month: numMonth,
        maxMark,
        passMark,
        branchId: req.branchId,
        createdBy: req.userId
      });
    }

    const created = await Exam.insertMany(docs);
    return sendSuccess(res, {
      data: created,
      message: `تم إضافة ${created.length} امتحانات بنجاح`,
      total: created.length,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. Exams CRUD — /api/exams
// ============================================================

router.get('/', requirePermission('exams.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.sectionId && mongoose.Types.ObjectId.isValid(req.query.sectionId)) {
      filter.sectionId = req.query.sectionId;
    }
    if (req.query.month) {
      const m = parseInt(req.query.month, 10);
      if (m >= 1 && m <= 12) filter.month = m;
    }
    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }

    const query = Exam.find(filter)
      .populate({
        path: 'sectionId',
        select: 'name stageId',
        populate: { path: 'stageId', select: 'name' }
      })
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [exams, total] = await Promise.all([query.lean(), Exam.countDocuments(filter)]);
    const examIds = exams.map((e) => e._id);

    const gradeAgg = await Grade.aggregate([
      { $match: { branchId: new mongoose.Types.ObjectId(req.branchId), examId: { $in: examIds } } },
      {
        $group: {
          _id: '$examId',
          gradedCount: { $sum: 1 },
          passedCount: { $sum: { $cond: ['$passed', 1, 0] } },
          avgMark: { $avg: '$mark' }
        }
      }
    ]);
    const aggMap = new Map(gradeAgg.map((r) => [String(r._id), r]));

    const enriched = exams.map((ex) => {
      const stats = aggMap.get(String(ex._id)) || { gradedCount: 0, passedCount: 0, avgMark: 0 };
      return {
        ...ex,
        gradedCount: stats.gradedCount,
        passedCount: stats.passedCount,
        avgMark: Number((stats.avgMark || 0).toFixed(1))
      };
    });

    return sendSuccess(res, { data: enriched, message: 'تم جلب الامتحانات بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('exams.manage'), async (req, res, next) => {
  try {
    const { name, sectionId, month, maxMark, passMark } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم الامتحان مطلوب', 400);
    if (!sectionId) return sendError(res, 'الصف / القسم مطلوب', 400);

    const section = await Section.findOne({ _id: sectionId, branchId: req.branchId }).lean();
    if (!section) return sendError(res, 'الصف / القسم غير موجود', 404);

    const created = await Exam.create({
      name: String(name).trim(),
      sectionId,
      month: parseInt(month, 10),
      maxMark: Number(maxMark),
      passMark: Number(passMark),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await Exam.findById(created._id)
      .populate({
        path: 'sectionId',
        select: 'name stageId',
        populate: { path: 'stageId', select: 'name' }
      })
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم إضافة الامتحان بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('exams.manage'), async (req, res, next) => {
  try {
    const { name, sectionId, month, maxMark, passMark } = req.body || {};
    const existing = await Exam.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!existing) return sendError(res, 'الامتحان غير موجود', 404);

    if (name !== undefined) existing.name = String(name).trim();
    if (sectionId !== undefined) existing.sectionId = sectionId;
    if (month !== undefined) existing.month = parseInt(month, 10);
    if (maxMark !== undefined) existing.maxMark = Number(maxMark);
    if (passMark !== undefined) existing.passMark = Number(passMark);

    await existing.save();

    // Recompute passed flags if passMark changed
    await Grade.updateMany(
      { examId: existing._id, branchId: req.branchId },
      [
        {
          $set: {
            passed: { $gte: ['$mark', existing.passMark] }
          }
        }
      ]
    );

    const populated = await Exam.findById(existing._id)
      .populate({
        path: 'sectionId',
        select: 'name stageId',
        populate: { path: 'stageId', select: 'name' }
      })
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم تعديل الامتحان بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('exams.manage'), async (req, res, next) => {
  try {
    const deleted = await Exam.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الامتحان غير موجود', 404);
    await Grade.deleteMany({ examId: deleted._id, branchId: req.branchId });
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الامتحان ودرجاته بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 5. Batch Grades — GET /api/exams/:id/grades & POST /:id/grades/bulk
// ============================================================

router.get('/:id/grades', requirePermission('exams.view'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, 'معرف الامتحان غير صالح', 400);
    }

    const exam = await Exam.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate({
        path: 'sectionId',
        select: 'name stageId',
        populate: { path: 'stageId', select: 'name' }
      })
      .lean();
    if (!exam) return sendError(res, 'الامتحان غير موجود', 404);

    const studentFilter = { branchId: req.branchId, accountStatus: 'active' };
    let groupId = null;
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      groupId = req.query.groupId;
      studentFilter.groupIds = groupId;
    } else {
      studentFilter.sectionId = exam.sectionId?._id || exam.sectionId;
    }

    const [students, existingGrades] = await Promise.all([
      Student.find(studentFilter)
        .select('name barcode phone1 groupIds sectionId')
        .sort({ name: 1 })
        .lean(),
      Grade.find({ branchId: req.branchId, examId: exam._id }).lean()
    ]);

    const gradeMap = new Map(existingGrades.map((g) => [String(g.studentId), g]));

    const rows = students.map((st) => {
      const g = gradeMap.get(String(st._id));
      return {
        studentId: String(st._id),
        studentName: st.name,
        barcode: st.barcode,
        phone1: st.phone1,
        gradeId: g ? String(g._id) : null,
        groupId: g?.groupId ? String(g.groupId) : groupId || (st.groupIds?.[0] ? String(st.groupIds[0]) : null),
        mark: g ? g.mark : null,
        passed: g ? g.passed : null,
        notes: g ? g.notes : ''
      };
    });

    return sendSuccess(res, {
      data: { exam, rows },
      message: 'تم جلب كشف درجات الامتحان بنجاح',
      total: rows.length
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/grades/bulk', requirePermission('exams.manage'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, 'معرف الامتحان غير صالح', 400);
    }

    const exam = await Exam.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!exam) return sendError(res, 'الامتحان غير موجود', 404);

    const { groupId = null, grades = [] } = req.body || {};
    if (!Array.isArray(grades)) {
      return sendError(res, 'بيانات الدرجات غير صالحة', 400);
    }

    if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
      const grp = await Group.findOne({ _id: groupId, branchId: req.branchId }).lean();
      if (!grp) return sendError(res, 'المجموعة غير موجودة', 404);
    }

    const ops = [];
    let passedCount = 0;
    let failedCount = 0;

    for (const row of grades) {
      if (!row || !row.studentId || !mongoose.Types.ObjectId.isValid(row.studentId)) continue;
      if (row.mark === null || row.mark === undefined || row.mark === '') continue;

      const numericMark = Number(row.mark);
      if (!Number.isFinite(numericMark) || numericMark < 0 || numericMark > exam.maxMark) {
        return sendError(
          res,
          `الدرجة المدخلة (${row.mark}) يجب أن تكون بين 0 و ${exam.maxMark}`,
          400
        );
      }

      const passed = numericMark >= exam.passMark;
      if (passed) passedCount++;
      else failedCount++;

      const resolvedGroupId =
        row.groupId && mongoose.Types.ObjectId.isValid(row.groupId)
          ? row.groupId
          : groupId && mongoose.Types.ObjectId.isValid(groupId)
          ? groupId
          : null;

      ops.push({
        updateOne: {
          filter: {
            branchId: req.branchId,
            examId: exam._id,
            studentId: row.studentId
          },
          update: {
            $set: {
              groupId: resolvedGroupId,
              mark: numericMark,
              passed,
              notes: String(row.notes || '').trim()
            },
            $setOnInsert: {
              branchId: req.branchId,
              examId: exam._id,
              studentId: row.studentId,
              createdBy: req.userId
            }
          },
          upsert: true
        }
      });
    }

    if (ops.length > 0) {
      await Grade.bulkWrite(ops);
    }

    return sendSuccess(res, {
      data: { savedCount: ops.length, passedCount, failedCount },
      message: `تم حفظ ${ops.length} درجة بنجاح (ناجح: ${passedCount}، راسب: ${failedCount})`,
      total: ops.length
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
