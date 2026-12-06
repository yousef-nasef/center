import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell.component';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { CompanySettingsComponent } from './pages/setup/company-settings/company-settings.component';
import { HallsComponent } from './pages/setup/halls/halls.component';
import { HallBookingsComponent } from './pages/setup/hall-bookings/hall-bookings.component';
import { CenterComponent } from './pages/center/center.component';
import { AcademicComponent } from './pages/academic/academic.component';
import { TeachersGroupsComponent } from './pages/teachers-groups/teachers-groups.component';
import { StudentsComponent } from './pages/students/students.component';
import { AttendanceComponent } from './pages/attendance/attendance.component';
import { FinanceComponent } from './pages/finance/finance.component';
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
      // Existing scaffolding routes
      { path: 'center', component: CenterComponent },
      { path: 'academic', component: AcademicComponent },
      { path: 'teachers-groups', component: TeachersGroupsComponent },
      { path: 'students', component: StudentsComponent },
      { path: 'attendance', component: AttendanceComponent },
      { path: 'finance', component: FinanceComponent }
    ]
  },
  { path: '**', redirectTo: '' }
];
