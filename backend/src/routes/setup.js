const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const CompanyData = require('../models/CompanyData');
const Hall = require('../models/Hall');
const HallBooking = require('../models/HallBooking');
const Group = require('../models/Group');
const Employee = require('../models/Employee');
const { authenticate, requirePermission } = require('../middleware/auth');
const { logoUpload } = require('../middleware/upload');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

function toObjectIdOrNull(value) {
  if (!value) return null;
  const str = String(value).trim();
  if (!str || !mongoose.Types.ObjectId.isValid(str)) return null;
  return new mongoose.Types.ObjectId(str);
}

// ============================================================
// Company Data (Singleton per Branch)
// ============================================================

// GET /api/setup/company
router.get('/company', requirePermission('setup.company.view', 'dashboard.view'), async (req, res, next) => {
  try {
    const company = await CompanyData.findOne({ branchId: req.branchId }).lean();
    return sendSuccess(res, {
      data: company || {
        logoUrl: '',
        name: '',
        phone: '',
        whatsapp: '',
        address: '',
        email: '',
        facebook: '',
        receiptPrintStyle: '80mm',
        receiptNotes: '',
        branchId: req.branchId
      },
      message: 'تم جلب بيانات السنتر بنجاح',
      total: company ? 1 : 0
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/setup/company (supports multipart/form-data with optional `logo` file or JSON)
router.put(
  '/company',
  requirePermission('setup.company.edit'),
  (req, res, next) => {
    logoUpload.single('logo')(req, res, (err) => {
      if (err) {
        return sendError(res, err.message || 'فشل رفع الشعار', err.status || 400);
      }
      next();
    });
  },
  async (req, res, next) => {
    try {
      const {
        name,
        phone,
        whatsapp = '',
        address,
        email = '',
        facebook = '',
        receiptPrintStyle = '80mm',
        receiptNotes = '',
        logoUrl
      } = req.body || {};

      if (!name || !String(name).trim() || !phone || !String(phone).trim() || !address || !String(address).trim()) {
        return sendError(res, 'اسم السنتر ورقم الهاتف والعنوان حقول مطلوبة', 400);
      }

      const updateFields = {
        name: String(name).trim(),
        phone: String(phone).trim(),
        whatsapp: String(whatsapp || '').trim(),
        address: String(address).trim(),
        email: String(email || '').trim(),
        facebook: String(facebook || '').trim(),
        receiptPrintStyle: ['80mm', '58mm', 'A4', 'A5'].includes(receiptPrintStyle)
          ? receiptPrintStyle
          : '80mm',
        receiptNotes: String(receiptNotes || '').trim(),
        branchId: req.branchId
      };

      if (req.file) {
        updateFields.logoUrl = `/uploads/logos/${req.file.filename}`;
      } else if (logoUrl !== undefined) {
        updateFields.logoUrl = String(logoUrl || '').trim();
      }

      const company = await CompanyData.findOneAndUpdate(
        { branchId: req.branchId },
        {
          $set: updateFields,
          $setOnInsert: { createdBy: req.userId }
        },
        { new: true, upsert: true, runValidators: true }
      ).lean();

      return sendSuccess(res, {
        data: company,
        message: 'تم حفظ بيانات السنتر بنجاح',
        total: 1
      });
    } catch (err) {
      next(err);
    }
  }
);

// ============================================================
// Halls CRUD
// ============================================================

// GET /api/setup/halls
router.get('/halls', requirePermission('setup.halls.view', 'setup.hall_bookings.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }

    const query = Hall.find(filter).sort(sort);
    if (!fetchAll) {
      query.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([query.lean(), Hall.countDocuments(filter)]);

    return sendSuccess(res, {
      data: items,
      message: 'تم جلب القاعات بنجاح',
      total
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/setup/halls/:id
router.get('/halls/:id', requirePermission('setup.halls.view'), async (req, res, next) => {
  try {
    const hall = await Hall.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!hall) {
      return sendError(res, 'القاعة غير موجودة', 404);
    }
    return sendSuccess(res, { data: hall, message: 'تم جلب بيانات القاعة', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/setup/halls
router.post('/halls', requirePermission('setup.halls.create'), async (req, res, next) => {
  try {
    const { name, hallCost, studentCost } = req.body || {};
    if (!name || !String(name).trim()) {
      return sendError(res, 'اسم القاعة مطلوب', 400);
    }
    if (hallCost === undefined || hallCost === '' || Number(hallCost) < 0) {
      return sendError(res, 'تكلفة القاعة مطلوبة ويجب أن تكون رقماً غير سالب', 400);
    }
    if (studentCost === undefined || studentCost === '' || Number(studentCost) < 0) {
      return sendError(res, 'تكلفة الطالب مطلوبة ويجب أن تكون رقماً غير سالب', 400);
    }

    const hall = await Hall.create({
      name: String(name).trim(),
      hallCost: Number(hallCost),
      studentCost: Number(studentCost),
      branchId: req.branchId,
      createdBy: req.userId
    });

    return sendSuccess(res, {
      data: hall,
      message: 'تم إضافة القاعة بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/setup/halls/:id
router.put('/halls/:id', requirePermission('setup.halls.edit'), async (req, res, next) => {
  try {
    const { name, hallCost, studentCost } = req.body || {};
    if (!name || !String(name).trim()) {
      return sendError(res, 'اسم القاعة مطلوب', 400);
    }
    if (hallCost === undefined || hallCost === '' || Number(hallCost) < 0) {
      return sendError(res, 'تكلفة القاعة غير صالحة', 400);
    }
    if (studentCost === undefined || studentCost === '' || Number(studentCost) < 0) {
      return sendError(res, 'تكلفة الطالب غير صالحة', 400);
    }

    const updated = await Hall.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          name: String(name).trim(),
          hallCost: Number(hallCost),
          studentCost: Number(studentCost)
        }
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return sendError(res, 'القاعة غير موجودة', 404);
    }

    return sendSuccess(res, {
      data: updated,
      message: 'تم تعديل بيانات القاعة بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/setup/halls/:id
router.delete('/halls/:id', requirePermission('setup.halls.delete'), async (req, res, next) => {
  try {
    const hasBookings = await HallBooking.countDocuments({
      hallId: req.params.id,
      branchId: req.branchId
    });
    if (hasBookings > 0) {
      return sendError(res, 'لا يمكن حذف القاعة لوجود حجوزات مرتبطة بها', 400);
    }

    const deleted = await Hall.findOneAndDelete({
      _id: req.params.id,
      branchId: req.branchId
    }).lean();

    if (!deleted) {
      return sendError(res, 'القاعة غير موجودة', 404);
    }

    return sendSuccess(res, {
      data: { id: String(deleted._id) },
      message: 'تم حذف القاعة بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Hall Bookings CRUD + Print-Ready Log
// ============================================================

// Helper lookup endpoint for Hall Booking dropdowns (groups & teachers)
router.get('/hall-bookings/lookups', requirePermission('setup.hall_bookings.view'), async (req, res, next) => {
  try {
    const [halls, teachers, groups] = await Promise.all([
      Hall.find({ branchId: req.branchId }).sort({ name: 1 }).lean(),
      Employee.find({ branchId: req.branchId, isTeacher: true }).sort({ name: 1 }).select('name phone').lean(),
      Group.find({ branchId: req.branchId }).sort({ name: 1 }).select('name teacherId').lean()
    ]);

    return sendSuccess(res, {
      data: { halls, teachers, groups },
      message: 'تم جلب بيانات القوائم بنجاح',
      total: halls.length
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/setup/hall-bookings/print
router.get('/hall-bookings/print', requirePermission('setup.hall_bookings.print', 'setup.hall_bookings.view'), async (req, res, next) => {
  try {
    const filter = { branchId: req.branchId };
    if (req.query.hallId && mongoose.Types.ObjectId.isValid(req.query.hallId)) {
      filter.hallId = req.query.hallId;
    }
    if (req.query.fromDate || req.query.toDate) {
      filter.date = {};
      if (req.query.fromDate) {
        const d = new Date(req.query.fromDate);
        d.setHours(0, 0, 0, 0);
        filter.date.$gte = d;
      }
      if (req.query.toDate) {
        const d = new Date(req.query.toDate);
        d.setHours(23, 59, 59, 999);
        filter.date.$lte = d;
      }
    }

    const [company, bookings] = await Promise.all([
      CompanyData.findOne({ branchId: req.branchId }).lean(),
      HallBooking.find(filter)
        .populate('hallId', 'name hallCost studentCost')
        .populate('teacherId', 'name')
        .populate('groupId', 'name')
        .populate('createdBy', 'name')
        .sort({ date: -1, from: 1 })
        .lean()
    ]);

    const totalCostSum = bookings.reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0);

    return sendSuccess(res, {
      data: {
        company: company || { name: 'السنتر التعليمي', phone: '', address: '', logoUrl: '' },
        branchName: req.user?.branch?.name || 'الفرع الرئيسي',
        printedAt: new Date().toISOString(),
        printedBy: req.user?.name || '',
        totalCostSum,
        bookings
      },
      message: 'تم تجهيز سجل حجوزات القاعات للطباعة',
      total: bookings.length
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/setup/hall-bookings
router.get('/hall-bookings', requirePermission('setup.hall_bookings.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.hallId && mongoose.Types.ObjectId.isValid(req.query.hallId)) {
      filter.hallId = req.query.hallId;
    }

    if (req.query.fromDate || req.query.toDate) {
      filter.date = {};
      if (req.query.fromDate) {
        const d = new Date(req.query.fromDate);
        d.setHours(0, 0, 0, 0);
        filter.date.$gte = d;
      }
      if (req.query.toDate) {
        const d = new Date(req.query.toDate);
        d.setHours(23, 59, 59, 999);
        filter.date.$lte = d;
      }
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const [matchingHalls, matchingTeachers, matchingGroups] = await Promise.all([
        Hall.find({ branchId: req.branchId, name: regex }).select('_id').lean(),
        Employee.find({ branchId: req.branchId, isTeacher: true, name: regex }).select('_id').lean(),
        Group.find({ branchId: req.branchId, name: regex }).select('_id').lean()
      ]);

      filter.$or = [
        { from: regex },
        { to: regex },
        { notes: regex },
        { hallId: { $in: matchingHalls.map((h) => h._id) } },
        { teacherId: { $in: matchingTeachers.map((t) => t._id) } },
        { groupId: { $in: matchingGroups.map((g) => g._id) } }
      ];
    }

    const query = HallBooking.find(filter)
      .populate('hallId', 'name hallCost studentCost')
      .populate('teacherId', 'name')
      .populate('groupId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);

    if (!fetchAll) {
      query.skip(skip).limit(limit);
    }

    const [items, total] = await Promise.all([query.lean(), HallBooking.countDocuments(filter)]);

    return sendSuccess(res, {
      data: items,
      message: 'تم جلب سجل حجوزات القاعات بنجاح',
      total
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/setup/hall-bookings
router.post('/hall-bookings', requirePermission('setup.hall_bookings.create'), async (req, res, next) => {
  try {
    const { date, from, to, groupId, teacherId, hallId, totalCost, notes = '' } = req.body || {};

    if (!hallId || !mongoose.Types.ObjectId.isValid(hallId)) {
      return sendError(res, 'يرجى اختيار القاعة', 400);
    }
    if (!date) {
      return sendError(res, 'تاريخ الحجز مطلوب', 400);
    }
    if (!from || !to) {
      return sendError(res, 'وقت البداية والنهاية مطلوبان', 400);
    }
    if (totalCost === undefined || totalCost === '' || Number(totalCost) < 0) {
      return sendError(res, 'التكلفة الإجمالية مطلوبة ويجب أن تكون رقماً غير سالب', 400);
    }

    const hallExists = await Hall.findOne({ _id: hallId, branchId: req.branchId });
    if (!hallExists) {
      return sendError(res, 'القاعة المختارة غير موجودة', 404);
    }

    const booking = await HallBooking.create({
      date: new Date(date),
      from: String(from).trim(),
      to: String(to).trim(),
      groupId: toObjectIdOrNull(groupId),
      teacherId: toObjectIdOrNull(teacherId),
      hallId,
      totalCost: Number(totalCost),
      notes: String(notes || '').trim(),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await HallBooking.findById(booking._id)
      .populate('hallId', 'name hallCost studentCost')
      .populate('teacherId', 'name')
      .populate('groupId', 'name')
      .populate('createdBy', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: 'تم تسجيل حجز القاعة بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/setup/hall-bookings/:id
router.put('/hall-bookings/:id', requirePermission('setup.hall_bookings.edit'), async (req, res, next) => {
  try {
    const { date, from, to, groupId, teacherId, hallId, totalCost, notes = '' } = req.body || {};

    if (!hallId || !mongoose.Types.ObjectId.isValid(hallId)) {
      return sendError(res, 'يرجى اختيار القاعة', 400);
    }
    if (!date || !from || !to) {
      return sendError(res, 'التاريخ ووقت البداية والنهاية حقول مطلوبة', 400);
    }
    if (totalCost === undefined || totalCost === '' || Number(totalCost) < 0) {
      return sendError(res, 'التكلفة الإجمالية غير صالحة', 400);
    }

    const updated = await HallBooking.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          date: new Date(date),
          from: String(from).trim(),
          to: String(to).trim(),
          groupId: toObjectIdOrNull(groupId),
          teacherId: toObjectIdOrNull(teacherId),
          hallId,
          totalCost: Number(totalCost),
          notes: String(notes || '').trim()
        }
      },
      { new: true, runValidators: true }
    )
      .populate('hallId', 'name hallCost studentCost')
      .populate('teacherId', 'name')
      .populate('groupId', 'name')
      .populate('createdBy', 'name')
      .lean();

    if (!updated) {
      return sendError(res, 'الحجز غير موجود', 404);
    }

    return sendSuccess(res, {
      data: updated,
      message: 'تم تعديل حجز القاعة بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/setup/hall-bookings/:id
router.delete('/hall-bookings/:id', requirePermission('setup.hall_bookings.delete'), async (req, res, next) => {
  try {
    const deleted = await HallBooking.findOneAndDelete({
      _id: req.params.id,
      branchId: req.branchId
    }).lean();

    if (!deleted) {
      return sendError(res, 'الحجز غير موجود', 404);
    }

    return sendSuccess(res, {
      data: { id: String(deleted._id) },
      message: 'تم حذف حجز القاعة بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
