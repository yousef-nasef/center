const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Group = require('../models/Group');
const Stage = require('../models/Stage');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Employee = require('../models/Employee');
const ScheduleSlot = require('../models/ScheduleSlot');
const Student = require('../models/Student');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/groups
router.get('/', requirePermission('groups.view', 'teachers.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.stageId && mongoose.Types.ObjectId.isValid(req.query.stageId)) {
      filter.stageId = req.query.stageId;
    }
    if (req.query.sectionId && mongoose.Types.ObjectId.isValid(req.query.sectionId)) {
      filter.sectionId = req.query.sectionId;
    }
    if (req.query.subjectId && mongoose.Types.ObjectId.isValid(req.query.subjectId)) {
      filter.subjectId = req.query.subjectId;
    }
    if (req.query.teacherId && mongoose.Types.ObjectId.isValid(req.query.teacherId)) {
      filter.teacherId = req.query.teacherId;
    }
    if (req.query.payMode && ['monthly', 'session'].includes(req.query.payMode)) {
      filter.payMode = req.query.payMode;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const [matchingTeachers, matchingSubjects] = await Promise.all([
        Employee.find({ branchId: req.branchId, name: regex }).select('_id').lean(),
        Subject.find({ branchId: req.branchId, name: regex }).select('_id').lean()
      ]);
      filter.$or = [
        { name: regex },
        { teacherId: { $in: matchingTeachers.map((t) => t._id) } },
        { subjectId: { $in: matchingSubjects.map((s) => s._id) } }
      ];
    }

    const query = Group.find(filter)
      .populate('stageId', 'name')
      .populate('sectionId', 'name stageId')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name phone payType teacherPercent')
      .sort(sort);

    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Group.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المجموعات بنجاح', total });
  } catch (err) {
    next(err);
  }
});

// GET /api/groups/:id
router.get('/:id', requirePermission('groups.view', 'teachers.view'), async (req, res, next) => {
  try {
    const item = await Group.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name phone')
      .lean();
    if (!item) return sendError(res, 'المجموعة غير موجودة', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات المجموعة', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/groups
router.post('/', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { name, cost, stageId, sectionId, subjectId, teacherId, payMode = 'monthly' } = req.body || {};

    if (!name || !String(name).trim()) return sendError(res, 'اسم المجموعة مطلوب', 400);
    if (cost === undefined || cost === '' || Number(cost) < 0) return sendError(res, 'تكلفة المجموعة غير صالحة', 400);
    if (!stageId || !sectionId || !subjectId || !teacherId) {
      return sendError(res, 'المرحلة والصف والمادة والمدرس حقول مطلوبة', 400);
    }

    const [stage, section, subject, teacher] = await Promise.all([
      Stage.findOne({ _id: stageId, branchId: req.branchId }),
      Section.findOne({ _id: sectionId, branchId: req.branchId }),
      Subject.findOne({ _id: subjectId, branchId: req.branchId }),
      Employee.findOne({ _id: teacherId, branchId: req.branchId })
    ]);

    if (!stage) return sendError(res, 'المرحلة المختارة غير موجودة', 404);
    if (!section) return sendError(res, 'الصف المختار غير موجود', 404);
    if (String(section.stageId) !== String(stage._id)) {
      return sendError(res, 'الصف المختار لا ينتمي للمرحلة المختارة', 400);
    }
    if (!subject) return sendError(res, 'المادة المختارة غير موجودة', 404);
    if (!teacher) return sendError(res, 'المدرس المختار غير موجود', 404);

    const created = await Group.create({
      name: String(name).trim(),
      cost: Number(cost),
      stageId,
      sectionId,
      subjectId,
      teacherId,
      payMode: payMode === 'session' ? 'session' : 'monthly',
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await Group.findById(created._id)
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name phone')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم إضافة المجموعة بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

// PUT /api/groups/:id
router.put('/:id', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { name, cost, stageId, sectionId, subjectId, teacherId, payMode } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم المجموعة مطلوب', 400);
    if (cost === undefined || cost === '' || Number(cost) < 0) return sendError(res, 'تكلفة المجموعة غير صالحة', 400);
    if (!stageId || !sectionId || !subjectId || !teacherId) {
      return sendError(res, 'المرحلة والصف والمادة والمدرس حقول مطلوبة', 400);
    }

    const section = await Section.findOne({ _id: sectionId, branchId: req.branchId });
    if (!section || String(section.stageId) !== String(stageId)) {
      return sendError(res, 'الصف المختار لا ينتمي للمرحلة المختارة', 400);
    }

    const updated = await Group.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          name: String(name).trim(),
          cost: Number(cost),
          stageId,
          sectionId,
          subjectId,
          teacherId,
          payMode: payMode === 'session' ? 'session' : 'monthly'
        }
      },
      { new: true, runValidators: true }
    )
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name phone')
      .lean();

    if (!updated) return sendError(res, 'المجموعة غير موجودة', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل المجموعة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/groups/:id
router.delete('/:id', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const enrolledCount = await Student.countDocuments({
      groupIds: req.params.id,
      branchId: req.branchId
    });
    if (enrolledCount > 0) {
      return sendError(res, 'لا يمكن حذف المجموعة لوجود طلاب مسجلين بها', 400);
    }

    const deleted = await Group.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'المجموعة غير موجودة', 404);

    // Clean up schedule slots linked to this group
    await ScheduleSlot.deleteMany({ groupId: deleted._id, branchId: req.branchId });

    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المجموعة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
