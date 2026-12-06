const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const XLSX = require('xlsx');
const router = express.Router();

const Student = require('../models/Student');
const Group = require('../models/Group');
const Stage = require('../models/Stage');
const Section = require('../models/Section');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination, escapeRegex } = require('../utils/apiResponse');

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

router.use(authenticate);

function populateStudentQuery(query) {
  return query
    .populate('stageId', 'name')
    .populate('sectionId', 'name')
    .populate({
      path: 'groupIds',
      select: 'name cost payMode subjectId teacherId',
      populate: [
        { path: 'subjectId', select: 'name' },
        { path: 'teacherId', select: 'name' }
      ]
    });
}

// GET /api/students
router.get('/', requirePermission('students.view', 'finance.view', 'reports.view', 'exams.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll, sort } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.stageId && mongoose.Types.ObjectId.isValid(req.query.stageId)) {
      filter.stageId = req.query.stageId;
    }
    if (req.query.sectionId && mongoose.Types.ObjectId.isValid(req.query.sectionId)) {
      filter.sectionId = req.query.sectionId;
    }
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      filter.groupIds = req.query.groupId;
    }
    if (req.query.payType && ['full', 'partial', 'exempt'].includes(req.query.payType)) {
      filter.payType = req.query.payType;
    }
    if (req.query.accountStatus && ['active', 'inactive'].includes(req.query.accountStatus)) {
      filter.accountStatus = req.query.accountStatus;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: regex },
        { barcode: regex },
        { phone1: regex },
        { phone2: regex },
        { school: regex }
      ];
    }

    const query = populateStudentQuery(Student.find(filter).sort(sort));
    if (!fetchAll) query.skip(skip).limit(limit);

    const [items, total] = await Promise.all([query.lean(), Student.countDocuments(filter)]);
    return sendSuccess(res, { data: items, message: 'تم جلب قائمة الطلاب بنجاح', total });
  } catch (err) {
    next(err);
  }
});

