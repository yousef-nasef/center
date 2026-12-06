const PERMISSIONS = [
  // M0 - Core & Admin
  { key: 'dashboard.view', label: 'عرض لوحة التحكم', module: 'M0' },
  { key: 'users.view', label: 'عرض المستخدمين', module: 'M0' },
  { key: 'users.create', label: 'إضافة مستخدم', module: 'M0' },
  { key: 'users.edit', label: 'تعديل مستخدم', module: 'M0' },
  { key: 'users.delete', label: 'حذف مستخدم', module: 'M0' },
  { key: 'roles.view', label: 'عرض الصلاحيات والأدوار', module: 'M0' },
  { key: 'roles.create', label: 'إضافة دور', module: 'M0' },
  { key: 'roles.edit', label: 'تعديل دور', module: 'M0' },
  { key: 'roles.delete', label: 'حذف دور', module: 'M0' },
  { key: 'cash.view', label: 'عرض حركة الخزينة', module: 'M0' },
  { key: 'cash.create', label: 'تسجيل حركة خزينة', module: 'M0' },

  // M1 - Setup
  { key: 'setup.company.view', label: 'عرض بيانات السنتر', module: 'M1' },
  { key: 'setup.company.edit', label: 'تعديل بيانات السنتر', module: 'M1' },
  { key: 'setup.halls.view', label: 'عرض القاعات', module: 'M1' },
  { key: 'setup.halls.create', label: 'إضافة قاعة', module: 'M1' },
  { key: 'setup.halls.edit', label: 'تعديل قاعة', module: 'M1' },
  { key: 'setup.halls.delete', label: 'حذف قاعة', module: 'M1' },
  { key: 'setup.hall_bookings.view', label: 'عرض حجوزات القاعات', module: 'M1' },
  { key: 'setup.hall_bookings.create', label: 'إضافة حجز قاعة', module: 'M1' },
  { key: 'setup.hall_bookings.edit', label: 'تعديل حجز قاعة', module: 'M1' },
  { key: 'setup.hall_bookings.delete', label: 'حذف حجز قاعة', module: 'M1' },
  { key: 'setup.hall_bookings.print', label: 'طباعة سجل حجوزات القاعات', module: 'M1' },

  // M2 - Academic Structure
  { key: 'academic.view', label: 'عرض الهيكل الأكاديمي', module: 'M2' },
  { key: 'academic.manage', label: 'إدارة المراحل والصفوف والمواد', module: 'M2' },

  // M3 - Teachers & Groups
  { key: 'teachers.view', label: 'عرض المدرسين والموظفين', module: 'M3' },
  { key: 'teachers.manage', label: 'إدارة المدرسين والوظائف', module: 'M3' },
  { key: 'groups.view', label: 'عرض المجموعات والجدول', module: 'M3' },
  { key: 'groups.manage', label: 'إدارة المجموعات والجدول', module: 'M3' },

  // M4 - Students
  { key: 'students.view', label: 'عرض الطلاب', module: 'M4' },
  { key: 'students.manage', label: 'إدارة الطلاب', module: 'M4' },

  // M5 - Attendance
  { key: 'attendance.view', label: 'عرض الحضور والغياب', module: 'M5' },
  { key: 'attendance.manage', label: 'تسجيل الحضور والغياب', module: 'M5' },

  // M6 - Finance & Accounting
  { key: 'finance.view', label: 'عرض المالية والخزائن', module: 'M6' },
  { key: 'finance.manage', label: 'إدارة الإيرادات والمصروفات', module: 'M6' },

  // M7 - Assets & Suppliers
  { key: 'assets.view', label: 'عرض الأصول والموردين', module: 'M7' },
  { key: 'assets.manage', label: 'إدارة الأصول والموردين والأقساط', module: 'M7' },

  // M8 - Staff & Payroll
  { key: 'staff.view', label: 'عرض الموظفين والرواتب', module: 'M8' },
  { key: 'staff.manage', label: 'إدارة الموظفين والحضور والرواتب', module: 'M8' },

  // M9 - Exams & Grades
  { key: 'exams.view', label: 'عرض الامتحانات والدرجات', module: 'M9' },
  { key: 'exams.manage', label: 'إدارة الامتحانات والدرجات', module: 'M9' },

  // M5 - WhatsApp & Notifications
  { key: 'notifications.view', label: 'عرض الواتساب وسجل الرسائل', module: 'M5' },
  { key: 'notifications.manage', label: 'إدارة ربط الواتساب وإرسال الرسائل', module: 'M5' },

  // M10 - Reports
  { key: 'reports.view', label: 'عرض التقارير والإحصائيات', module: 'M10' },

  // M11 - Admin & Backup
  { key: 'admin.backup', label: 'النسخ الاحتياطي واستعادة البيانات', module: 'M11' }
];

const ALL_PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

module.exports = {
  PERMISSIONS,
  ALL_PERMISSION_KEYS
};
