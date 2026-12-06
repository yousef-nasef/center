const express = require('express');
const router = express.Router();
const Role = require('../models/Role');
const User = require('../models/User');
const { PERMISSIONS } = require('../config/permissions');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/roles/permissions
router.get('/permissions', requirePermission('roles.view', 'users.view'), (req, res) => {
  return sendSuccess(res, {
    data: PERMISSIONS,
    message: 'تم جلب قائمة الصلاحيات',
    total: PERMISSIONS.length
  });
});

// GET /api/roles
router.get('/', requirePermission('roles.view', 'users.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    const query = Role.find(filter).sort(sort);
    if (!fetchAll) {
      query.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([query.lean(), Role.countDocuments(filter)]);

    return sendSuccess(res, {
      data: items,
      message: 'تم جلب الأدوار بنجاح',
      total
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/roles/:id
router.get('/:id', requirePermission('roles.view'), async (req, res, next) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!role) {
      return sendError(res, 'الدور غير موجود', 404);
    }
    return sendSuccess(res, { data: role, message: 'تم جلب بيانات الدور', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/roles
router.post('/', requirePermission('roles.create'), async (req, res, next) => {
  try {
    const { name, description = '', permissions = [] } = req.body || {};
    if (!name || !String(name).trim()) {
      return sendError(res, 'اسم الدور مطلوب', 400);
    }

    const existing = await Role.findOne({
      name: String(name).trim(),
      branchId: req.branchId
    });
    if (existing) {
      return sendError(res, 'يوجد دور بنفس الاسم بالفعل', 409);
    }

    const role = await Role.create({
      name: String(name).trim(),
      description: String(description).trim(),
      permissions: Array.isArray(permissions) ? permissions : [],
      branchId: req.branchId,
      createdBy: req.userId
    });

    return sendSuccess(res, {
      data: role,
      message: 'تم إضافة الدور بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/roles/:id
router.put('/:id', requirePermission('roles.edit'), async (req, res, next) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!role) {
      return sendError(res, 'الدور غير موجود', 404);
    }

    const { name, description, permissions } = req.body || {};
    if (name !== undefined && !role.isSystem) {
      role.name = String(name).trim();
    }
    if (description !== undefined) {
      role.description = String(description).trim();
    }
    if (Array.isArray(permissions)) {
      role.permissions = permissions;
    }

    await role.save();
    return sendSuccess(res, { data: role, message: 'تم تحديث الدور بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/roles/:id
router.delete('/:id', requirePermission('roles.delete'), async (req, res, next) => {
  try {
    const role = await Role.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!role) {
      return sendError(res, 'الدور غير موجود', 404);
    }
    if (role.isSystem) {
      return sendError(res, 'لا يمكن حذف دور أساسي للنظام', 400);
    }

    const assignedUsers = await User.countDocuments({ roleId: role._id });
    if (assignedUsers > 0) {
      return sendError(res, 'لا يمكن حذف الدور لوجود مستخدمين مرتبطين به', 400);
    }

    await role.deleteOne();
    return sendSuccess(res, {
      data: { id: String(role._id) },
      message: 'تم حذف الدور بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