// GET /api/students/:id
router.get('/:id', requirePermission('students.view'), async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return sendError(res, 'معرف الطالب غير صالح', 400);
    }
    const student = await populateStudentQuery(
      Student.findOne({ _id: req.params.id, branchId: req.branchId })
    ).lean();

    if (!student) return sendError(res, 'الطالب غير موجود', 404);
    return sendSuccess(res, { data: student, message: 'تم جلب بيانات الطالب', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/students
router.post('/', requirePermission('students.manage'), async (req, res, next) => {
  try {
    const {
      name,
      barcode = '',
      stageId,
      sectionId,
      groupIds,
      phone1,
      phone2 = '',
      school = '',
      address = '',
      payType = 'full',
      paidPart = 0,
      accountStatus = 'active',
      notes = ''
    } = req.body || {};

    if (!name || !String(name).trim()) return sendError(res, 'اسم الطالب مطلوب', 400);
    if (!stageId || !sectionId) return sendError(res, 'المرحلة والصف الدراسي مطلوبان', 400);
    if (!Array.isArray(groupIds) || groupIds.length === 0) {
      return sendError(res, 'يجب اختيار مجموعة واحدة على الأقل للطالب', 400);
    }

    const uniqueGroupIds = [...new Set(groupIds.map(String))].filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );
    if (uniqueGroupIds.length === 0) {
      return sendError(res, 'معرفات المجموعات غير صالحة', 400);
    }

    const created = await Student.create({
      name: String(name).trim(),
      barcode: String(barcode || '').trim(),
      stageId,
      sectionId,
      groupIds: uniqueGroupIds,
      phone1: String(phone1 || '').trim(),
      phone2: String(phone2 || '').trim(),
      school: String(school || '').trim(),
      address: String(address || '').trim(),
      payType,
      paidPart: Number(paidPart) || 0,
      accountStatus: accountStatus === 'inactive' ? 'inactive' : 'active',
      notes: String(notes || '').trim(),
      branchId: req.branchId,
      createdBy: req.userId
    });

    const populated = await populateStudentQuery(Student.findById(created._id)).lean();
    return sendSuccess(res, {
      data: populated,
      message: 'تم تسجيل الطالب بنجاح',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/students/:id
router.put('/:id', requirePermission('students.manage'), async (req, res, next) => {
  try {
    const student = await Student.findOne({ _id: req.params.id, branchId: req.branchId });
    if (!student) return sendError(res, 'الطالب غير موجود', 404);

    const fields = [
      'name',
      'barcode',
      'stageId',
      'sectionId',
      'groupIds',
      'phone1',
      'phone2',
      'school',
      'address',
      'payType',
      'paidPart',
      'accountStatus',
      'notes'
    ];

    for (const f of fields) {
      if (req.body[f] !== undefined) {
        if (f === 'groupIds' && Array.isArray(req.body.groupIds)) {
          student.groupIds = [...new Set(req.body.groupIds.map(String))];
        } else if (f === 'paidPart') {
          student.paidPart = Number(req.body.paidPart) || 0;
        } else if (typeof req.body[f] === 'string') {
          student[f] = req.body[f].trim();
        } else {
          student[f] = req.body[f];
        }
      }
    }

    await student.save();
    const populated = await populateStudentQuery(Student.findById(student._id)).lean();
    return sendSuccess(res, { data: populated, message: 'تم تحديث بيانات الطالب بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

// POST /api/students/:id/groups — manage student's enrolled groups (min 1)
router.post('/:id/groups', requirePermission('students.manage'), async (req, res, next) => {
  try {
    const { groupIds } = req.body || {};
    if (!Array.isArray(groupIds) || groupIds.length === 0) {
      return sendError(res, 'يجب أن يكون الطالب مسجلاً في مجموعة واحدة على الأقل', 400);
    }

    const uniqueIds = [...new Set(groupIds.map(String))].filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );
    if (uniqueIds.length === 0) {
      return sendError(res, 'معرفات المجموعات غير صالحة', 400);
    }

    const validGroups = await Group.countDocuments({ _id: { $in: uniqueIds }, branchId: req.branchId });
    if (validGroups !== uniqueIds.length) {
      return sendError(res, 'بعض المجموعات المختارة غير موجودة', 400);
    }

    const updated = await populateStudentQuery(
      Student.findOneAndUpdate(
        { _id: req.params.id, branchId: req.branchId },
        { $set: { groupIds: uniqueIds } },
        { new: true, runValidators: true }
      )
    ).lean();

    if (!updated) return sendError(res, 'الطالب غير موجود', 404);
    return sendSuccess(res, {
      data: updated,
      message: 'تم تحديث مجموعات الطالب بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/students/import — parse Sheet1 .xls/.xlsx into target stageId, sectionId, groupId
router.post(
  '/import',
  requirePermission('students.manage'),
  excelUpload.single('file'),
  async (req, res, next) => {
    try {
      const { stageId, sectionId, groupId } = req.body || {};
      if (!req.file) {
        return sendError(res, 'يرجى رفع ملف Excel (.xls أو .xlsx)', 400);
      }
      if (!stageId || !sectionId || !groupId) {
        return sendError(res, 'المرحلة والصف والمجموعة المستهدفة مطلوبة للاستيراد', 400);
      }

      const [stage, section, group] = await Promise.all([
        Stage.findOne({ _id: stageId, branchId: req.branchId }),
        Section.findOne({ _id: sectionId, branchId: req.branchId }),
        Group.findOne({ _id: groupId, branchId: req.branchId })
      ]);
      if (!stage || !section || !group) {
        return sendError(res, 'المرحلة أو الصف أو المجموعة المختارة غير موجودة', 404);
      }

      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames.includes('Sheet1')
        ? 'Sheet1'
        : workbook.SheetNames[0];
      if (!sheetName) {
        return sendError(res, 'ملف Excel فارغ ولا يحتوي على صفحات', 400);
      }

      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
      if (!rows.length) {
        return sendError(res, 'لم يتم العثور على صفوف طلاب في الورقة', 400);
      }

      const imported = [];
      const errors = [];

      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i];
        const rowNum = i + 2;

        const name = String(
          raw.name || raw.Name || raw['الاسم'] || raw['اسم الطالب'] || ''
        ).trim();
        let phone1 = String(
          raw.phone1 || raw.phone || raw.Phone || raw['الهاتف'] || raw['رقم الهاتف'] || raw['موبايل'] || ''
        )
          .replace(/\s+/g, '')
          .trim();

        // Excel often strips leading 0 from Egyptian mobile numbers (10 digits starting with 1)
        if (/^1[0-9]{9}$/.test(phone1)) {
          phone1 = '0' + phone1;
        }

        let phone2 = String(
          raw.phone2 || raw.Phone2 || raw['هاتف ولي الأمر'] || raw['رقم الهاتف 2'] || ''
        )
          .replace(/\s+/g, '')
          .trim();
        if (/^1[0-9]{9}$/.test(phone2)) {
          phone2 = '0' + phone2;
        }

        const barcode = String(raw.barcode || raw.Barcode || raw['الباركود'] || '').trim();
        const school = String(raw.school || raw.School || raw['المدرسة'] || '').trim();
        const address = String(raw.address || raw.Address || raw['العنوان'] || '').trim();
        const notes = String(raw.notes || raw.Notes || raw['ملاحظات'] || '').trim();

        if (!name || !/^01[0-9]{9}$/.test(phone1)) {
          errors.push({
            row: rowNum,
            name: name || '—',
            reason: !name ? 'الاسم مفقود' : `رقم الهاتف غير صالح (${phone1 || 'فارغ'})`
          });
          continue;
        }

        try {
          const doc = await Student.create({
            name,
            barcode,
            stageId,
            sectionId,
            groupIds: [groupId],
            phone1,
            phone2: /^01[0-9]{9}$/.test(phone2) ? phone2 : '',
            school,
            address,
            payType: 'full',
            paidPart: 0,
            accountStatus: 'active',
            notes,
            branchId: req.branchId,
            createdBy: req.userId
          });
          imported.push(doc);
        } catch (rowErr) {
          errors.push({
            row: rowNum,
            name,
            reason: rowErr.code === 11000 ? 'الباركود مكرر' : rowErr.message
          });
        }
      }

      return sendSuccess(res, {
        data: {
          importedCount: imported.length,
          skippedCount: errors.length,
          errors,
          students: imported
        },
        message: `تم استيراد ${imported.length} طالب بنجاح${errors.length ? ` (وتخطي ${errors.length} صف)` : ''}`,
        total: imported.length,
        status: 201
      });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/students/:id
router.delete('/:id', requirePermission('students.manage'), async (req, res, next) => {
  try {
    const deleted = await Student.findOneAndDelete({ _id: req.params.id, branchId: req.branchId }).lean();
    if (!deleted) return sendError(res, 'الطالب غير موجود', 404);
    return sendSuccess(res, { data: { id: String(deleted._id) }, message: 'تم حذف الطالب بنجاح', total: 1 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
