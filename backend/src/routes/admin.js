const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError } = require('../utils/apiResponse');

router.use(authenticate);

const BACKUP_MODELS = [
  'CompanyData',
  'Hall',
  'HallBooking',
  'Stage',
  'Section',
  'Subject',
  'Book',
  'BookDelivery',
  'Job',
  'Employee',
  'Group',
  'ScheduleSlot',
  'Student',
  'Attendance',
  'Cash',
  'CashMovement',
  'CashTransfer',
  'FeePayment',
  'Installment',
  'Return',
  'ExpenseType',
  'Expense',
  'IncomeType',
  'Income',
  'Supplier',
  'Asset',
  'AssetInstallment',
  'EmployeeAttendance',
  'SalaryPayment',
  'Exam',
  'Grade',
  'Role',
  'WaSession',
  'MessageLog'
];

// GET /api/admin/backup/export
router.get('/backup/export', requirePermission('admin.backup'), async (req, res, next) => {
  try {
    const branchId = req.branchId;
    const collections = {};
    const counts = {};
    let totalRecords = 0;

    for (const modelName of BACKUP_MODELS) {
      if (!mongoose.models[modelName]) continue;
      const docs = await mongoose.models[modelName].find({ branchId }).lean();
      collections[modelName] = docs;
      counts[modelName] = docs.length;
      totalRecords += docs.length;
    }

    const snapshot = {
      app: 'CenterLogeen',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      branchId: String(branchId),
      exportedBy: req.user?.username || 'admin',
      totalRecords,
      counts,
      collections
    };

    return sendSuccess(res, {
      data: snapshot,
      message: `تم تصدير النسخة الاحتياطية بنجاح (${totalRecords} سجل)`,
      total: totalRecords
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/backup/restore
router.post('/backup/restore', requirePermission('admin.backup'), async (req, res, next) => {
  try {
    const payload = req.body || {};
    const collections = payload.collections;
    if (!collections || typeof collections !== 'object' || Array.isArray(collections)) {
      return sendError(res, 'ملف النسخة الاحتياطية غير صالح (يجب أن يحتوي على collections)', 400);
    }

    const branchId = req.branchId;
    const restoredSummary = {};
    let totalRestored = 0;

    for (const modelName of BACKUP_MODELS) {
      const docs = collections[modelName];
      if (!Array.isArray(docs) || docs.length === 0) continue;
      const Model = mongoose.models[modelName];
      if (!Model) continue;

      const ops = [];
      for (const rawDoc of docs) {
        if (!rawDoc || typeof rawDoc !== 'object') continue;
        const doc = { ...rawDoc, branchId };
        delete doc.__v;
        const filterId =
          doc._id && mongoose.Types.ObjectId.isValid(doc._id)
            ? new mongoose.Types.ObjectId(doc._id)
            : new mongoose.Types.ObjectId();
        doc._id = filterId;

        ops.push({
          replaceOne: {
            filter: { _id: filterId, branchId },
            replacement: doc,
            upsert: true
          }
        });
      }

      if (ops.length > 0) {
        await Model.bulkWrite(ops, { ordered: false });
        restoredSummary[modelName] = ops.length;
        totalRestored += ops.length;
      }
    }

    return sendSuccess(res, {
      data: {
        restoredCollections: restoredSummary,
        totalRestored
      },
      message: `تم استعادة النسخة الاحتياطية بنجاح (${totalRestored} سجل)`,
      total: totalRestored
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
