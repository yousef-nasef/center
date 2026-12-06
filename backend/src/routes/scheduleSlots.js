const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const ScheduleSlot = require('../models/ScheduleSlot');
const Group = require('../models/Group');
const Hall = require('../models/Hall');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/schedule-slots
router.get('/', requirePermission('groups.view', 'teachers.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.day && ScheduleSlot.DAYS_OF_WEEK.includes(req.query.day)) {
      filter.day = req.query.day;
    }
    if (req.query.hallId && mongoose.Types.ObjectId.isValid(req.query.hallId)) {
      filter.hallId = req.query.hallId;
    }
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      filter.groupId = req.query.groupId;
    }
    if (req.query.teacherId && mongoose.Types.ObjectId.isValid(req.query.teacherId)) {
      const teacherGroups = await Group.find({ branchId: req.branchId, teacherId: req.query.teacherId })
        .select('_id')
        .lean();
      filter.groupId = { $in: teacherGroups.map((g) => g._id) };
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const [matchingGroups, matchingHalls] = await Promise.all([
        Group.find({ branchId: req.branchId, name: regex }).select('_id').lean(),
        Hall.find({ branchId: req.branchId, name: regex }).select('_id').lean()
      ]);
      filter.$or = [
        { time: regex },
        { day: regex },
        { groupId: { $in: matchingGroups.map((g) => g._id) } },
        { hallId: { $in: matchingHalls.map((h) => h._id) } }
      ];
    }

    const query = ScheduleSlot.find(filter)
      .populate({
        path: 'groupId',
        select: 'name cost payMode stageId sectionId subjectId teacherId',
        populate: [
          { path: 'stageId', select: 'name' },
          { path: 'sectionId', select: 'name' },
          { path: 'subjectId', select: 'name' },
          { path: 'teacherId', select: 'name phone' }
        ]
      })
      .populate('hallId', 'name')
      .sort({ day: 1, time: 1 });

    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), ScheduleSlot.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب جدول المواعيد بنجاح', total });
  } catch (err) {
    next(err);
  }
});

// POST /api/schedule-slots
router.post('/', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { groupId, day, time, hallId = null } = req.body || {};

    if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
      return sendError(res, 'يرجى اختيار المجموعة', 400);
    }
    if (!day || !ScheduleSlot.DAYS_OF_WEEK.includes(day)) {
      return sendError(res, 'يرجى اختيار يوم صحيح من أيام الأسبوع', 400);
    }
    if (!time || !String(time).trim()) {
      return sendError(res, 'وقت الحصة مطلوب', 400);
    }

    const groupExists = await Group.findOne({ _id: groupId, branchId: req.branchId });
    if (!groupExists) return sendError(res, 'المجموعة المختارة غير موجودة', 404);

    const safeHallId = hallId && mongoose.Types.ObjectId.isValid(hallId) ? hallId : null;

    const created = await ScheduleSlot.create({
      groupId,
      day,
      time: String(time).trim(),
      hallId: safeHallId,
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await ScheduleSlot.findById(created._id)
      .populate({
        path: 'groupId',
        select: 'name cost payMode stageId sectionId subjectId teacherId',
        populate: [
          { path: 'stageId', select: 'name' },
          { path: 'sectionId', select: 'name' },
          { path: 'subjectId', select: 'name' },
          { path: 'teacherId', select: 'name phone' }
        ]
      })
      .populate('hallId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم إضافة الموعد للجدول بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

// PUT /api/schedule-slots/:id
router.put('/:id', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const { groupId, day, time, hallId = null } = req.body || {};
    if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
      return sendError(res, 'يرجى اختيار المجموعة', 400);
    }
    if (!day || !ScheduleSlot.DAYS_OF_WEEK.includes(day)) {
      return sendError(res, 'يرجى اختيار يوم صحيح من أيام الأسبوع', 400);
    }
    if (!time || !String(time).trim()) {
      return sendError(res, 'وقت الحصة مطلوب', 400);
    }

    const safeHallId = hallId && mongoose.Types.ObjectId.isValid(hallId) ? hallId : null;

    const updated = await ScheduleSlot.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          groupId,
          day,
          time: String(time).trim(),
          hallId: safeHallId
        }
      },
      { new: true, runValidators: true }
    )
      .populate({
        path: 'groupId',
        select: 'name cost payMode stageId sectionId subjectId teacherId',
        populate: [
          { path: 'stageId', select: 'name' },
          { path: 'sectionId', select: 'name' },
          { path: 'subjectId', select: 'name' },
          { path: 'teacherId', select: 'name phone' }
        ]
      })
      .populate('hallId', 'name')
      .lean();

    if (!updated) return sendError(res, 'الموعد غير موجود', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل الموعد بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/schedule-slots/:id
router.delete('/:id', requirePermission('groups.manage', 'teachers.manage'), async (req, res, next) => {
  try {
    const deleted = await ScheduleSlot.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الموعد غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الموعد من الجدول بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
