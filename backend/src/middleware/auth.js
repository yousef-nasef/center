const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/apiResponse');

const JWT_SECRET = process.env.JWT_SECRET || 'centerlogeen_dev_jwt_secret_change_in_prod';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      username: user.username,
      branchId: String(user.branchId?._id || user.branchId)
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function formatUserResponse(userDoc) {
  const role = userDoc.roleId && typeof userDoc.roleId === 'object' ? userDoc.roleId : null;
  const branch = userDoc.branchId && typeof userDoc.branchId === 'object' ? userDoc.branchId : null;

  return {
    id: String(userDoc._id),
    _id: String(userDoc._id),
    name: userDoc.name,
    username: userDoc.username,
    active: userDoc.active,
    roleId: role ? String(role._id) : userDoc.roleId ? String(userDoc.roleId) : null,
    role: role
      ? {
          id: String(role._id),
          name: role.name,
          permissions: role.permissions || []
        }
      : null,
    permissions: role?.permissions || [],
    branchId: branch ? String(branch._id) : userDoc.branchId ? String(userDoc.branchId) : null,
    branch: branch
      ? {
          id: String(branch._id),
          name: branch.name,
          code: branch.code || ''
        }
      : null,
    createdAt: userDoc.createdAt,
    updatedAt: userDoc.updatedAt
  };
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return sendError(res, 'يرجى تسجيل الدخول أولاً', 401);
    }

    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return sendError(res, 'جلسة الدخول غير صالحة أو منتهية الصلاحية', 401);
    }

    const user = await User.findById(payload.sub)
      .populate('roleId', 'name permissions isSystem')
      .populate('branchId', 'name code isActive');

    if (!user) {
      return sendError(res, 'المستخدم غير موجود', 401);
    }

    if (!user.active) {
      return sendError(res, 'هذا الحساب موقوف حالياً، تواصل مع الإدارة', 403);
    }

    req.user = formatUserResponse(user);
    req.branchId = user.branchId?._id || user.branchId;
    req.userId = user._id;
    next();
  } catch (err) {
    next(err);
  }
}

function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'غير مصرح بالوصول', 401);
    }

    if (req.user.role?.name === 'SuperAdmin') {
      return next();
    }

    const userPerms = req.user.permissions || [];
    if (userPerms.includes('*')) {
      return next();
    }

    const hasAccess = requiredPermissions.some((perm) => userPerms.includes(perm));
    if (!hasAccess) {
      return sendError(res, 'ليس لديك صلاحية لتنفيذ هذا الإجراء', 403);
    }

    next();
  };
}

module.exports = {
  JWT_SECRET,
  signToken,
  formatUserResponse,
  authenticate,
  requirePermission
};
