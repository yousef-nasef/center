import { DataTableColumn } from '../../core/models/api.models';

export type ReportFilterKey =
  | 'dateFrom'
  | 'dateTo'
  | 'groupId'
  | 'studentId'
  | 'teacherId'
  | 'hallId'
  | 'cashId'
  | 'sourceType'
  | 'month'
  | 'year'
  | 'sessionDate';

export interface SummaryCardSpec {
  key: string;
  label: string;
  isCurrency?: boolean;
  colorClass?: string;
}

export interface ReportDefinition {
  key: string;
  title: string;
  description: string;
  category: 'finance' | 'students' | 'staff';
  icon: string;
  filters: ReportFilterKey[];
  summaryCards: SummaryCardSpec[];
  columns: DataTableColumn[];
}

export const REPORTS_CATALOG: ReportDefinition[] = [
  {
    key: 'daily-closing',
    title: 'التقفيل اليومي',
    description: 'ملخص الوارد والصادر والمستحقات والالتزامات والأصول الثابتة',
    category: 'finance',
    icon: 'bi-calendar2-check',
    filters: ['dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'totalIncome', label: 'إجمالي الوارد', isCurrency: true, colorClass: 'text-success' },
      { key: 'totalExpenses', label: 'إجمالي الصادر', isCurrency: true, colorClass: 'text-danger' },
      { key: 'netCashFlow', label: 'صافي الحركة', isCurrency: true, colorClass: 'text-primary' },
      { key: 'receivables', label: 'مستحقات للسنتر', isCurrency: true, colorClass: 'text-warning' },
      { key: 'liabilities', label: 'التزامات على السنتر', isCurrency: true, colorClass: 'text-danger' },
      { key: 'fixedAssetsTotal', label: 'إجمالي الأصول الثابتة', isCurrency: true, colorClass: 'text-dark' }
    ],
    columns: [
      { key: 'date', label: 'التاريخ', type: 'date', sortable: true },
      { key: 'direction', label: 'الاتجاه', type: 'badge' },
      { key: 'sourceType', label: 'المصدر' },
      { key: 'safeName', label: 'الخزينة' },
      { key: 'amount', label: 'المبلغ', type: 'currency', sortable: true },
      { key: 'note', label: 'البيان' }
    ]
  },
  {
    key: 'debts',
    title: 'المستحقات للسنتر (المديونيات)',
    description: 'المبالغ المتبقية لدى الطلاب: مصروفات الحصص، الشهرية، الأقساط، ومتبقي الكتب',
    category: 'finance',
    icon: 'bi-cash-stack',
    filters: [],
    summaryCards: [
      { key: 'grandTotalDebts', label: 'إجمالي المستحقات', isCurrency: true, colorClass: 'text-danger' },
      { key: 'sessionTotal', label: 'متبقي الحصص', isCurrency: true, colorClass: 'text-primary' },
      { key: 'monthlyTotal', label: 'متبقي الشهري', isCurrency: true, colorClass: 'text-warning' },
      { key: 'bookTotal', label: 'متبقي الكتب', isCurrency: true, colorClass: 'text-info' }
    ],
    columns: [
      { key: 'category', label: 'البند', type: 'badge' },
      { key: 'studentName', label: 'الطالب', sortable: true },
      { key: 'phone', label: 'الهاتف' },
      { key: 'details', label: 'التفاصيل' },
      { key: 'total', label: 'الإجمالي', type: 'currency' },
      { key: 'paid', label: 'المدفوع', type: 'currency' },
      { key: 'remaining', label: 'المتبقي', type: 'currency', sortable: true }
    ]
  },
  {
    key: 'liabilities',
    title: 'التزامات السنتر (أقساط الأصول)',
    description: 'الأقساط غير المسددة للموردين مع تمييز الأقساط المتأخرة',
    category: 'finance',
    icon: 'bi-exclamation-triangle',
    filters: [],
    summaryCards: [
      { key: 'count', label: 'عدد الأقساط المستحقة', colorClass: 'text-primary' },
      { key: 'totalLiabilities', label: 'إجمالي الالتزامات', isCurrency: true, colorClass: 'text-danger' },
      { key: 'overdueTotal', label: 'متأخرات السداد', isCurrency: true, colorClass: 'text-warning' }
    ],
    columns: [
      { key: 'supplierName', label: 'المورد', sortable: true },
      { key: 'supplierPhone', label: 'هاتف المورد' },
      { key: 'assetName', label: 'الأصل' },
      { key: 'category', label: 'التصنيف' },
      { key: 'installmentNumber', label: 'القسط #', type: 'number' },
      { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date', sortable: true },
      { key: 'amount', label: 'القيمة', type: 'currency', sortable: true },
      { key: 'status', label: 'الحالة', type: 'badge' }
    ]
  },
  {
    key: 'income-statement',
    title: 'قائمة الدخل (الأرباح والخسائر)',
    description: 'مقارنة إجمالي الإيرادات بالمصروفات وصافي الربح خلال فترة',
    category: 'finance',
    icon: 'bi-graph-up',
    filters: ['dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'totalRevenues', label: 'إجمالي الإيرادات', isCurrency: true, colorClass: 'text-success' },
      { key: 'totalExpenses', label: 'إجمالي المصروفات', isCurrency: true, colorClass: 'text-danger' },
      { key: 'netProfit', label: 'صافي الربح / الخسارة', isCurrency: true, colorClass: 'text-primary' }
    ],
    columns: [
      { key: 'type', label: 'النوع', type: 'badge' },
      { key: 'sourceType', label: 'البند / المصدر', sortable: true },
      { key: 'count', label: 'عدد الحركات', type: 'number' },
      { key: 'amount', label: 'الإجمالي', type: 'currency', sortable: true }
    ]
  },
  {
    key: 'safe-movement',
    title: 'حركة الخزائن',
    description: 'تفصيل المقبوضات والمدفوعات حسب الخزينة ونوع المصدر',
    category: 'finance',
    icon: 'bi-safe2',
    filters: ['dateFrom', 'dateTo', 'cashId', 'sourceType'],
    summaryCards: [
      { key: 'totalIn', label: 'إجمالي الوارد', isCurrency: true, colorClass: 'text-success' },
      { key: 'totalOut', label: 'إجمالي الصادر', isCurrency: true, colorClass: 'text-danger' },
      { key: 'netMovement', label: 'الصافي', isCurrency: true, colorClass: 'text-primary' },
      { key: 'count', label: 'عدد الحركات', colorClass: 'text-dark' }
    ],
    columns: [
      { key: 'date', label: 'التاريخ', type: 'date', sortable: true },
      { key: 'safeName', label: 'الخزينة' },
      { key: 'direction', label: 'الاتجاه', type: 'badge' },
      { key: 'sourceType', label: 'المصدر' },
      { key: 'amount', label: 'المبلغ', type: 'currency', sortable: true },
      { key: 'userName', label: 'المستخدم' },
      { key: 'note', label: 'البيان' }
    ]
  },
  {
    key: 'income-expenses',
    title: 'دفتر الإيرادات والمصروفات التراكمي',
    description: 'كشف حساب زمني يوضح الوارد والصادر والرصيد التراكمي الجاري',
    category: 'finance',
    icon: 'bi-journal-bookmark',
    filters: ['dateFrom', 'dateTo', 'cashId'],
    summaryCards: [
      { key: 'totalIn', label: 'إجمالي الوارد', isCurrency: true, colorClass: 'text-success' },
      { key: 'totalOut', label: 'إجمالي الصادر', isCurrency: true, colorClass: 'text-danger' },
      { key: 'closingBalance', label: 'الرصيد الختامي', isCurrency: true, colorClass: 'text-primary' }
    ],
    columns: [
      { key: 'date', label: 'التاريخ', type: 'date', sortable: true },
      { key: 'safeName', label: 'الخزينة' },
      { key: 'sourceType', label: 'المصدر' },
      { key: 'note', label: 'البيان' },
      { key: 'inAmount', label: 'وارد', type: 'currency' },
      { key: 'outAmount', label: 'صادر', type: 'currency' },
      { key: 'runningBalance', label: 'الرصيد الجاري', type: 'currency' }
    ]
  },
  {
    key: 'group-attendance',
    title: 'حضور المجموعة وحالة الواتساب',
    description: 'مصفوفة حضور وغياب طلاب المجموعة مع حالة إرسال إشعارات الواتساب',
    category: 'students',
    icon: 'bi-clipboard2-check',
    filters: ['groupId', 'dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'studentsCount', label: 'عدد الطلاب', colorClass: 'text-primary' },
      { key: 'totalSessions', label: 'عدد الحصص', colorClass: 'text-info' },
      { key: 'totalPresent', label: 'إجمالي مرات الحضور', colorClass: 'text-success' }
    ],
    columns: [
      { key: 'studentName', label: 'الطالب', sortable: true },
      { key: 'barcode', label: 'الباركود' },
      { key: 'phone', label: 'الهاتف' },
      { key: 'presentCount', label: 'حضور', type: 'number', sortable: true },
      { key: 'absentCount', label: 'غياب', type: 'number', sortable: true },
      { key: 'attendanceRate', label: 'النسبة' },
      { key: 'waStatus', label: 'حالة الواتساب', type: 'badge' }
    ]
  },
  {
    key: 'group-students',
    title: 'كشف طلاب المجموعة',
    description: 'قائمة طلاب المجموعة مع نوع الدفع وأرقام هواتف الطلاب وأولياء الأمور',
    category: 'students',
    icon: 'bi-people',
    filters: ['groupId'],
    summaryCards: [
      { key: 'totalStudents', label: 'إجمالي الطلاب', colorClass: 'text-primary' },
      { key: 'fullCount', label: 'دفع كامل', colorClass: 'text-success' },
      { key: 'partialCount', label: 'دفع جزئي', colorClass: 'text-warning' },
      { key: 'exemptCount', label: 'معفى', colorClass: 'text-info' }
    ],
    columns: [
      { key: 'name', label: 'اسم الطالب', sortable: true },
      { key: 'barcode', label: 'الباركود' },
      { key: 'stageSection', label: 'المرحلة / الصف' },
      { key: 'phone1', label: 'هاتف الطالب' },
      { key: 'phone2', label: 'هاتف ولي الأمر' },
      { key: 'payType', label: 'نوع الدفع', type: 'badge' },
      { key: 'paidPart', label: 'الجزء المدفوع', type: 'currency' }
    ]
  },
  {
    key: 'student-attendance',
    title: 'سجل حضور طالب',
    description: 'تقرير تفصيلي بحصص حضور طالب واحد خلال فترة محددة',
    category: 'students',
    icon: 'bi-person-check',
    filters: ['studentId', 'dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'count', label: 'إجمالي أيام الحضور', colorClass: 'text-success' }
    ],
    columns: [
      { key: 'sessionDate', label: 'تاريخ الحصة', sortable: true },
      { key: 'groupName', label: 'المجموعة' },
      { key: 'time', label: 'وقت التسجيل' },
      { key: 'status', label: 'الحالة', type: 'badge' }
    ]
  },
  {
    key: 'unpaid-students',
    title: 'الطلاب غير المسددين',
    description: 'حصر الطلاب المتأخرين عن سداد المصروفات الشهرية أو مصروفات الحصة',
    category: 'students',
    icon: 'bi-person-x',
    filters: ['groupId', 'month', 'year', 'sessionDate'],
    summaryCards: [
      { key: 'count', label: 'عدد غير المسددين', colorClass: 'text-danger' },
      { key: 'totalDue', label: 'إجمالي المبالغ غير المسددة', isCurrency: true, colorClass: 'text-danger' }
    ],
    columns: [
      { key: 'studentName', label: 'الطالب', sortable: true },
      { key: 'barcode', label: 'الباركود' },
      { key: 'phone', label: 'الهاتف' },
      { key: 'groupName', label: 'المجموعة' },
      { key: 'payMode', label: 'النظام' },
      { key: 'required', label: 'المطلوب', type: 'currency' },
      { key: 'paid', label: 'المدفوع', type: 'currency' },
      { key: 'remaining', label: 'المتبقي', type: 'currency', sortable: true }
    ]
  },
  {
    key: 'paid-students',
    title: 'الطلاب المسددون',
    description: 'كشف الإيصالات والطلاب المسددين خلال شهر وسنة محددين',
    category: 'students',
    icon: 'bi-patch-check',
    filters: ['groupId', 'month', 'year'],
    summaryCards: [
      { key: 'count', label: 'عدد الإيصالات', colorClass: 'text-primary' },
      { key: 'totalPaid', label: 'إجمالي المحصّل', isCurrency: true, colorClass: 'text-success' }
    ],
    columns: [
      { key: 'receiptNumber', label: 'رقم الإيصال' },
      { key: 'studentName', label: 'الطالب', sortable: true },
      { key: 'groupName', label: 'المجموعة' },
      { key: 'net', label: 'الصافي', type: 'currency' },
      { key: 'paid', label: 'المدفوع', type: 'currency', sortable: true },
      { key: 'remaining', label: 'المتبقي', type: 'currency' },
      { key: 'safeName', label: 'الخزينة' },
      { key: 'date', label: 'التاريخ', type: 'date' }
    ]
  },
  {
    key: 'teacher-classes',
    title: 'حصص المدرسين',
    description: 'عدد الحصص المنعقدة لكل مدرس وإجمالي الحضور خلال الفترة',
    category: 'staff',
    icon: 'bi-easel',
    filters: ['teacherId', 'dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'totalSessions', label: 'إجمالي الحصص المنعقدة', colorClass: 'text-primary' },
      { key: 'totalAttendance', label: 'إجمالي الحضور', colorClass: 'text-success' }
    ],
    columns: [
      { key: 'sessionDate', label: 'تاريخ الحصة', sortable: true },
      { key: 'teacherName', label: 'المدرس', sortable: true },
      { key: 'groupName', label: 'المجموعة' },
      { key: 'presentCount', label: 'عدد الحضور', type: 'number', sortable: true }
    ]
  },
  {
    key: 'teacher-dues',
    title: 'ملخص مستحقات المدرسين',
    description: 'إجمالي التحصيل ونصيب كل مدرس ونصيب السنتر خلال فترة',
    category: 'staff',
    icon: 'bi-calculator',
    filters: ['teacherId', 'dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'totalCollected', label: 'إجمالي المحصّل', isCurrency: true, colorClass: 'text-dark' },
      { key: 'totalTeacherShare', label: 'إجمالي نصيب المدرسين', isCurrency: true, colorClass: 'text-primary' },
      { key: 'totalCenterShare', label: 'إجمالي نصيب السنتر', isCurrency: true, colorClass: 'text-success' }
    ],
    columns: [
      { key: 'teacherName', label: 'المدرس', sortable: true },
      { key: 'phone', label: 'الهاتف' },
      { key: 'payType', label: 'نظام المحاسبة', type: 'badge' },
      { key: 'collected', label: 'المحصّل', type: 'currency', sortable: true },
      { key: 'teacherShare', label: 'نصيب المدرس', type: 'currency', sortable: true },
      { key: 'centerShare', label: 'نصيب السنتر', type: 'currency', sortable: true }
    ]
  },
  {
    key: 'hall-rent',
    title: 'تقرير إيجار وحجوزات القاعات',
    description: 'تفصيل حجوزات القاعات وإجمالي عائد الإيجار خلال فترة',
    category: 'staff',
    icon: 'bi-door-open',
    filters: ['hallId', 'dateFrom', 'dateTo'],
    summaryCards: [
      { key: 'bookingsCount', label: 'عدد الحجوزات', colorClass: 'text-primary' },
      { key: 'totalRent', label: 'إجمالي إيجار القاعات', isCurrency: true, colorClass: 'text-success' }
    ],
    columns: [
      { key: 'date', label: 'التاريخ', type: 'date', sortable: true },
      { key: 'hallName', label: 'القاعة', sortable: true },
      { key: 'timeRange', label: 'الوقت' },
      { key: 'groupName', label: 'المجموعة' },
      { key: 'totalCost', label: 'التكلفة', type: 'currency', sortable: true },
      { key: 'notes', label: 'ملاحظات' }
    ]
  },
  {
    key: 'employee-salaries',
    title: 'تقرير رواتب الموظفين',
    description: 'كشف الرواتب المصروفة خلال الشهر شاملاً الأساسي والخصومات والحوافز',
    category: 'staff',
    icon: 'bi-wallet2',
    filters: ['month', 'year'],
    summaryCards: [
      { key: 'paidCount', label: 'عدد الرواتب المصروفة', colorClass: 'text-primary' },
      { key: 'totalBase', label: 'إجمالي الأساسي', isCurrency: true, colorClass: 'text-dark' },
      { key: 'totalDeductions', label: 'إجمالي الخصومات', isCurrency: true, colorClass: 'text-warning' },
      { key: 'totalNetPaid', label: 'إجمالي الصافي المصروف', isCurrency: true, colorClass: 'text-danger' }
    ],
    columns: [
      { key: 'employeeName', label: 'الموظف', sortable: true },
      { key: 'jobName', label: 'الوظيفة' },
      { key: 'payDate', label: 'تاريخ الصرف', type: 'date' },
      { key: 'baseSalary', label: 'الأساسي', type: 'currency' },
      { key: 'deductions', label: 'الخصومات', type: 'currency' },
      { key: 'bonus', label: 'الحوافز', type: 'currency' },
      { key: 'netPaid', label: 'الصافي', type: 'currency', sortable: true },
      { key: 'safeName', label: 'الخزينة' }
    ]
  }
];
