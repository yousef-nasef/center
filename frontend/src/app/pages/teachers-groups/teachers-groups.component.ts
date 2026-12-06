import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-teachers-groups',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>المدرسين والمجموعات</h2>
          <p>الخطوة 3: تسجيل المدرسين وربطهم بالمواد والمجموعات والقاعات.</p>
        </div>
      </div>

      <!-- Teachers -->
      <div class="card">
        <h3 style="margin-top: 0">المدرسون</h3>
        <form class="form-grid" (ngSubmit)="addTeacher()" style="margin-bottom: 14px">
          <div class="field">
            <label>اسم المدرس</label>
            <input [(ngModel)]="teacherForm.name" name="tName" required />
          </div>
          <div class="field">
            <label>رقم الهاتف</label>
            <input [(ngModel)]="teacherForm.phone" name="tPhone" required />
          </div>
          <div class="field">
            <label>المادة</label>
            <select [(ngModel)]="teacherForm.subject" name="tSubject">
              <option value="">اختر المادة</option>
              @for (s of subjects(); track s._id) {
                <option [value]="s._id">{{ s.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>نسبة المدرس (%)</label>
            <input type="number" [(ngModel)]="teacherForm.commissionRate" name="tRate" min="0" max="100" />
          </div>
          <button class="btn btn-primary" type="submit">إضافة مدرس</button>
        </form>

        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>الاسم</th><th>الهاتف</th><th>المادة</th><th>النسبة</th><th>إجراء</th></tr>
            </thead>
            <tbody>
              @for (t of teachers(); track t._id) {
                <tr>
                  <td>{{ t.name }}</td>
                  <td>{{ t.phone }}</td>
                  <td>{{ t.subject?.name || '-' }}</td>
                  <td><span class="badge badge-primary">{{ t.commissionRate }}%</span></td>
                  <td><button class="btn btn-danger" type="button" (click)="deleteTeacher(t._id)">حذف</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Groups -->
      <div class="card">
        <h3 style="margin-top: 0">المجموعات الدراسية</h3>
        <form class="form-grid" (ngSubmit)="addGroup()" style="margin-bottom: 14px">
          <div class="field">
            <label>اسم المجموعة</label>
            <input [(ngModel)]="groupForm.name" name="gName" required />
          </div>
          <div class="field">
            <label>المدرس</label>
            <select [(ngModel)]="groupForm.teacher" name="gTeacher" required>
              <option value="">اختر المدرس</option>
              @for (t of teachers(); track t._id) {
                <option [value]="t._id">{{ t.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>المادة</label>
            <select [(ngModel)]="groupForm.subject" name="gSubject" required>
              <option value="">اختر المادة</option>
              @for (s of subjects(); track s._id) {
                <option [value]="s._id">{{ s.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>الصف</label>
            <select [(ngModel)]="groupForm.grade" name="gGrade" required>
              <option value="">اختر الصف</option>
              @for (g of grades(); track g._id) {
                <option [value]="g._id">{{ g.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>القاعة</label>
            <select [(ngModel)]="groupForm.room" name="gRoom" required>
              <option value="">اختر القاعة</option>
              @for (r of rooms(); track r._id) {
                <option [value]="r._id">{{ r.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>الأيام</label>
            <input [(ngModel)]="groupForm.scheduleDay" name="gDay" placeholder="السبت والثلاثاء" required />
          </div>
          <div class="field">
            <label>الموعد</label>
            <input [(ngModel)]="groupForm.scheduleTime" name="gTime" placeholder="04:00 م" required />
          </div>
          <div class="field">
            <label>سعر الحصة (ج.م)</label>
            <input type="number" [(ngModel)]="groupForm.sessionFee" name="gFee" min="0" required />
          </div>
          <button class="btn btn-primary" type="submit">إضافة مجموعة</button>
        </form>

        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>المجموعة</th><th>المدرس</th><th>المادة</th><th>القاعة</th><th>الموعد</th><th>سعر الحصة</th><th>إجراء</th></tr>
            </thead>
            <tbody>
              @for (g of groups(); track g._id) {
                <tr>
                  <td>{{ g.name }}</td>
                  <td>{{ g.teacher?.name }}</td>
                  <td>{{ g.subject?.name }}</td>
                  <td>{{ g.room?.name }}</td>
                  <td>{{ g.scheduleDay }} - {{ g.scheduleTime }}</td>
                  <td><strong>{{ g.sessionFee }} ج.م</strong></td>
                  <td><button class="btn btn-danger" type="button" (click)="deleteGroup(g._id)">حذف</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class TeachersGroupsComponent implements OnInit {
  private api = inject(ApiService);
  teachers = signal<any[]>([]);
  groups = signal<any[]>([]);
  subjects = signal<any[]>([]);
  grades = signal<any[]>([]);
  rooms = signal<any[]>([]);

  teacherForm = { name: '', phone: '', subject: '', commissionRate: 70 };
  groupForm = {
    name: '',
    teacher: '',
    subject: '',
    grade: '',
    room: '',
    scheduleDay: '',
    scheduleTime: '',
    sessionFee: 100
  };

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.api.getTeachers().subscribe((d) => this.teachers.set(d));
    this.api.getGroups().subscribe((d) => this.groups.set(d));
    this.api.getSubjects().subscribe((d) => this.subjects.set(d));
    this.api.getGrades().subscribe((d) => this.grades.set(d));
    this.api.getRooms().subscribe((d) => this.rooms.set(d));
  }

  addTeacher() {
    if (!this.teacherForm.name || !this.teacherForm.phone) return;
    const payload = { ...this.teacherForm, subject: this.teacherForm.subject || undefined };
    this.api.createTeacher(payload).subscribe(() => {
      this.teacherForm = { name: '', phone: '', subject: '', commissionRate: 70 };
      this.loadAll();
    });
  }
  deleteTeacher(id: string) {
    this.api.deleteTeacher(id).subscribe(() => this.loadAll());
  }

  addGroup() {
    if (!this.groupForm.name || !this.groupForm.teacher || !this.groupForm.room) return;
    this.api.createGroup(this.groupForm).subscribe(() => {
      this.groupForm = {
        name: '',
        teacher: '',
        subject: '',
        grade: '',
        room: '',
        scheduleDay: '',
        scheduleTime: '',
        sessionFee: 100
      };
      this.loadAll();
    });
  }
  deleteGroup(id: string) {
    this.api.deleteGroup(id).subscribe(() => this.loadAll());
  }
}
