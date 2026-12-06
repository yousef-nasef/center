import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-students',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>شؤون الطلاب والباركود</h2>
          <p>الخطوة 4: تسجيل الطلاب وإصدار أكواد الباركود / QR الخاصة بكل طالب.</p>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">تسجيل طالب جديد</h3>
        <form class="form-grid" (ngSubmit)="addStudent()">
          <div class="field">
            <label>اسم الطالب</label>
            <input [(ngModel)]="form.name" name="sName" required />
          </div>
          <div class="field">
            <label>هاتف الطالب</label>
            <input [(ngModel)]="form.phone" name="sPhone" />
          </div>
          <div class="field">
            <label>هاتف ولي الأمر</label>
            <input [(ngModel)]="form.guardianPhone" name="sGuardian" required />
          </div>
          <div class="field">
            <label>الصف الدراسي</label>
            <select [(ngModel)]="form.grade" name="sGrade" required>
              <option value="">اختر الصف</option>
              @for (g of grades(); track g._id) {
                <option [value]="g._id">{{ g.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>الباركود (اختياري - يولد تلقائياً)</label>
            <input [(ngModel)]="form.barcode" name="sBarcode" placeholder="STD-..." />
          </div>
          <button class="btn btn-primary" type="submit">حفظ الطالب</button>
        </form>
      </div>

      <div class="card">
        <div class="page-header" style="margin-bottom: 12px">
          <h3 style="margin: 0">قائمة الطلاب ({{ students().length }})</h3>
          <input
            [(ngModel)]="search"
            (ngModelChange)="loadStudents()"
            placeholder="ابحث بالاسم أو الباركود أو الهاتف..."
            style="padding: 8px 12px; border: 1px solid var(--border); border-radius: 10px; min-width: 260px"
          />
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الباركود / QR</th>
                <th>اسم الطالب</th>
                <th>الصف</th>
                <th>هاتف ولي الأمر</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (st of students(); track st._id) {
                <tr>
                  <td><span class="badge badge-primary">{{ st.barcode }}</span></td>
                  <td><strong>{{ st.name }}</strong></td>
                  <td>{{ st.grade?.name || '-' }}</td>
                  <td>{{ st.guardianPhone }}</td>
                  <td><button class="btn btn-danger" type="button" (click)="deleteStudent(st._id)">حذف</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class StudentsComponent implements OnInit {
  private api = inject(ApiService);
  students = signal<any[]>([]);
  grades = signal<any[]>([]);
  search = '';
  form = { name: '', phone: '', guardianPhone: '', grade: '', barcode: '' };

  ngOnInit() {
    this.api.getGrades().subscribe((d) => this.grades.set(d));
    this.loadStudents();
  }

  loadStudents() {
    this.api.getStudents(this.search).subscribe((d) => this.students.set(d));
  }

  addStudent() {
    if (!this.form.name || !this.form.guardianPhone || !this.form.grade) return;
    const payload: any = { ...this.form };
    if (!payload.barcode) delete payload.barcode;
    this.api.createStudent(payload).subscribe(() => {
      this.form = { name: '', phone: '', guardianPhone: '', grade: '', barcode: '' };
      this.loadStudents();
    });
  }

  deleteStudent(id: string) {
    this.api.deleteStudent(id).subscribe(() => this.loadStudents());
  }
}
