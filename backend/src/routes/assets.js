const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Supplier = require('../models/Supplier');
const Asset = require('../models/Asset');
const AssetInstallment = require('../models/AssetInstallment');
const Cash = require('../models/Cash');
const CashMovement = require('../models/CashMovement');

const { runInTransaction, recordCashMovement, getSafeBalance } = require('../services/cashLedger.service');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

function addMonths(baseDate, monthsToAdd) {
  const d = new Date(baseDate);
  const originalDay = d.getDate();
  d.setMonth(d.getMonth() + monthsToAdd);
  if (d.getDate() < originalDay) {
    d.setDate(0);
  }
  return d;
}

// ============================================================
// 1. Suppliers CRUD — /api/assets/suppliers
// ============================================================

router.get('/suppliers', requirePermission('assets.view', 'finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (req.query.type && req.query.type !== 'all') {
      filter.type = req.query.type;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { address: rx }, { notes: rx }];
    }

    const query = Supplier.find(filter).sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [suppliers, total] = await Promise.all([query.lean(), Supplier.countDocuments(filter)]);
    const supplierIds = suppliers.map((s) => s._id);

    const [assetAgg, debtAgg] = await Promise.all([
      Asset.aggregate([
        { $match: { branchId: new mongoose.Types.ObjectId(req.branchId), supplierId: { $in: supplierIds } } },
        {
          $group: {
            _id: '$supplierId',
            assetCount: { $sum: 1 },
            totalPurchases: { $sum: '$totalCost' }
          }
        }
      ]),
      AssetInstallment.aggregate([
        {
          $match: {
            branchId: new mongoose.Types.ObjectId(req.branchId),
            supplierId: { $in: supplierIds },
            status: 'due'
          }
        },
        {
          $group: {
            _id: '$supplierId',
            remainingDebt: { $sum: '$amount' }
          }
        }
      ])
    ]);

    const assetMap = new Map(assetAgg.map((r) => [String(r._id), r]));
    const debtMap = new Map(debtAgg.map((r) => [String(r._id), r.remainingDebt]));

    const enriched = suppliers.map((s) => {
      const stats = assetMap.get(String(s._id)) || { assetCount: 0, totalPurchases: 0 };
      const remainingDebt = Number((debtMap.get(String(s._id)) || 0).toFixed(2));
      return {
        ...s,
        assetCount: stats.assetCount,
        totalPurchases: Number((stats.totalPurchases || 0).toFixed(2)),
        remainingDebt
      };
    });

    return sendSuccess(res, { data: enriched, message: 'تم جلب الموردين بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/suppliers', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const { name, phone, address = '', type = 'other', notes = '' } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم المورد مطلوب', 400);
    if (!phone || !String(phone).trim()) return sendError(res, 'رقم هاتف المورد مطلوب', 400);

    const created = await Supplier.create({
      name: String(name).trim(),
      phone: String(phone).trim(),
      address: String(address || '').trim(),
      type,
      notes: String(notes || '').trim(),
      branchId: req.branchId,
      createdBy: req.userId
    });

    return sendSuccess(res, {
      data: { ...created.toObject(), assetCount: 0, totalPurchases: 0, remainingDebt: 0 },
      message: 'تم إضافة المورد بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

router.put('/suppliers/:id', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const { name, phone, address, type, notes } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم المورد مطلوب', 400);
    if (!phone || !String(phone).trim()) return sendError(res, 'رقم هاتف المورد مطلوب', 400);

    const updated = await Supplier.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          name: String(name).trim(),
          phone: String(phone).trim(),
          address: String(address || '').trim(),
          type: type || 'other',
          notes: String(notes || '').trim()
        }
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) return sendError(res, 'المورد غير موجود', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل بيانات المورد بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/suppliers/:id', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const linkedCount = await Asset.countDocuments({ supplierId: req.params.id, branchId: req.branchId });
    if (linkedCount > 0) {
      return sendError(res, 'لا يمكن حذف المورد لوجود أصول مرتبطة به', 400);
    }
    const deleted = await Supplier.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'المورد غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المورد بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. Assets Stats — GET /api/assets/stats
// ============================================================

router.get('/stats', requirePermission('assets.view', 'finance.view'), async (req, res, next) => {
  try {
    const branchObjId = new mongoose.Types.ObjectId(req.branchId);
    const [assetsAgg, instAgg, suppliersCount] = await Promise.all([
      Asset.aggregate([
        { $match: { branchId: branchObjId } },
        {
          $group: {
            _id: null,
            totalAssets: { $sum: 1 },
            totalCost: { $sum: '$totalCost' },
            cashTotal: {
              $sum: { $cond: [{ $eq: ['$paymentType', 'cash'] }, '$totalCost', '$downPayment'] }
            },
            installmentAssetsCount: {
              $sum: { $cond: [{ $eq: ['$paymentType', 'installments'] }, 1, 0] }
            }
          }
        }
      ]),
      AssetInstallment.aggregate([
        { $match: { branchId: branchObjId } },
        {
          $group: {
            _id: '$status',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        }
      ]),
      Supplier.countDocuments({ branchId: req.branchId })
    ]);

    const a = assetsAgg[0] || { totalAssets: 0, totalCost: 0, cashTotal: 0, installmentAssetsCount: 0 };
    let dueAmount = 0;
    let dueCount = 0;
    let paidInstallmentsAmount = 0;
    let paidInstallmentsCount = 0;
    for (const row of instAgg) {
      if (row._id === 'due') {
        dueAmount = row.totalAmount;
        dueCount = row.count;
      } else if (row._id === 'paid') {
        paidInstallmentsAmount = row.totalAmount;
        paidInstallmentsCount = row.count;
      }
    }

    const totalPaid = Number((a.cashTotal + paidInstallmentsAmount).toFixed(2));

    return sendSuccess(res, {
      data: {
        totalAssets: a.totalAssets,
        totalCost: Number((a.totalCost || 0).toFixed(2)),
        totalPaid,
        dueAmount: Number(dueAmount.toFixed(2)),
        dueCount,
        paidInstallmentsAmount: Number(paidInstallmentsAmount.toFixed(2)),
        paidInstallmentsCount,
        installmentAssetsCount: a.installmentAssetsCount,
        suppliersCount
      },
      message: 'تم جلب إحصائيات الأصول والموردين',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. Asset Installments — GET /api/assets/installments & POST /:id/pay
// ============================================================

router.get('/installments', requirePermission('assets.view', 'finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    const statusParam = String(req.query.status || 'all').toLowerCase();
    if (statusParam === 'due' || statusParam === 'paid') {
      filter.status = statusParam;
    }
    if (req.query.assetId && mongoose.Types.ObjectId.isValid(req.query.assetId)) {
      filter.assetId = req.query.assetId;
    }
    if (req.query.supplierId && mongoose.Types.ObjectId.isValid(req.query.supplierId)) {
      filter.supplierId = req.query.supplierId;
    }

    let items = await AssetInstallment.find(filter)
      .populate('assetId', 'name category totalCost')
      .populate('supplierId', 'name phone')
      .populate('cashId', 'name')
      .sort({ status: 1, dueDate: 1, installmentNumber: 1 })
      .lean();

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (it) =>
          String(it.assetId?.name || '').toLowerCase().includes(q) ||
          String(it.supplierId?.name || '').toLowerCase().includes(q) ||
          String(it.notes || '').toLowerCase().includes(q)
      );
    }

    const total = items.length;
    if (!fetchAll) {
      items = items.slice(skip, skip + limit);
    }

    return sendSuccess(res, { data: items, message: 'تم جلب أقساط الأصول بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/installments/:id/pay', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const { cashId, paidDate, notes = '' } = req.body || {};
    if (!cashId) return sendError(res, 'يرجى اختيار الخزينة للدفع', 400);

    const safe = await Cash.findOne({ _id: cashId, branchId: req.branchId }).lean();
    if (!safe) return sendError(res, 'الخزينة المختارة غير موجودة', 404);

    const updated = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const inst = await AssetInstallment.findOne(
        { _id: req.params.id, branchId: req.branchId },
        null,
        opts
      ).populate('assetId', 'name');

      if (!inst) {
        const err = new Error('القسط غير موجود');
        err.status = 404;
        throw err;
      }
      if (inst.status === 'paid') {
        const err = new Error('هذا القسط تم سداده بالفعل');
        err.status = 400;
        throw err;
      }

      const safeBalance = await getSafeBalance(cashId, req.branchId, session);
      if (Number(inst.amount) > safeBalance.currentBalance) {
        const err = new Error(
          `رصيد الخزينة "${safeBalance.name}" غير كافٍ لسداد القسط (المتاح: ${safeBalance.currentBalance} ج.م)`
        );
        err.status = 400;
        throw err;
      }

      const payDt = paidDate ? new Date(paidDate) : new Date();
      inst.status = 'paid';
      inst.paidDate = payDt;
      inst.cashId = cashId;
      if (notes) inst.notes = String(notes).trim();
      await inst.save(opts);

      await recordCashMovement(
        {
          cashId,
          direction: 'out',
          amount: inst.amount,
          date: payDt,
          sourceType: 'AssetInstallment',
          sourceId: inst._id,
          note: `سداد قسط #${inst.installmentNumber} للأصل: ${inst.assetId?.name || ''}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );

      return inst;
    });

    const populated = await AssetInstallment.findById(updated._id)
      .populate('assetId', 'name category')
      .populate('supplierId', 'name phone')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, { data: populated, message: 'تم سداد القسط وتسجيل حركة الخزينة بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. Assets CRUD — /api/assets
// ============================================================

router.get('/', requirePermission('assets.view', 'finance.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.paymentType && ['cash', 'installments'].includes(req.query.paymentType)) {
      filter.paymentType = req.query.paymentType;
    }
    if (req.query.supplierId && mongoose.Types.ObjectId.isValid(req.query.supplierId)) {
      filter.supplierId = req.query.supplierId;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { category: rx }, { notes: rx }];
    }

    const query = Asset.find(filter)
      .populate('supplierId', 'name phone type')
      .populate('cashId', 'name')
      .sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [assets, total] = await Promise.all([query.lean(), Asset.countDocuments(filter)]);
    const assetIds = assets.map((a) => a._id);

    const instAgg = await AssetInstallment.aggregate([
      { $match: { branchId: new mongoose.Types.ObjectId(req.branchId), assetId: { $in: assetIds } } },
      {
        $group: {
          _id: { assetId: '$assetId', status: '$status' },
          amount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    const instMap = new Map();
    for (const row of instAgg) {
      const key = String(row._id.assetId);
      const entry = instMap.get(key) || { paidInst: 0, dueInst: 0, dueCount: 0, paidCount: 0 };
      if (row._id.status === 'paid') {
        entry.paidInst = row.amount;
        entry.paidCount = row.count;
      } else {
        entry.dueInst = row.amount;
        entry.dueCount = row.count;
      }
      instMap.set(key, entry);
    }

    const enriched = assets.map((a) => {
      const info = instMap.get(String(a._id)) || { paidInst: 0, dueInst: 0, dueCount: 0, paidCount: 0 };
      const paidAmount =
        a.paymentType === 'cash'
          ? Number(a.totalCost || 0)
          : Number(((Number(a.downPayment) || 0) + info.paidInst).toFixed(2));
      const remainingAmount =
        a.paymentType === 'cash' ? 0 : Number(info.dueInst.toFixed(2));
      return {
        ...a,
        paidAmount,
        remainingAmount,
        dueCount: info.dueCount,
        paidCount: info.paidCount
      };
    });

    return sendSuccess(res, { data: enriched, message: 'تم جلب الأصول بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const {
      name,
      category,
      supplierId,
      newSupplier,
      purchaseDate,
      totalCost,
      paymentType = 'cash',
      downPayment = 0,
      count = 0,
      firstDate,
      cashId,
      notes = ''
    } = req.body || {};

    if (!name || !String(name).trim()) return sendError(res, 'اسم الأصل مطلوب', 400);
    if (!category || !String(category).trim()) return sendError(res, 'تصنيف الأصل مطلوب', 400);

    const numericCost = Number(totalCost);
    if (!Number.isFinite(numericCost) || numericCost <= 0) {
      return sendError(res, 'التكلفة الإجمالية يجب أن تكون أكبر من صفر', 400);
    }

    const numericDown = paymentType === 'installments' ? Number(downPayment) || 0 : numericCost;
    const numericCount = paymentType === 'installments' ? parseInt(count, 10) || 0 : 0;

    if (paymentType === 'cash') {
      if (!cashId) return sendError(res, 'يرجى اختيار الخزينة عند الشراء النقدي', 400);
    } else if (paymentType === 'installments') {
      if (numericDown < 0 || numericDown >= numericCost) {
        return sendError(res, 'المقدم يجب أن يكون أقل من التكلفة الإجمالية ولا يكون سالباً', 400);
      }
      if (numericDown > 0 && !cashId) {
        return sendError(res, 'يرجى اختيار الخزينة لدفع المقدم', 400);
      }
      if (numericCount < 1) {
        return sendError(res, 'عدد الأقساط يجب أن يكون 1 على الأقل', 400);
      }
      if (!firstDate) {
        return sendError(res, 'تاريخ أول قسط مطلوب', 400);
      }
    } else {
      return sendError(res, 'طريقة الدفع غير صالحة', 400);
    }

    if (cashId) {
      const safe = await Cash.findOne({ _id: cashId, branchId: req.branchId }).lean();
      if (!safe) return sendError(res, 'الخزينة المختارة غير موجودة', 404);
    }

    const createdAsset = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      let resolvedSupplierId = supplierId && mongoose.Types.ObjectId.isValid(supplierId) ? supplierId : null;

      if (!resolvedSupplierId && newSupplier && newSupplier.name && newSupplier.phone) {
        const [sup] = await Supplier.create(
          [
            {
              name: String(newSupplier.name).trim(),
              phone: String(newSupplier.phone).trim(),
              address: String(newSupplier.address || '').trim(),
              type: newSupplier.type || 'other',
              notes: String(newSupplier.notes || '').trim(),
              branchId: req.branchId,
              createdBy: req.userId
            }
          ],
          opts
        );
        resolvedSupplierId = sup._id;
      }

      const pDate = purchaseDate ? new Date(purchaseDate) : new Date();
      const [asset] = await Asset.create(
        [
          {
            name: String(name).trim(),
            category: String(category).trim(),
            supplierId: resolvedSupplierId,
            purchaseDate: pDate,
            totalCost: numericCost,
            paymentType,
            downPayment: paymentType === 'installments' ? numericDown : numericCost,
            count: numericCount,
            firstDate: paymentType === 'installments' ? new Date(firstDate) : null,
            cashId: cashId || null,
            notes: String(notes || '').trim(),
            branchId: req.branchId,
            createdBy: req.userId
          }
        ],
        opts
      );

      if (paymentType === 'cash') {
        const safeBalance = await getSafeBalance(cashId, req.branchId, session);
        if (numericCost > safeBalance.currentBalance) {
          const err = new Error(
            `رصيد الخزينة "${safeBalance.name}" غير كافٍ لشراء الأصل نقداً (المتاح: ${safeBalance.currentBalance} ج.م)`
          );
          err.status = 400;
          throw err;
        }
        await recordCashMovement(
          {
            cashId,
            direction: 'out',
            amount: numericCost,
            date: pDate,
            sourceType: 'Asset',
            sourceId: asset._id,
            note: `شراء أصل نقداً: ${asset.name}`,
            branchId: req.branchId,
            createdBy: req.userId
          },
          session
        );
      } else {
        if (numericDown > 0) {
          const safeBalance = await getSafeBalance(cashId, req.branchId, session);
          if (numericDown > safeBalance.currentBalance) {
            const err = new Error(
              `رصيد الخزينة "${safeBalance.name}" غير كافٍ لدفع المقدم (المتاح: ${safeBalance.currentBalance} ج.م)`
            );
            err.status = 400;
            throw err;
          }
          await recordCashMovement(
            {
              cashId,
              direction: 'out',
              amount: numericDown,
              date: pDate,
              sourceType: 'AssetDownPayment',
              sourceId: asset._id,
              note: `دفعة مقدمة لأصل بالتقسيط: ${asset.name}`,
              branchId: req.branchId,
              createdBy: req.userId
            },
            session
          );
        }

        const remaining = Number((numericCost - numericDown).toFixed(2));
        const baseInstallment = Math.floor((remaining / numericCount) * 100) / 100;
        const installmentDocs = [];
        let allocated = 0;

        for (let i = 0; i < numericCount; i++) {
          const isLast = i === numericCount - 1;
          const amt = isLast
            ? Number((remaining - allocated).toFixed(2))
            : baseInstallment;
          allocated = Number((allocated + amt).toFixed(2));

          installmentDocs.push({
            assetId: asset._id,
            supplierId: resolvedSupplierId,
            installmentNumber: i + 1,
            dueDate: addMonths(firstDate, i),
            amount: amt,
            status: 'due',
            paidDate: null,
            cashId: null,
            notes: '',
            branchId: req.branchId,
            createdBy: req.userId
          });
        }

        await AssetInstallment.insertMany(installmentDocs, opts);
      }

      return asset;
    });

    const populated = await Asset.findById(createdAsset._id)
      .populate('supplierId', 'name phone type')
      .populate('cashId', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message:
        paymentType === 'installments'
          ? `تم تسجيل الأصل وتوليد ${numericCount} أقساط شهرية بنجاح`
          : 'تم شراء الأصل وتسجيل حركة الخزينة بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const { name, category, supplierId, notes } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم الأصل مطلوب', 400);
    if (!category || !String(category).trim()) return sendError(res, 'تصنيف الأصل مطلوب', 400);

    const updated = await Asset.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      {
        $set: {
          name: String(name).trim(),
          category: String(category).trim(),
          supplierId: supplierId && mongoose.Types.ObjectId.isValid(supplierId) ? supplierId : null,
          notes: String(notes || '').trim()
        }
      },
      { new: true, runValidators: true }
    )
      .populate('supplierId', 'name phone type')
      .populate('cashId', 'name')
      .lean();

    if (!updated) return sendError(res, 'الأصل غير موجود', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل بيانات الأصل بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('assets.manage', 'finance.manage'), async (req, res, next) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!asset) return sendError(res, 'الأصل غير موجود', 404);

    const paidInstCount = await AssetInstallment.countDocuments({
      assetId: asset._id,
      branchId: req.branchId,
      status: 'paid'
    });
    if (paidInstCount > 0) {
      return sendError(res, 'لا يمكن حذف الأصل لوجود أقساط مسددة بالفعل', 400);
    }

    await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      await AssetInstallment.deleteMany({ assetId: asset._id, branchId: req.branchId }, opts);
      await CashMovement.deleteMany(
        {
          branchId: req.branchId,
          sourceId: asset._id,
          sourceType: { $in: ['Asset', 'AssetDownPayment'] }
        },
        opts
      );
      await Asset.deleteOne({ _id: asset._id, branchId: req.branchId }, opts);
    });

    return sendSuccess(res, { data: { id: String(asset._id) }, message: 'تم حذف الأصل بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
