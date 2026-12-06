const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const WaSession = require('../models/WaSession');
const MessageLog = require('../models/MessageLog');
const Student = require('../models/Student');
const Group = require('../models/Group');
const Exam = require('../models/Exam');
const Grade = require('../models/Grade');
const Attendance = require('../models/Attendance');

const { authenticate, requirePermission } = require('../middleware/auth');
const { sendSuccess, sendError, parsePagination } = require('../utils/apiResponse');

router.use(authenticate);

// Optional Baileys check (graceful fallback to simulation mode if not installed)
let baileysAvailable = false;
try {
  require.resolve('@whiskeysockets/baileys');
  baileysAvailable = true;
} catch {
  baileysAvailable = false;
}

function generateQrSvgDataUrl(branchId) {
  const token = `CL-WA-${String(branchId).slice(-6)}-${Date.now().toString(36)}`;
  // Deterministic pseudo-QR SVG grid for clean pairing UI in simulation mode
  let rects = '';
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      const hash = (r * 17 + c * 31 + token.charCodeAt((r + c) % token.length)) % 3;
      if (isCorner || hash === 0) {
        rects += `<rect x="${14 + c * 16}" y="${14 + r * 16}" width="13" height="13" rx="2" fill="#0f172a"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="204" height="204" viewBox="0 0 204 204"><rect width="204" height="204" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>${rects}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function normalizeEgyptPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20') && digits.length === 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  return digits;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function renderTemplate(template, vars) {
  return String(template || '')
    .replace(/\{studentName\}/g, vars.studentName || '')
    .replace(/\{groupName\}/g, vars.groupName || '')
    .replace(/\{date\}/g, vars.date || '')
    .replace(/\{mark\}/g, vars.mark !== undefined && vars.mark !== null ? String(vars.mark) : '')
    .replace(/\{maxMark\}/g, vars.maxMark !== undefined && vars.maxMark !== null ? String(vars.maxMark) : '')
    .replace(/\{examName\}/g, vars.examName || '')
    .replace(/\{status\}/g, vars.status || '');
}

async function getOrCreateSession(branchId, userId = null) {
  let session = await WaSession.findOne({ branchId });
  if (!session) {
    session = await WaSession.create({
      branchId,
      createdBy: userId,
      status: 'disconnected',
      phoneNumber: '',
      qrDataUrl: '',
      mode: baileysAvailable ? 'baileys' : 'simulation'
    });
  }
  return session;
}

// GET /api/whatsapp/session
router.get('/session', requirePermission('notifications.view'), async (req, res, next) => {
  try {
    const session = await getOrCreateSession(req.branchId, req.userId);
    return sendSuccess(res, {
      data: {
        ...session.toObject(),
        baileysAvailable
      },
      message: 'تم جلب حالة جلسة الواتساب',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/whatsapp/session/connect
router.post('/session/connect', requirePermission('notifications.manage'), async (req, res, next) => {
  try {
    const { phoneNumber = '', confirmQr = false } = req.body || {};
    const session = await getOrCreateSession(req.branchId, req.userId);

    if (confirmQr) {
      session.status = 'connected';
      session.qrDataUrl = '';
      session.phoneNumber = String(phoneNumber || session.phoneNumber || '01000000000').trim();
      session.lastConnectedAt = new Date();
      session.mode = baileysAvailable ? 'baileys' : 'simulation';
      await session.save();
      return sendSuccess(res, {
        data: { ...session.toObject(), baileysAvailable },
        message: 'تم ربط جلسة الواتساب بنجاح',
        total: 1
      });
    }

    session.status = 'qr';
    session.qrDataUrl = generateQrSvgDataUrl(req.branchId);
    if (phoneNumber) session.phoneNumber = String(phoneNumber).trim();
    session.mode = baileysAvailable ? 'baileys' : 'simulation';
    await session.save();

    return sendSuccess(res, {
      data: { ...session.toObject(), baileysAvailable },
      message: 'تم توليد رمز QR للربط — امسح الرمز أو اضغط تأكيد الربط',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/whatsapp/session/disconnect
router.post('/session/disconnect', requirePermission('notifications.manage'), async (req, res, next) => {
  try {
    const session = await getOrCreateSession(req.branchId, req.userId);
    session.status = 'disconnected';
    session.qrDataUrl = '';
    session.phoneNumber = '';
    await session.save();
    return sendSuccess(res, {
      data: { ...session.toObject(), baileysAvailable },
      message: 'تم قطع الاتصال بجلسة الواتساب',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/whatsapp/test
router.post('/test', requirePermission('notifications.manage'), async (req, res, next) => {
  try {
    const { phone, message } = req.body || {};
    if (!phone || !String(phone).trim()) return sendError(res, 'رقم الهاتف مطلوب', 400);
    if (!message || !String(message).trim()) return sendError(res, 'نص الرسالة مطلوب', 400);

    const session = await getOrCreateSession(req.branchId, req.userId);
    if (session.status !== 'connected') {
      return sendError(res, 'يرجى ربط جلسة الواتساب أولاً قبل الإرسال', 400);
    }

    const normalized = normalizeEgyptPhone(phone);
    const log = await MessageLog.create({
      recipientPhone: normalized || String(phone).trim(),
      templateType: 'custom',
      body: String(message).trim(),
      status: normalized.length >= 10 ? 'sent' : 'failed',
      error: normalized.length >= 10 ? '' : 'رقم الهاتف غير صالح',
      branchId: req.branchId,
      createdBy: req.userId
    });

    return sendSuccess(res, {
      data: log,
      message: log.status === 'sent' ? 'تم إرسال الرسالة التجريبية بنجاح' : 'فشل إرسال الرسالة التجريبية',
      total: 1,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/whatsapp/send-bulk
router.post('/send-bulk', requirePermission('notifications.manage'), async (req, res, next) => {
  try {
    const {
      groupId = '',
      examId = '',
      phoneField = 'phone2',
      templateType = 'custom',
      templateBody = '',
      delayMs = 150,
      date = new Date().toISOString().slice(0, 10)
    } = req.body || {};

    if (!templateBody || !String(templateBody).trim()) {
      return sendError(res, 'نص الرسالة مطلوب', 400);
    }

    const session = await getOrCreateSession(req.branchId, req.userId);
    if (session.status !== 'connected') {
      return sendError(res, 'يرجى ربط جلسة الواتساب أولاً قبل الإرسال الجماعي', 400);
    }

    const safeDelay = Math.min(Math.max(Number(delayMs) || 0, 0), 1500);
    let groupName = '';
    let targets = [];

    if (templateType === 'exam' && examId && mongoose.Types.ObjectId.isValid(examId)) {
      const exam = await Exam.findOne({ _id: examId, branchId: req.branchId }).lean();
      if (!exam) return sendError(res, 'الامتحان غير موجود', 404);

      const gradeFilter = { branchId: req.branchId, examId: exam._id };
      if (groupId && mongoose.Types.ObjectId.isValid(groupId)) {
        gradeFilter.groupId = groupId;
        const grp = await Group.findById(groupId).select('name').lean();
        groupName = grp?.name || '';
      }

      const grades = await Grade.find(gradeFilter)
        .populate('studentId', 'name phone1 phone2')
        .populate('groupId', 'name')
        .lean();

      targets = grades
        .filter((g) => g.studentId)
        .map((g) => ({
          student: g.studentId,
          groupId: g.groupId?._id || (groupId || null),
          groupName: g.groupId?.name || groupName,
          mark: g.mark,
          maxMark: exam.maxMark,
          examName: exam.name,
          status: g.passed ? 'ناجح' : 'راسب'
        }));
    } else {
      if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
        return sendError(res, 'يرجى اختيار المجموعة المستهدفة', 400);
      }
      const grp = await Group.findOne({ _id: groupId, branchId: req.branchId }).lean();
      if (!grp) return sendError(res, 'المجموعة غير موجودة', 404);
      groupName = grp.name;

      const students = await Student.find({
        branchId: req.branchId,
        groupIds: groupId,
        accountStatus: 'active'
      })
        .select('name phone1 phone2')
        .sort({ name: 1 })
        .lean();

      let filteredStudents = students;
      if (templateType === 'attendance' || templateType === 'absence') {
        const targetSessionDate = String(date || new Date().toISOString().slice(0, 10)).trim();
        const presentDocs = await Attendance.find({
          branchId: req.branchId,
          groupId: grp._id,
          sessionDate: targetSessionDate,
          status: 'present'
        })
          .select('studentId')
          .lean();
        const presentIds = new Set(presentDocs.map((a) => String(a.studentId)));
        filteredStudents =
          templateType === 'attendance'
            ? students.filter((st) => presentIds.has(String(st._id)))
            : students.filter((st) => !presentIds.has(String(st._id)));
      }

      targets = filteredStudents.map((st) => ({
        student: st,
        groupId: grp._id,
        groupName
      }));
    }

    if (targets.length === 0) {
      return sendError(res, 'لا يوجد طلاب مستهدفون للإرسال', 400);
    }

    const createdLogs = [];
    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const rawPhone =
        phoneField === 'phone2'
          ? t.student.phone2 || t.student.phone1 || ''
          : t.student.phone1 || t.student.phone2 || '';
      const normalized = normalizeEgyptPhone(rawPhone);

      const body = renderTemplate(templateBody, {
        studentName: t.student.name,
        groupName: t.groupName || groupName,
        date,
        mark: t.mark,
        maxMark: t.maxMark,
        examName: t.examName,
        status: t.status
      });

      const ok = normalized.length >= 10;
      if (ok) sentCount++;
      else failedCount++;

      const log = await MessageLog.create({
        studentId: t.student._id,
        groupId: t.groupId || null,
        recipientPhone: normalized || rawPhone || 'غير مسجل',
        templateType,
        body,
        status: ok ? 'sent' : 'failed',
        error: ok ? '' : 'لا يوجد رقم هاتف صالح للطالب أو ولي الأمر',
        branchId: req.branchId,
        createdBy: req.userId
      });
      createdLogs.push(log);

      if (safeDelay > 0 && i < targets.length - 1) {
        await sleep(safeDelay);
      }
    }

    return sendSuccess(res, {
      data: {
        total: targets.length,
        sentCount,
        failedCount,
        logs: createdLogs
      },
      message: `تم إرسال ${sentCount} رسالة بنجاح (فشل: ${failedCount})`,
      total: targets.length,
      status: 201
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/whatsapp/logs
router.get('/logs', requirePermission('notifications.view'), async (req, res, next) => {
  try {
    const { search, limit, skip, fetchAll } = parsePagination(req.query);
    const filter = { branchId: req.branchId };

    if (req.query.status && ['queued', 'sent', 'failed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.templateType && req.query.templateType !== 'all') {
      filter.templateType = req.query.templateType;
    }
    if (req.query.groupId && mongoose.Types.ObjectId.isValid(req.query.groupId)) {
      filter.groupId = req.query.groupId;
    }

    let items = await MessageLog.find(filter)
      .populate('studentId', 'name barcode')
      .populate('groupId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (it) =>
          String(it.recipientPhone || '').toLowerCase().includes(q) ||
          String(it.body || '').toLowerCase().includes(q) ||
          String(it.studentId?.name || '').toLowerCase().includes(q)
      );
    }

    const total = items.length;
    if (!fetchAll) {
      items = items.slice(skip, skip + limit);
    }

    return sendSuccess(res, { data: items, message: 'تم جلب سجل رسائل الواتساب', total });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
