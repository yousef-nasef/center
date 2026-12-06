import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-academic',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>المراحل والصفوف والمواد</h2>
          <p>الخطوة 2: تنظيم المراحل الدراسية والصفوف والمواد التعليمية.</p>
        </div>
      </div>

      <div class="grid-2">
        <!-- Stages -->
        <div class="card">
          <h3 style="margin-top: 0">المراحل الدراسية</h3>
          <form class="form-grid" (ngSubmit)="addStage()" style="margin-bottom: 14px">
            <div class="field">
              <label>اسم المرحلة</label>
              <input [(ngModel)]="stageName" name="stageName" placeholder="المرحلة الثانوية" required />
            </div>
            <button class="btn btn-primary" type="submit">إضافة مرحلة</button>
          </form>
          <table>
            <thead>
              <tr><th>المرحلة</th><th>إجراء</th></tr>
            </thead>
            <tbody>
              @for (s of stages(); track s._id) {
                <tr>
                  <td>{{ s.name }}</td>
                  <td><button class="btn btn-danger" type="button" (click)="deleteStage(s._id)">حذف</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <!-- Grades -->
        <div class="card">
          <h3 style="margin-top: 0">الصفوف الدراسية</h3>
          <form class="form-grid" (ngSubmit)="addGrade()" style="margin-bottom: 14px">
            <div class="field">
              <label>اسم الصف</label>
              <input [(ngModel)]="gradeForm.name" name="gradeName" placeholder="الصف الثالث الثانوي" required />
            </div>
            <div class="field">
              <label>المرحلة</label>
              <select [(ngModel)]="gradeForm.stage" name="gradeStage" required>
                <option value="">اختر المرحلة</option>
                @for (s of stages(); track s._id) {
                  <option [value]="s._id">{{ s.name }}</option>
                }
              </select>
            </div>
            <button class="btn btn-primary" type="submit">إضافة صف</button>
          </form>
          <table>
            <thead>
              <tr><th>الصف</th><th>المرحلة</th><th>إجراء</th></tr>
            </thead>
            <tbody>
              @for (g of grades(); track g._id) {
                <tr>
                  <td>{{ g.name }}</td>
                  <td>{{ g.stage?.name }}</td>
                  <td><button class="btn btn-danger" type="button" (click)="deleteGrade(g._id)">حذف</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Subjects -->
      <div class="card">
        <h3 style="margin-top: 0">المواد الدراسية</h3>
        <form class="form-grid" (ngSubmit)="addSubject()" style="margin-bottom: 14px">
          <div class="field">
            <label>اسم المادة</label>
            <input [(ngModel)]="subjectForm.name" name="subjectName" placeholder="الفيزياء" required />
          </div>
          <div class="field">
            <label>الكود</label>
            <input [(ngModel)]="subjectForm.code" name="subjectCode" placeholder="PHY-3" />
          </div>
          <div class="field">
            <label>الصف الدراسي</label>
            <select [(ngModel)]="subjectForm.grade" name="subjectGrade" required>
              <option value="">اختر الصف</option>
              @for (g of grades(); track g._id) {
                <option [value]="g._id">{{ g.name }}</option>
              }
            </select>
          </div>
          <button class="btn btn-primary" type="submit">إضافة مادة</button>
        </form>
        <table>
          <thead>
            <tr><th>المادة</th><th>الكود</th><th>الصف</th><th>إجراء</th></tr>
          </thead>
          <tbody>
            @for (sub of subjects(); track sub._id) {
              <tr>
                <td>{{ sub.name }}</td>
                <td><span class="badge badge-primary">{{ sub.code || '-' }}</span></td>
                <td>{{ sub.grade?.name }}</td>
                <td><button class="btn btn-danger" type="button" (click)="deleteSubject(sub._id)">حذف</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AcademicComponent implements OnInit {
  private api = inject(ApiService);
  stages = signal<any[]>([]);
  grades = signal<any[]>([]);
  subjects = signal<any[]>([]);

  stageName = '';
  gradeForm = { name: '', stage: '' };
  subjectForm = { name: '', code: '', grade: '' };

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.api.getStages().subscribe((d) => this.stages.set(d));
    this.api.getGrades().subscribe((d) => this.grades.set(d));
    this.api.getSubjects().subscribe((d) => this.subjects.set(d));
  }

  addStage() {
    if (!this.stageName) return;
    this.api.createStage({ name: this.stageName }).subscribe(() => {
      this.stageName = '';
      this.loadAll();
    });
  }
  deleteStage(id: string) {
    this.api.deleteStage(id).subscribe(() => this.loadAll());
  }

  addGrade() {
    if (!this.gradeForm.name || !this.gradeForm.stage) return;
    this.api.createGrade(this.gradeForm).subscribe(() => {
      this.gradeForm = { name: '', stage: '' };
      this.loadAll();
    });
  }
  deleteGrade(id: string) {
    this.api.deleteGrade(id).subscribe(() => this.loadAll());
  }

  addSubject() {
    if (!this.subjectForm.name || !this.subjectForm.grade) return;
    this.api.createSubject(this.subjectForm).subscribe(() => {
      this.subjectForm = { name: '', code: '', grade: '' };
      this.loadAll();
    });
  }
  deleteSubject(id: string) {
    this.api.deleteSubject(id).subscribe(() => this.loadAll());
  }
}
