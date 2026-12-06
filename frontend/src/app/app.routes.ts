import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell.component';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { CompanySettingsComponent } from './pages/setup/company-settings/company-settings.component';
import { HallsComponent } from './pages/setup/halls/halls.component';
import { HallBookingsComponent } from './pages/setup/hall-bookings/hall-bookings.component';
import { StagesComponent } from './pages/academic/stages/stages.component';
import { SectionsComponent } from './pages/academic/sections/sections.component';
import { SubjectsComponent } from './pages/academic/subjects/subjects.component';
import { BooksComponent } from './pages/academic/books/books.component';
import { TeachersListComponent } from './pages/teachers/teachers-list/teachers-list.component';
import { GroupsListComponent } from './pages/teachers/groups-list/groups-list.component';
import { ScheduleComponent } from './pages/teachers/schedule/schedule.component';
import { TeacherDuesComponent } from './pages/teachers/teacher-dues/teacher-dues.component';
import { StudentsListComponent } from './pages/students/students-list/students-list.component';
import { BarcodeCardsComponent } from './pages/students/barcode-cards/barcode-cards.component';
import { BarcodeScannerComponent } from './pages/attendance/barcode-scanner/barcode-scanner.component';
import { SafesTransfersComponent } from './pages/finance/safes-transfers/safes-transfers.component';
import { CourseFeesComponent } from './pages/finance/course-fees/course-fees.component';
import { InstallmentsReturnsComponent } from './pages/finance/installments-returns/installments-returns.component';
import { ExpensesIncomesComponent } from './pages/finance/expenses-incomes/expenses-incomes.component';
import { SuppliersComponent } from './pages/assets/suppliers/suppliers.component';
import { AssetsListComponent } from './pages/assets/assets-list/assets-list.component';
import { AssetInstallmentsComponent } from './pages/assets/asset-installments/asset-installments.component';
import { EmployeesListComponent } from './pages/staff/employees-list/employees-list.component';
import { StaffAttendanceComponent } from './pages/staff/staff-attendance/staff-attendance.component';
import { SalariesComponent } from './pages/staff/salaries/salaries.component';
import { ExamsListComponent } from './pages/exams/exams-list/exams-list.component';
import { GradeEntryComponent } from './pages/exams/grade-entry/grade-entry.component';
import { StudentChartComponent } from './pages/exams/student-chart/student-chart.component';
import { CenterComponent } from './pages/center/center.component';
import { AcademicComponent } from './pages/academic/academic.component';
import { TeachersGroupsComponent } from './pages/teachers-groups/teachers-groups.component';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard]
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', component: DashboardComponent },
      // M1: Setup
      {
        path: 'setup/company',
        component: CompanySettingsComponent,
        data: { permission: 'setup.company.view' }
      },
      {
        path: 'setup/halls',
        component: HallsComponent,
        data: { permission: 'setup.halls.view' }
      },
      {
        path: 'setup/hall-bookings',
        component: HallBookingsComponent,
        data: { permission: 'setup.hall_bookings.view' }
      },
      // M2: Curriculum & Books
      {
        path: 'academic/stages',
        component: StagesComponent,
        data: { permission: 'academic.view' }
      },
      {
        path: 'academic/sections',
        component: SectionsComponent,
        data: { permission: 'academic.view' }
      },
      {
        path: 'academic/subjects',
        component: SubjectsComponent,
        data: { permission: 'academic.view' }
      },
      {
        path: 'academic/books',
        component: BooksComponent,
        data: { permission: 'academic.view' }
      },
      // M3: Teachers, Jobs, Groups & Schedule
      {
        path: 'teachers',
        component: TeachersListComponent,
        data: { permission: 'teachers.view' }
      },
      {
        path: 'teachers/groups',
        component: GroupsListComponent,
        data: { permission: ['groups.view', 'teachers.view'] }
      },
      {
        path: 'teachers/schedule',
        component: ScheduleComponent,
        data: { permission: ['groups.view', 'teachers.view'] }
      },
      {
        path: 'teachers/dues',
        component: TeacherDuesComponent,
        data: { permission: ['teachers.view', 'finance.view'] }
      },
      // M4: Students & Attendance
      {
        path: 'students',
        component: StudentsListComponent,
        data: { permission: 'students.view' }
      },
      {
        path: 'students/cards',
        component: BarcodeCardsComponent,
        data: { permission: 'students.view' }
      },
      {
        path: 'attendance',
        component: BarcodeScannerComponent,
        data: { permission: 'attendance.view' }
      },
      // M6: Finance & Safes
      {
        path: 'finance/safes',
        component: SafesTransfersComponent,
        data: { permission: 'finance.view' }
      },
      {
        path: 'finance/fees',
        component: CourseFeesComponent,
        data: { permission: 'finance.view' }
      },
      {
        path: 'finance/installments',
        component: InstallmentsReturnsComponent,
        data: { permission: 'finance.view' }
      },
      {
        path: 'finance/expenses',
        component: ExpensesIncomesComponent,
        data: { permission: 'finance.view' }
      },
      { path: 'finance', redirectTo: 'finance/safes', pathMatch: 'full' },
      // M7: Assets & Suppliers
      {
        path: 'assets/suppliers',
        component: SuppliersComponent,
        data: { permission: ['assets.view', 'finance.view'] }
      },
      {
        path: 'assets/list',
        component: AssetsListComponent,
        data: { permission: ['assets.view', 'finance.view'] }
      },
      {
        path: 'assets/installments',
        component: AssetInstallmentsComponent,
        data: { permission: ['assets.view', 'finance.view'] }
      },
      { path: 'assets', redirectTo: 'assets/list', pathMatch: 'full' },
      // M8: Staff & Payroll
      {
        path: 'staff/employees',
        component: EmployeesListComponent,
        data: { permission: ['staff.view', 'teachers.view'] }
      },
      {
        path: 'staff/attendance',
        component: StaffAttendanceComponent,
        data: { permission: ['staff.view', 'teachers.view'] }
      },
      {
        path: 'staff/salaries',
        component: SalariesComponent,
        data: { permission: ['staff.view', 'finance.view'] }
      },
      { path: 'staff', redirectTo: 'staff/employees', pathMatch: 'full' },
      // M9: Exams & Grades
      {
        path: 'exams/list',
        component: ExamsListComponent,
        data: { permission: 'exams.view' }
      },
      {
        path: 'exams/grades',
        component: GradeEntryComponent,
        data: { permission: 'exams.view' }
      },
      {
        path: 'exams/chart',
        component: StudentChartComponent,
        data: { permission: 'exams.view' }
      },
      { path: 'exams', redirectTo: 'exams/list', pathMatch: 'full' },
      // Legacy scaffolding routes
      { path: 'center', component: CenterComponent },
      { path: 'academic', component: AcademicComponent },
      { path: 'teachers-groups', component: TeachersGroupsComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
