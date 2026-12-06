const express = require('express');
const router = express.Router();
require('../models/Branch');
require('../models/Role');
const User = require('../models/User');
const { authenticate, signToken, formatUserResponse } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/apiResponse');

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return sendError(res, 'يرجى إدخال اسم المستخدم وكلمة المرور', 400);
    }

    const user = await User.findOne({ username })
      .select('+password')
      .populate('roleId', 'name permissions isSystem')
      .populate('branchId', 'name code isActive');

    if (!user) {
      return sendError(res, 'اسم المستخدم أو كلمة المرور غير صحيحة', 401);
    }

    if (!user.active) {
      return sendError(res, 'هذا الحساب موقوف حالياً، تواصل مع الإدارة', 403);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 'اسم المستخدم أو كلمة المرور غير صحيحة', 401);
    }

    const token = signToken(user);
    const userData = formatUserResponse(user);

    return sendSuccess(res, {
      data: { token, user: userData },
      message: 'تم تسجيل الدخول بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  return sendSuccess(res, {
    data: req.user,
    message: 'تم جلب بيانات المستخدم بنجاح',
    total: 1
  });
});

module.exports = router;
