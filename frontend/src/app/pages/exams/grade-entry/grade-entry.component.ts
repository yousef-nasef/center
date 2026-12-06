import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ExamsService, ExamRecord, ExamGradeRow } from '../../../core/services/exams.service';
import { AcademicService } from '../../../core/services/academic.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { Group, Section } from '../../../core/models/api.models';

@Component({
  selector: 'app-grade-entry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>رصد الدرجات (إدخال جماعي)</h2>
        <p>اختر الصف والشهر والامتحان والمجموعة لرصد درجات الطلاب دفعة واحدة مع احتساب النجاح تلقائياً</p>
      </div>
      @if (selectedExam && rows.length > 0) {
        <button type="button" class="btn btn-success btn-sm no-print" [disabled]="saving" (click)="saveAll()">
          <i class="bi bi-check2-all ms-1"></i>
          {{ saving ? 'جاري الحفظ...' : 'حفظ جميع الدرجات' }}
        </button>
      }
    </div>

    <!-- Filters Card -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">الصف / القسم</label>
          <select class="form-select form-select-sm" [(ngModel)]="sectionId" (ngModelChange)="onFilterChange()">
            <option value="">-- كل الصفوف --</option>
            @for (s of sections; track s._id) {
              <option [value]="s._id">{{ sectionLabel(s) }}</option>
            }
          </select>
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">الشهر</label>
          <select class="form-select form-select-sm" [(ngModel)]="month" (ngModelChange)="onFilterChange()">
            <option value="">الكل</option>
            @for (m of months; track m) {
              <option [value]="m">شهر {{ m }}</option>
            }
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label small text-muted mb-1">الامتحان <span class="text-danger">*</span></label>
          <select class="form-select form-select-sm" [(ngModel)]="examId" (ngModelChange)="loadGrades()">
            <option value="">-- اختر الامتحان --</option>
            @for (ex of exams; track ex._id) {
              <option [value]="ex._id">{{ ex.name }} (شهر {{ ex.month }} | العظمى: {{ ex.maxMark }})</option>
            }
          </select>
        </div>
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">المجموعة (اختياري)</label>
          <select class="form-select form-select-sm" [(ngModel)]="groupId" (ngModelChange)="loadGrades()">
            <option value="">-- كل طلاب الصف --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>
      </div>
    </div>

    @if (selectedExam) {
      <div class="cl-card p-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
          <div>
            <h5 class="mb-0 fw-bold">{{ selectedExam.name }}</h5>
            <div class="small text-muted">
              الدرجة العظمى: <strong>{{ selectedExam.maxMark }}</strong> |
              درجة النجاح: <strong>{{ selectedExam.passMark }}</strong> |
              عدد الطلاب: <strong>{{ rows.length }}</strong>
            </div>
          </div>
          <div class="d-flex gap-2 align-items-center">
            <span class="badge bg-success-subtle text-success px-3 py-2">ناجح: {{ livePassedCount }}</span>
            <span class="badge bg-danger-subtle text-danger px-3 py-2">راسب: {{ liveFailedCount }}</span>
          </div>
        </div>

        @if (loading) {
          <div class="text-center py-5 text-muted">جاري تحميل كشف الطلاب...</div>
        } @else if (rows.length === 0) {
          <div class="text-center py-5 text-muted">لا يوجد طلاب نشطون في هذا الصف / المجموعة</div>
        } @else {
          <div class="table-responsive">
            <table class="table table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th style="width: 50px">#</th>
                  <th>اسم الطالب</th>
                  <th>الباركود</th>
                  <th style="width: 150px">الدرجة (من {{ selectedExam.maxMark }})</th>
                  <th style="width: 110px">النسبة</th>
                  <th style="width: 110px">التقدير</th>
                  <th>ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows; track row.studentId; let i = $index) {
                  <tr>
                    <td class="text-muted">{{ i + 1 }}</td>
                    <td class="fw-semibold">{{ row.studentName }}</td>
                    <td><span class="badge bg-light text-dark border">{{ row.barcode }}</span></td>
                    <td>
                      <input
                        type="number"
                        class="form-control form-control-sm"
                        [(ngModel)]="row.mark"
                        [min]="0"
                        [max]="selectedExam.maxMark"
                        placeholder="—"
                      />
                    </td>
                    <td>
                      @if (row.mark !== null && row.mark !== undefined && $any(row.mark) !== '') {
                        <span class="fw-semibold">{{ calcPercent(row.mark) }}%</span>
                      } @else {
                        <span class="text-muted">—</span>
                      }
                    </td>
                    <td>
                      @if (row.mark !== null && row.mark !== undefined && $any(row.mark) !== '') {
                        @if (row.mark >= selectedExam.passMark) {
                          <span class="badge bg-success-subtle text-success">ناجح</span>
                        } @else {
                          <span class="badge bg-danger-subtle text-danger">راسب</span>
                        }
                      } @else {
                        <span class="badge bg-secondary-subtle text-secondary">لم يُرصد</span>
                      }
                    </td>
                    <td>
                      <input
                        type="text"
                        class="form-control form-control-sm"
                        [(ngModel)]="row.notes"
                        placeholder="ملاحظة..."
                      />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="d-flex justify-content-end mt-3 no-print">
            <button type="button" class="btn btn-success" [disabled]="saving" (click)="saveAll()">
              <i class="bi bi-check2-all ms-1"></i>
              {{ saving ? 'جاري الحفظ...' : 'حفظ جميع الدرجات' }}
            </button>
          </div>
        }
      </div>
    } @else {
      <div class="cl-card p-5 text-center text-muted">
        <i class="bi bi-journal-text fs-1 d-block mb-2 text-primary"></i>
        اختر امتحاناً من الأعلى لعرض كشف الطلاب والبدء في رصد الدرجات.
      </div>
    }
  `
})
export class GradeEntryComponent implements OnInit {
  private readonly examsService = inject(ExamsService);
  private readonly academicService = inject(AcademicService);
  private readonly teachersService = inject(TeachersService);
  private readonly route = inject(ActivatedRoute);
  private readonly alert = inject(AlertService);

  readonly months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  sections: Section[] = [];
  groups: Group[] = [];
  exams: ExamRecord[] = [];

  sectionId = '';
  month = '';
  examId = '';
  groupId = '';

  selectedExam: ExamRecord | null = null;
  rows: ExamGradeRow[] = [];
  loading = false;
  saving = false;

  get livePassedCount(): number {
    if (!this.selectedExam) return 0;
    return this.rows.filter(
      (r) => r.mark !== null && r.mark !== undefined && (r.mark as any) !== '' && Number(r.mark) >= this.selectedExam!.passMark
    ).length;
  }

  get liveFailedCount(): number {
    if (!this.selectedExam) return 0;
    return this.rows.filter(
      (r) => r.mark !== null && r.mark !== undefined && (r.mark as any) !== '' && Number(r.mark) < this.selectedExam!.passMark
    ).length;
  }

  ngOnInit(): void {
    this.academicService.getSections({ limit: 'all' }).subscribe({ next: (r) => (this.sections = r.data || []) });
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });

    const preselectedExamId = this.route.snapshot.queryParamMap.get('examId') || '';
    this.examsService.getExams().subscribe({
      next: (r) => {
        this.exams = r.data || [];
        if (preselectedExamId) {
          this.examId = preselectedExamId;
          this.loadGrades();
        }
      }
    });
  }

  sectionLabel(s: Section): string {
    const stageName = typeof s.stageId === 'object' && s.stageId ? s.stageId.name : '';
    return stageName ? `${stageName} - ${s.name}` : s.name;
  }

  onFilterChange(): void {
    this.examsService.getExams({ sectionId: this.sectionId, month: this.month }).subscribe({
      next: (r) => {
        this.exams = r.data || [];
        if (!this.exams.some((e) => e._id === this.examId)) {
          this.examId = '';
          this.selectedExam = null;
          this.rows = [];
        }
      }
    });
  }

  loadGrades(): void {
    if (!this.examId) {
      this.selectedExam = null;
      this.rows = [];
      return;
    }
    this.loading = true;
    this.examsService.getExamGrades(this.examId, this.groupId).subscribe({
      next: (res) => {
        this.selectedExam = res.data.exam;
        this.rows = res.data.rows || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل كشف الدرجات');
      }
    });
  }

  calcPercent(mark: number): number {
    if (!this.selectedExam || !this.selectedExam.maxMark) return 0;
    return Number(((Number(mark) / this.selectedExam.maxMark) * 100).toFixed(1));
  }

  saveAll(): void {
    if (!this.examId) return;
    this.saving = true;
    this.examsService
      .saveBulkGrades(this.examId, {
        groupId: this.groupId || null,
        grades: this.rows.map((r) => ({
          studentId: r.studentId,
          groupId: this.groupId || r.groupId || null,
          mark: r.mark,
          notes: r.notes
        }))
      })
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.alert.toastSuccess(res.message || 'تم حفظ الدرجات بنجاح');
          this.loadGrades();
        },
        error: (err) => {
          this.saving = false;
          this.alert.error(err?.error?.message || 'تعذر حفظ الدرجات');
        }
      });
  }
}
