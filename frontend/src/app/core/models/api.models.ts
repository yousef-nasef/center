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
