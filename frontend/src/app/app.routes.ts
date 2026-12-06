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
