export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  total: number;
}

export interface BranchInfo {
  id: string;
  name: string;
  code?: string;
}

export interface RoleInfo {
  id: string;
  _id?: string;
  name: string;
  description?: string;
  permissions: string[];
  isSystem?: boolean;
}

export interface AuthUser {
  id: string;
  _id?: string;
  name: string;
  username: string;
  active: boolean;
  roleId: string | null;
  role: RoleInfo | null;
  permissions: string[];
  branchId: string | null;
  branch: BranchInfo | null;
}

export interface LoginResponseData {
  token: string;
  user: AuthUser;
}

export interface CompanyData {
  _id?: string;
  logoUrl: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  email: string;
  facebook: string;
  receiptPrintStyle: '80mm' | '58mm' | 'A4' | 'A5';
  receiptNotes: string;
  branchId?: string;
}

export interface Hall {
  _id?: string;
  name: string;
  hallCost: number;
  studentCost: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface HallBooking {
  _id?: string;
  date: string;
  from: string;
  to: string;
  groupId?: { _id: string; name: string } | string | null;
  teacherId?: { _id: string; name: string } | string | null;
  hallId: { _id: string; name: string; hallCost?: number; studentCost?: number } | string;
  totalCost: number;
  notes?: string;
  createdBy?: { _id: string; name: string } | string | null;
  createdAt?: string;
}

export interface HallBookingPrintPayload {
  company: Partial<CompanyData>;
  branchName: string;
  printedAt: string;
  printedBy: string;
  totalCostSum: number;
  bookings: HallBooking[];
}

export interface RoadmapStep {
  step: number;
  key: string;
  title: string;
  description: string;
  route: string;
  completed: boolean;
}

export interface DashboardSummary {
  company: Partial<CompanyData>;
  branch: BranchInfo | null;
  stats: {
    totalStudents: number;
    todayIncome: number;
    todayExpenses: number;
    totalSafeBalance: number;
  };
  counts: {
    halls: number;
    hallBookings: number;
    safes: number;
    stages: number;
    grades: number;
    subjects: number;
    teachers: number;
    groups: number;
    students: number;
    todayAttendance: number;
  };
  roadmap: RoadmapStep[];
}

export interface DataTableColumn {
  key: string;
  label: string;
  sortable?: boolean;
  type?: 'text' | 'number' | 'currency' | 'date' | 'badge';
  width?: string;
}

export interface DataTableQuery {
  search: string;
  page: number;
  limit: number | 'all';
  sortBy: string;
  sortDir: 'asc' | 'desc';
}

// ============================================================
// M2: Curriculum & Books
// ============================================================

export interface Stage {
  _id?: string;
  name: string;
  createdAt?: string;
}

export interface Section {
  _id?: string;
  name: string;
  stageId: { _id: string; name: string } | string;
  createdAt?: string;
}

export interface Subject {
  _id?: string;
  name: string;
  createdAt?: string;
}

export interface Book {
  _id?: string;
  name: string;
  salePrice: number;
  qtyReceived: number;
  qtyDelivered?: number;
  availableQty?: number;
  createdAt?: string;
}

export interface BookDelivery {
  _id?: string;
  studentId: { _id: string; name: string; barcode?: string; phone?: string } | string;
  bookId: { _id: string; name: string; salePrice?: number; availableQty?: number } | string;
  price: number;
  paid: number;
  remaining: number;
  cashId: { _id: string; name: string } | string;
  notes?: string;
  deliveryDate?: string;
  createdAt?: string;
}

// ============================================================
// M3: Teachers, Jobs, Groups & Schedule
// ============================================================

export interface Job {
  _id?: string;
  name: string;
  createdAt?: string;
}

export interface Employee {
  _id?: string;
  name: string;
  phone: string;
  ssn?: string;
  address?: string;
  jobId: { _id: string; name: string } | string;
  isTeacher: boolean;
  payType: 'percentage' | 'fixed';
  salary: number;
  teacherPercent: number;
  centerPercent: number;
  createdAt?: string;
}

export interface TeacherStats {
  count: number;
  percentageCount: number;
  fixedCount: number;
  avgTeacherPercent: number;
  avgCenterPercent: number;
}

export interface TeacherDuesGroupRow {
  groupId: string;
  groupName: string;
  stageName: string;
  sectionName: string;
  subjectName: string;
  payMode: 'monthly' | 'session';
  cost: number;
  slotsCount: number;
  presentCount: number;
  collected: number;
  teacherShare: number;
  centerShare: number;
}

export interface TeacherDuesResponse {
  teacher: Employee;
  dateFrom: string;
  dateTo: string;
  summary: {
    groupsCount: number;
    totalCollected: number;
    teacherPercent: number;
    centerPercent: number;
    fixedSalary: number;
    totalDue: number;
    centerShareTotal: number;
    alreadyPaid: number;
    netDue: number;
  };
  groupBreakdown: TeacherDuesGroupRow[];
  payouts: Array<{ _id: string; amount: number; date: string; note?: string }>;
}

export interface Group {
  _id?: string;
  name: string;
  cost: number;
  stageId: { _id: string; name: string } | string;
  sectionId: { _id: string; name: string; stageId?: string } | string;
  subjectId: { _id: string; name: string } | string;
  teacherId: { _id: string; name: string; phone?: string } | string;
  payMode: 'monthly' | 'session';
  createdAt?: string;
}

export type DayOfWeek =
  | 'Saturday'
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday';

export interface ScheduleSlot {
  _id?: string;
  groupId: Group | string;
  day: DayOfWeek;
  time: string;
  hallId?: { _id: string; name: string } | string | null;
  createdAt?: string;
}

