const express = require('express');
const router = express.Router();
const CompanyData = require('../models/CompanyData');
const Hall = require('../models/Hall');
const HallBooking = require('../models/HallBooking');
const Safe = require('../models/Safe');
const Stage = require('../models/Stage');
const Section = require('../models/Section');
const Subject = require('../models/Subject');
const Employee = require('../models/Employee');
const Group = require('../models/Group');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const { getDailyCashSummary } = require('../services/cashLedger.service');
const { authenticate } = require('../middleware/auth');
const { sendSuccess } = require('../utils/apiResponse');

router.use(authenticate);

// GET /api/dashboard/summary
router.get('/summary', async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [
      company,
      hallsCount,
      hallBookingsCount,
      safes,
      stagesCount,
      gradesCount,
      subjectsCount,
      teachersCount,
      groupsCount,
      totalStudents,
      todayAttendanceCount,
      dailyCash
    ] = await Promise.all([
      CompanyData.findOne({ branchId: req.branchId }).lean(),
      Hall.countDocuments({ branchId: req.branchId }),
      HallBooking.countDocuments({ branchId: req.branchId }),
      Safe.find({ isActive: true }).lean(),
      Stage.countDocuments({ branchId: req.branchId }),
      Section.countDocuments({ branchId: req.branchId }),
      Subject.countDocuments({ branchId: req.branchId }),
      Employee.countDocuments({ branchId: req.branchId, isTeacher: true }),
      Group.countDocuments({ branchId: req.branchId }),
      Student.countDocuments({ isActive: true }),
      Attendance.countDocuments({ date: { $gte: startOfToday, $lte: endOfToday } }),
      getDailyCashSummary(req.branchId)
    ]);

    const totalSafeBalance = safes.reduce((sum, s) => sum + (Number(s.balance) || 0), 0);

    const roadmap = [
      {
        step: 1,
        key: 'setup',
        title: 'تهيئة بيانات السنتر والقاعات',
        description: 'إدخال بيانات السنتر والشعار وإضافة القاعات وتكاليفها',
        route: '/setup/company',
        completed: Boolean(company && company.name) && hallsCount > 0
      },
      {
        step: 2,
        key: 'academic',
        title: 'إعداد الهيكل الأكاديمي',
        description: 'تعريف المراحل والصفوف والمواد الدراسية',
        route: '/academic/stages',
        completed: stagesCount > 0 && gradesCount > 0 && subjectsCount > 0
      },
      {
        step: 3,
        key: 'teachers',
        title: 'إضافة المدرسين والمجموعات',
        description: 'تسجيل المدرسين وإنشاء المجموعات ومواعيدها',
        route: '/teachers',
        completed: teachersCount > 0 && groupsCount > 0
      },
      {
        step: 4,
        key: 'students',
        title: 'تسجيل الطلاب',
        description: 'إضافة ملفات الطلاب وتسكينهم في المجموعات',
        route: '/students',
        completed: totalStudents > 0
      },
      {
        step: 5,
        key: 'operations',
        title: 'بدء التشغيل اليومي والمالية',
        description: 'تسجيل الحضور وحجوزات القاعات وحركات الخزينة',
        route: '/setup/hall-bookings',
        completed: todayAttendanceCount > 0 || hallBookingsCount > 0 || dailyCash.count > 0
      }
    ];

    return sendSuccess(res, {
      data: {
        company: company || {
          name: 'CenterLogeen - السنتر التعليمي',
          phone: '',
          address: '',
          logoUrl: '',
          receiptPrintStyle: '80mm'
        },
        branch: req.user.branch,
        stats: {
          totalStudents,
          todayIncome: dailyCash.todayIncome,
          todayExpenses: dailyCash.todayExpenses,
          totalSafeBalance
        },
        counts: {
          halls: hallsCount,
          hallBookings: hallBookingsCount,
          safes: safes.length,
          stages: stagesCount,
          grades: gradesCount,
          subjects: subjectsCount,
          teachers: teachersCount,
          groups: groupsCount,
          students: totalStudents,
          todayAttendance: todayAttendanceCount
        },
        roadmap
      },
      message: 'تم جلب ملخص لوحة التحكم بنجاح',
      total: 1
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
