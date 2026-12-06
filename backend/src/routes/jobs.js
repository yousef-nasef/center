const express = require('express');
const router = express.Router();
const Job = require('../models/Job');
const Employee = require('../models/Employee');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/jobs
router.get('/', requirePermission('teachers.view', 'staff.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.name = new RegExp(escapeRegex(search), 'i');

    const query = Job.find(filter).sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Job.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب الوظائف بنجاح', total });
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs
router.post('/', requirePermission('teachers.manage', 'staff.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم الوظيفة مطلوب', 400);

    const created = await Job.create({
      name,
      branchId: req.branchId,
      createdBy: req.userId
    });
    return sendSuccess(res, { data: created, message: 'تم إضافة الوظيفة بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

// PUT /api/jobs/:id
router.put('/:id', requirePermission('teachers.manage', 'staff.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم الوظيفة مطلوب', 400);

    const updated = await Job.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) return sendError(res, 'الوظيفة غير موجودة', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل الوظيفة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/jobs/:id
router.delete('/:id', requirePermission('teachers.manage', 'staff.manage'), async (req, res, next) => {
  try {
    const usedCount = await Employee.countDocuments({ jobId: req.params.id, branchId: req.branchId });
    if (usedCount > 0) {
      return sendError(res, 'لا يمكن حذف الوظيفة لوجود موظفين/مدرسين مرتبطين بها', 400);
    }

    const deleted = await Job.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الوظيفة غير موجودة', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الوظيفة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
