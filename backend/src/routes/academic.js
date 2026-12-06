const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Stage = require('../models/Stage');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Book = require('../models/Book');
const BookDelivery = require('../models/BookDelivery');
const Student = require('../models/Student');
const Cash = require('../models/Cash');
const Group = require('../models/Group');
const CashMovement = require('../models/CashMovement');

const {
  runInTransaction,
  recordCashMovement,
  computeSafeBalances
} = require('../services/cashLedger.service');
const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

router.use(authenticate);

// ============================================================
// Stages CRUD (/api/academic/stages)
// ============================================================

router.get('/stages', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) {
      filter.name = new RegExp(escapeRegex(search), 'i');
    }

    const query = Stage.find(filter).sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Stage.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المراحل الدراسية بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.get('/stages/:id', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const item = await Stage.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!item) return sendError(res, 'المرحلة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات المرحلة', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.post('/stages', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم المرحلة الدراسية مطلوب', 400);

    const created = await Stage.create({
      name,
      branchId: req.branchId,
      createdBy: req.userId
    });
    return sendSuccess(res, { data: created, message: 'تم إضافة المرحلة الدراسية بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/stages/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم المرحلة الدراسية مطلوب', 400);

    const updated = await Stage.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) return sendError(res, 'المرحلة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل المرحلة الدراسية بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/stages/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const [hasSections, hasGroups] = await Promise.all([
      Section.countDocuments({ stageId: req.params.id, branchId: req.branchId }),
      Group.countDocuments({ stageId: req.params.id, branchId: req.branchId })
    ]);
    if (hasSections > 0 || hasGroups > 0) {
      return sendError(res, 'لا يمكن حذف المرحلة لوجود صفوف أو مجموعات مرتبطة بها', 400);
    }

    const deleted = await Stage.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'المرحلة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المرحلة الدراسية بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Sections CRUD (/api/academic/sections)
// ============================================================

router.get('/sections', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.stageId && mongoose.Types.ObjectId.isValid(req.query.stageId)) {
      filter.stageId = req.query.stageId;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const matchingStages = await Stage.find({ branchId: req.branchId, name: regex }).select('_id').lean();
      filter.$or = [{ name: regex }, { stageId: { $in: matchingStages.map((s) => s._id) } }];
    }

    const query = Section.find(filter).populate('stageId', 'name').sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Section.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب الصفوف/الأقسام بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.get('/sections/:id', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const item = await Section.findOne({ _id: req.params.id, branchId: req.branchId })
      .populate('stageId', 'name')
      .lean();
    if (!item) return sendError(res, 'الصف/القسم غير موجود', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات الصف/القسم', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.post('/sections', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const stageId = req.body?.stageId;
    if (!name || !stageId || !mongoose.Types.ObjectId.isValid(stageId)) {
      return sendError(res, 'اسم الصف/القسم والمرحلة الدراسية حقول مطلوبة', 400);
    }

    const stageExists = await Stage.findOne({ _id: stageId, branchId: req.branchId });
    if (!stageExists) return sendError(res, 'المرحلة الدراسية المختارة غير موجودة', 404);

    const created = await Section.create({
      name,
      stageId,
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await Section.findById(created._id).populate('stageId', 'name').lean();
    return sendSuccess(res, { data: populated, message: 'تم إضافة الصف/القسم بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/sections/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const stageId = req.body?.stageId;
    if (!name || !stageId || !mongoose.Types.ObjectId.isValid(stageId)) {
      return sendError(res, 'اسم الصف/القسم والمرحلة الدراسية حقول مطلوبة', 400);
    }

    const updated = await Section.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      { $set: { name, stageId } },
      { new: true, runValidators: true }
    )
      .populate('stageId', 'name')
      .lean();

    if (!updated) return sendError(res, 'الصف/القسم غير موجود', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل الصف/القسم بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/sections/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const hasGroups = await Group.countDocuments({ sectionId: req.params.id, branchId: req.branchId });
    if (hasGroups > 0) {
      return sendError(res, 'لا يمكن حذف الصف لوجود مجموعات مرتبطة به', 400);
    }

    const deleted = await Section.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الصف/القسم غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الصف/القسم بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Subjects CRUD (/api/academic/subjects)
// ============================================================

router.get('/subjects', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.name = new RegExp(escapeRegex(search), 'i');

    const query = Subject.find(filter).sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Subject.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب المواد الدراسية بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.get('/subjects/:id', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const item = await Subject.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!item) return sendError(res, 'المادة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات المادة', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.post('/subjects', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم المادة الدراسية مطلوب', 400);

    const created = await Subject.create({
      name,
      branchId: req.branchId,
      createdBy: req.userId
    });
    return sendSuccess(res, { data: created, message: 'تم إضافة المادة الدراسية بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/subjects/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return sendError(res, 'اسم المادة الدراسية مطلوب', 400);

    const updated = await Subject.findOneAndUpdate(
      { _id: req.params.id, branchId: req.branchId },
      { $set: { name } },
      { new: true, runValidators: true }
    ).lean();
    if (!updated) return sendError(res, 'المادة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: updated, message: 'تم تعديل المادة الدراسية بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/subjects/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const hasGroups = await Group.countDocuments({ subjectId: req.params.id, branchId: req.branchId });
    if (hasGroups > 0) {
      return sendError(res, 'لا يمكن حذف المادة لوجود مجموعات مرتبطة بها', 400);
    }

    const deleted = await Subject.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'المادة الدراسية غير موجودة', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف المادة الدراسية بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Books CRUD (/api/academic/books)
// ============================================================

router.get('/books', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };
    if (search) filter.name = new RegExp(escapeRegex(search), 'i');

    const query = Book.find(filter).sort(sort);
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Book.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب مخزون الكتب والمذكرات بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.get('/books/:id', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const item = await Book.findOne({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!item) return sendError(res, 'الكتاب/المذكرة غير موجودة', 404);
    return sendSuccess(res, { data: item, message: 'تم جلب بيانات الكتاب', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.post('/books', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const { name, salePrice, qtyReceived } = req.body || {};
    if (!name || !String(name).trim()) return sendError(res, 'اسم الكتاب/المذكرة مطلوب', 400);
    if (salePrice === undefined || Number(salePrice) < 0) return sendError(res, 'سعر البيع غير صالح', 400);
    if (qtyReceived === undefined || Number(qtyReceived) < 0) return sendError(res, 'الكمية المستلمة غير صالحة', 400);

    const qty = Number(qtyReceived);
    const created = await Book.create({
      name: String(name).trim(),
      salePrice: Number(salePrice),
      qtyReceived: qty,
      qtyDelivered: 0,
      availableQty: qty,
      branchId: req.branchId,
      createdBy: req.userId
    });
    return sendSuccess(res, { data: created, message: 'تم إضافة الكتاب/المذكرة بنجاح', total: 1, status: 201 });
  } catch (err) {
    next(err);
  }
});

router.put('/books/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!book) return sendError(res, 'الكتاب/المذكرة غير موجودة', 404);

    const { name, salePrice, qtyReceived } = req.body || {};
    if (name !== undefined) {
      if (!String(name).trim()) return sendError(res, 'اسم الكتاب/المذكرة مطلوب', 400);
      book.name = String(name).trim();
    }
    if (salePrice !== undefined) {
      if (Number(salePrice) < 0) return sendError(res, 'سعر البيع غير صالح', 400);
      book.salePrice = Number(salePrice);
    }
    if (qtyReceived !== undefined) {
      const nextQty = Number(qtyReceived);
      if (nextQty < book.qtyDelivered) {
        return sendError(
          res,
          `لا يمكن أن تكون الكمية المستلمة أقل من الكمية المسلمة للطلاب (${book.qtyDelivered})`,
          400
        );
      }
      book.qtyReceived = nextQty;
    }

    await book.save();
    return sendSuccess(res, { data: book, message: 'تم تعديل بيانات الكتاب بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

router.delete('/books/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const hasDeliveries = await BookDelivery.countDocuments({ bookId: req.params.id, branchId: req.branchId });
    if (hasDeliveries > 0) {
      return sendError(res, 'لا يمكن حذف الكتاب لوجود عمليات تسليم مسجلة عليه', 400);
    }

    const deleted = await Book.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الكتاب/المذكرة غير موجودة', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الكتاب بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Book Deliveries (/api/academic/book-deliveries)
// ============================================================

router.get('/book-deliveries/lookups', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const [books, students, safes] = await Promise.all([
      Book.find({ branchId: req.branchId }).sort({ name: 1 }).lean(),
      Student.find({ branchId: req.branchId, accountStatus: 'active' }).sort({ name: 1 }).select('name phone1 barcode').lean(),
      computeSafeBalances(req.branchId)
    ]);

    return sendSuccess(res, {
      data: { books, students, safes },
      message: 'تم جلب بيانات تسليم الكتب',
      total: books.length
    });
  } catch (err) {
    next(err);
  }
});

router.get('/book-deliveries', requirePermission('academic.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.bookId && mongoose.Types.ObjectId.isValid(req.query.bookId)) {
      filter.bookId = req.query.bookId;
    }
    if (req.query.studentId && mongoose.Types.ObjectId.isValid(req.query.studentId)) {
      filter.studentId = req.query.studentId;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const [matchingBooks, matchingStudents] = await Promise.all([
        Book.find({ branchId: req.branchId, name: regex }).select('_id').lean(),
        Student.find({ branchId: req.branchId, $or: [{ name: regex }, { barcode: regex }] }).select('_id').lean()
      ]);
      filter.$or = [
        { notes: regex },
        { bookId: { $in: matchingBooks.map((b) => b._id) } },
        { studentId: { $in: matchingStudents.map((s) => s._id) } }
      ];
    }

    const query = BookDelivery.find(filter)
      .populate('studentId', 'name barcode phone1')
      .populate('bookId', 'name salePrice availableQty')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .sort(sort);

    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), BookDelivery.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب سجل تسليم الكتب بنجاح', total });
  } catch (err) {
    next(err);
  }
});

router.post('/book-deliveries', requirePermission('academic.manage'), async (req, res, next) => {
  const { studentId, bookId, price, paid, cashId, notes = '' } = req.body || {};

  if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
    return sendError(res, 'يرجى اختيار الطالب', 400);
  }
  if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
    return sendError(res, 'يرجى اختيار الكتاب/المذكرة', 400);
  }
  if (!cashId || !mongoose.Types.ObjectId.isValid(cashId)) {
    return sendError(res, 'يرجى اختيار الخزينة', 400);
  }
  if (paid === undefined || paid === '' || Number(paid) < 0) {
    return sendError(res, 'المبلغ المدفوع غير صالح', 400);
  }

  const executeDelivery = async (session = null) => {
    const opts = session ? { session } : {};
    const [book, student, safe] = await Promise.all([
      Book.findOne({ _id: bookId, branchId: req.branchId }, null, opts),
      Student.findOne({ _id: studentId, branchId: req.branchId }, null, opts).lean(),
      Cash.findOne({ _id: cashId, branchId: req.branchId }, null, opts).lean()
    ]);
    if (!student) {
      const err = new Error('الطالب غير موجود');
      err.status = 404;
      throw err;
    }
    if (!safe) {
      const err = new Error('الخزينة غير موجودة');
      err.status = 404;
      throw err;
    }
    if (!book) {
      const err = new Error('الكتاب/المذكرة غير موجودة');
      err.status = 404;
      throw err;
    }

    if (book.availableQty <= 0) {
      const err = new Error('الكمية المتاحة من هذا الكتاب نفدت (0)');
      err.status = 400;
      throw err;
    }

    const effectivePrice = price !== undefined && price !== '' ? Number(price) : Number(book.salePrice);
    const effectivePaid = Number(paid);
    if (effectivePrice < 0 || effectivePaid > effectivePrice) {
      const err = new Error('المبلغ المدفوع لا يمكن أن يتجاوز سعر الكتاب');
      err.status = 400;
      throw err;
    }

    // Atomic stock decrement guarded by availableQty > 0
    const updatedBook = await Book.findOneAndUpdate(
      { _id: bookId, branchId: req.branchId, availableQty: { $gt: 0 } },
      { $inc: { availableQty: -1, qtyDelivered: 1 } },
      { new: true, ...opts }
    );
    if (!updatedBook) {
      const err = new Error('الكمية المتاحة من هذا الكتاب نفدت');
      err.status = 400;
      throw err;
    }

    const deliveryDoc = {
      studentId,
      bookId,
      price: effectivePrice,
      paid: effectivePaid,
      remaining: Math.max(0, effectivePrice - effectivePaid),
      cashId,
      notes: String(notes || '').trim(),
      deliveryDate: new Date(),
      branchId: req.branchId,
      createdBy: req.userId
    };

    let delivery;
    if (session) {
      const createdArr = await BookDelivery.create([deliveryDoc], { session });
      delivery = createdArr[0];
    } else {
      delivery = await BookDelivery.create(deliveryDoc);
    }

    if (effectivePaid > 0) {
      await recordCashMovement(
        {
          cashId,
          direction: 'in',
          amount: effectivePaid,
          date: delivery.deliveryDate,
          sourceType: 'BookDelivery',
          sourceId: delivery._id,
          note: `تسليم كتاب: ${book.name}${notes ? ' - ' + notes : ''}`,
          branchId: req.branchId,
          createdBy: req.userId
        },
        session
      );
    }

    return delivery;
  };

  try {
    const delivery = await runInTransaction((session) => executeDelivery(session));

    const populated = await BookDelivery.findById(delivery._id)
      .populate('studentId', 'name barcode phone1')
      .populate('bookId', 'name salePrice availableQty')
      .populate('cashId', 'name')
      .populate('createdBy', 'name')
      .lean();

    return sendSuccess(res, {
      data: populated,
      message: 'تم تسليم الكتاب وتسجيل الحركة النقدية بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/book-deliveries/:id', requirePermission('academic.manage'), async (req, res, next) => {
  try {
    const deleted = await runInTransaction(async (session) => {
      const opts = session ? { session } : {};
      const existing = await BookDelivery.findOneAndDelete(
        { _id: req.params.id, branchId: req.branchId },
        opts
      ).lean();
      if (!existing) {
        const err = new Error('سجل التسليم غير موجود');
        err.status = 404;
        throw err;
      }

      await Book.findOneAndUpdate(
        { _id: existing.bookId, branchId: req.branchId },
        { $inc: { availableQty: 1, qtyDelivered: -1 } },
        opts
      );

      await CashMovement.deleteMany(
        { sourceType: 'BookDelivery', sourceId: existing._id, branchId: req.branchId },
        opts
      );

      return existing;
    });

    return sendSuccess(res, {
      data: { id: String(deleted._id) },
      message: 'تم حذف سجل التسليم وإعادة الكمية للمخزون',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
