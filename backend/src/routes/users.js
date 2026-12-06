const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Role = require('../models/Role');
const { authenticate, requirePermission, formatUserResponse } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/users
router.get('/', requirePermission('users.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { username: regex }];
    }

    const query = User.find(filter)
      .populate('roleId', 'name permissions')
      .populate('branchId', 'name code')
      .sort(sort);

    if (!fetchAll) {
      query.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([query.exec(), User.countDocuments(filter)]);

    return sendSuccess(res, {
      data: items.map(formatUserResponse),
      message: 'تم جلب المستخدمين بنجاح',
      total
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id
router.get('/:id', requirePermission('users.view'), async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('roleId', 'name permissions')
      .populate('branchId', 'name code');

    if (!user) {
      return sendError(res, 'المستخدم غير موجود', 404);
    }

    return sendSuccess(res, {
      data: formatUserResponse(user),
      message: 'تم جلب بيانات المستخدم',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/users
router.post('/', requirePermission('users.create'), async (req, res, next) => {
  try {
    const { name, username, password, roleId, active = true } = req.body || {};
    if (!name || !username || !password || !roleId) {
      return sendError(res, 'الاسم واسم المستخدم وكلمة المرور والدور حقول مطلوبة', 400);
    }

    const normalizedUsername = String(username).trim().toLowerCase();
    const existing = await User.findOne({ username: normalizedUsername });
    if (existing) {
      return sendError(res, 'اسم المستخدم مسجل بالفعل', 409);
    }

    const roleExists = await Role.findById(roleId);
    if (!roleExists) {
      return sendError(res, 'الدور المختار غير موجود', 400);
    }

    const user = await User.create({
      name: String(name).trim(),
      username: normalizedUsername,
      password: String(password),
      roleId,
      branchId: req.body.branchId || req.branchId,
      active: Boolean(active),
      createdBy: req.userId
    });

    const populated = await User.findById(user._id)
      .populate('roleId', 'name permissions')
      .populate('branchId', 'name code');

    return sendSuccess(res, {
      data: formatUserResponse(populated),
      message: 'تم إضافة المستخدم بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id
router.put('/:id', requirePermission('users.edit'), async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.id, branchId: req.branchId }).select('+password');
    if (!user) {
      return sendError(res, 'المستخدم غير موجود', 404);
    }

    const { name, username, password, roleId, active } = req.body || {};

    if (username && String(username).trim().toLowerCase() !== user.username) {
      const normalized = String(username).trim().toLowerCase();
      const dup = await User.findOne({ username: normalized, _id: { $ne: user._id } });
      if (dup) {
        return sendError(res, 'اسم المستخدم مسجل بالفعل', 409);
      }
      user.username = normalized;
    }

    if (name !== undefined) user.name = String(name).trim();
    if (roleId !== undefined) user.roleId = roleId;
    if (active !== undefined) user.active = Boolean(active);
    if (password && String(password).trim()) {
      user.password = String(password).trim();
    }

    await user.save();

    const populated = await User.findById(user._id)
      .populate('roleId', 'name permissions')
      .populate('branchId', 'name code');

    return sendSuccess(res, {
      data: formatUserResponse(populated),
      message: 'تم تحديث بيانات المستخدم بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/:id
router.delete('/:id', requirePermission('users.delete'), async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.userId)) {
      return sendError(res, 'لا يمكنك حذف حسابك الحالي', 400);
    }

    const deleted = await User.findOneAndDelete({ _id: req.params.id, branchId: req.branchId });
    if (!deleted) {
      return sendError(res, 'المستخدم غير موجود', 404);
    }

    return sendSuccess(res, {
      data: { id: String(deleted._id) },
      message: 'تم حذف المستخدم بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
