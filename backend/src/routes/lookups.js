const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Stage = require('../models/Stage');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Hall = require('../models/Hall');
const Job = require('../models/Job');
const Employee = require('../models/Employee');
const Group = require('../models/Group');
const Student = require('../models/Student');
const { computeSafeBalances } = require('../services/cashLedger.service');

const { authenticate } = require('../middleware/auth');
const { sendSuccess } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/lookups/sections?stageId=
router.get('/sections', async (req, res, next) => {
  try {
    const filter = { branchId: req.branchId };
    if (req.query.stageId && mongoose.Types.ObjectId.isValid(req.query.stageId)) {
      filter.stageId = req.query.stageId;
    }
    const items = await Section.find(filter).sort({ name: 1 }).select('name stageId').lean();
    return sendSuccess(res, { data: items, message: 'تم جلب الصفوف/الأقسام', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/stages
router.get('/stages', async (req, res, next) => {
  try {
    const items = await Stage.find({ branchId: req.branchId }).sort({ name: 1 }).select('name').lean();
    return sendSuccess(res, { data: items, message: 'تم جلب المراحل', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/subjects
router.get('/subjects', async (req, res, next) => {
  try {
    const items = await Subject.find({ branchId: req.branchId }).sort({ name: 1 }).select('name').lean();
    return sendSuccess(res, { data: items, message: 'تم جلب المواد', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/halls
router.get('/halls', async (req, res, next) => {
  try {
    const items = await Hall.find({ branchId: req.branchId }).sort({ name: 1 }).select('name hallCost studentCost').lean();
    return sendSuccess(res, { data: items, message: 'تم جلب القاعات', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/jobs
router.get('/jobs', async (req, res, next) => {
  try {
    const items = await Job.find({ branchId: req.branchId }).sort({ name: 1 }).select('name').lean();
    return sendSuccess(res, { data: items, message: 'تم جلب الوظائف', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/teachers
router.get('/teachers', async (req, res, next) => {
  try {
    const items = await Employee.find({ branchId: req.branchId, isTeacher: true })
      .sort({ name: 1 })
      .select('name phone payType salary teacherPercent centerPercent')
      .lean();
    return sendSuccess(res, { data: items, message: 'تم جلب المدرسين', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/groups
router.get('/groups', async (req, res, next) => {
  try {
    const filter = { branchId: req.branchId };
    if (req.query.teacherId && mongoose.Types.ObjectId.isValid(req.query.teacherId)) {
      filter.teacherId = req.query.teacherId;
    }
    const items = await Group.find(filter)
      .populate('stageId', 'name')
      .populate('sectionId', 'name')
      .populate('subjectId', 'name')
      .populate('teacherId', 'name')
      .sort({ name: 1 })
      .lean();
    return sendSuccess(res, { data: items, message: 'تم جلب المجموعات', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/safes
router.get('/safes', async (req, res, next) => {
  try {
    const items = await computeSafeBalances(req.branchId);
    return sendSuccess(res, { data: items, message: 'تم جلب الخزائن', total: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/lookups/students
router.get('/students', async (req, res, next) => {
  try {
    const items = await Student.find({ branchId: req.branchId, accountStatus: 'active' })
      .sort({ name: 1 })
      .select('name barcode phone1 payType paidPart groupIds')
      .lean();
    return sendSuccess(res, { data: items, message: 'تم جلب الطلاب', total: items.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
