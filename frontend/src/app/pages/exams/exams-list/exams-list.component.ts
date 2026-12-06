import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ExamsService, ExamRecord, ExamStats } from '../../../core/services/exams.service';
import { AcademicService } from '../../../core/services/academic.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, Section } from '../../../core/models/api.models';

@Component({
  selector: 'app-exams-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الامتحانات</h2>
        <p>إدارة الامتحانات الشهرية للصفوف والأقسام (إضافة مفردة أو مجمّعة) ومتابعة نسب النجاح</p>
      </div>
      <div class="d-flex flex-wrap gap-2 no-print">
        <select class="form-select form-select-sm" style="width: 170px" [(ngModel)]="sectionFilter" (ngModelChange)="loadExams()">
          <option value="">كل الصفوف / الأقسام</option>
          @for (s of sections; track s._id) {
            <option [value]="s._id">{{ sectionLabel(s) }}</option>
          }
        </select>
        <select class="form-select form-select-sm" style="width: 120px" [(ngModel)]="monthFilter" (ngModelChange)="loadExams()">
          <option value="">كل الشهور</option>
          @for (m of months; track m) {
            <option [value]="m">شهر {{ m }}</option>
          }
        </select>
        <button type="button" class="btn btn-outline-primary btn-sm" (click)="openBulkModal()">
          <i class="bi bi-list-check ms-1"></i>
          إضافة مجمّعة
        </button>
        <button type="button" class="btn btn-primary btn-sm" (click)="openAdd()">
          <i class="bi bi-plus-circle ms-1"></i>
          إضافة امتحان
        </button>
      </div>
    </div>

    <!-- Stat Cards -->
    <div class="row g-3 mb-3">
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي الامتحانات</div>
          <div class="fs-4 fw-bold text-primary">{{ stats?.totalExams || 0 }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي الدرجات المرصودة</div>
          <div class="fs-4 fw-bold text-dark">{{ stats?.totalGrades || 0 }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">نسبة النجاح العامة</div>
          <div class="fs-4 fw-bold text-success">{{ stats?.passRate || 0 }}%</div>
          <div class="small text-muted">ناجح: {{ stats?.passedCount || 0 }} | راسب: {{ stats?.failedCount || 0 }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">متوسط الدرجات</div>
          <div class="fs-4 fw-bold text-info">{{ stats?.avgPercent || 0 }}%</div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الامتحان أو الصف..."
      emptyMessage="لا توجد امتحانات مسجلة"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-flex gap-1 justify-content-center">
        <a
          class="btn btn-sm btn-outline-success"
          [routerLink]="['/exams/grades']"
          [queryParams]="{ examId: row._raw._id }"
          title="رصد الدرجات"
        >
          <i class="bi bi-pencil-square"></i>
        </a>
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEdit(row._raw)" title="تعديل">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(row._raw)" title="حذف">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <!-- Single Exam Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل امتحان' : 'إضافة امتحان جديد'"
      icon="bi-journal-check text-primary"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">اسم الامتحان <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" placeholder="مثال: اختبار الشهر الأول - جبر" />
        </div>
        <div class="col-md-6">
          <label class="form-label">الصف / القسم <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="form.sectionId">
            <option value="">-- اختر الصف --</option>
            @for (s of sections; track s._id) {
              <option [value]="s._id">{{ sectionLabel(s) }}</option>
            }
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">الشهر <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="form.month">
            @for (m of months; track m) {
              <option [ngValue]="m">شهر {{ m }}</option>
            }
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">الدرجة العظمى <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="form.maxMark" min="1" />
        </div>
        <div class="col-md-6">
          <label class="form-label">درجة النجاح <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="form.passMark" min="0" />
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : (editingId ? 'حفظ التعديلات' : 'إضافة الامتحان') }}
        </button>
      </div>
    </app-modal>

    <!-- Bulk Add Modal -->
    <app-modal
      [isOpen]="bulkModalOpen"
      title="إضافة مجمّعة للامتحانات"
      icon="bi-list-check text-primary"
      size="lg"
      (close)="bulkModalOpen = false"
    >
      <div class="row g-3 mb-3">
        <div class="col-md-7">
          <label class="form-label">الصف / القسم <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="bulkForm.sectionId">
            <option value="">-- اختر الصف --</option>
            @for (s of sections; track s._id) {
              <option [value]="s._id">{{ sectionLabel(s) }}</option>
            }
          </select>
        </div>
        <div class="col-md-5">
          <label class="form-label">الشهر <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="bulkForm.month">
            @for (m of months; track m) {
              <option [ngValue]="m">شهر {{ m }}</option>
            }
          </select>
        </div>
      </div>

      <div class="d-flex justify-content-between align-items-center mb-2">
        <span class="fw-semibold small">قائمة الامتحانات</span>
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="addBulkRow()">
          <i class="bi bi-plus"></i>
          إضافة صف
        </button>
      </div>

      <div class="table-responsive">
        <table class="table table-sm table-bordered align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>اسم الامتحان</th>
              <th style="width: 120px">العظمى</th>
              <th style="width: 120px">النجاح</th>
              <th style="width: 50px"></th>
            </tr>
          </thead>
          <tbody>
            @for (row of bulkForm.exams; track $index; let i = $index) {
              <tr>
                <td>
                  <input type="text" class="form-control form-control-sm" [(ngModel)]="row.name" placeholder="اسم الامتحان..." />
                </td>
                <td>
                  <input type="number" class="form-control form-control-sm" [(ngModel)]="row.maxMark" min="1" />
                </td>
                <td>
                  <input type="number" class="form-control form-control-sm" [(ngModel)]="row.passMark" min="0" />
                </td>
                <td class="text-center">
                  <button
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    [disabled]="bulkForm.exams.length <= 1"
                    (click)="removeBulkRow(i)"
                  >
                    <i class="bi bi-x"></i>
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="bulkModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="saveBulk()">
          {{ saving ? 'جاري الحفظ...' : 'حفظ جميع الامتحانات' }}
        </button>
      </div>
    </app-modal>
  `
})
export class ExamsListComponent implements OnInit {
  private readonly examsService = inject(ExamsService);
  private readonly academicService = inject(AcademicService);
  private readonly alert = inject(AlertService);

  readonly months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم الامتحان', sortable: true },
    { key: 'sectionName', label: 'الصف / القسم', sortable: true },
    { key: 'monthLabel', label: 'الشهر', type: 'badge' },
    { key: 'maxMark', label: 'العظمى', type: 'number', sortable: true },
    { key: 'passMark', label: 'النجاح', type: 'number' },
    { key: 'gradedCount', label: 'تم رصدهم', type: 'number' },
    { key: 'passedCount', label: 'الناجحون', type: 'number' },
    { key: 'avgMark', label: 'متوسط الدرجة', type: 'number' }
  ];

  stats: ExamStats | null = null;
  sections: Section[] = [];
  exams: ExamRecord[] = [];
  tableRows: any[] = [];

  sectionFilter = '';
  monthFilter = '';
  loading = false;
  saving = false;

  modalOpen = false;
  editingId: string | null = null;
  form: any = {};

  bulkModalOpen = false;
  bulkForm = {
    sectionId: '',
    month: new Date().getMonth() + 1,
    exams: [{ name: '', maxMark: 100, passMark: 50 }]
  };

  ngOnInit(): void {
    this.academicService.getSections({ limit: 'all' }).subscribe({
      next: (r) => (this.sections = r.data || [])
    });
    this.loadAll();
  }

  sectionLabel(s: Section): string {
    const stageName = typeof s.stageId === 'object' && s.stageId ? s.stageId.name : '';
    return stageName ? `${stageName} - ${s.name}` : s.name;
  }

  loadAll(): void {
    this.examsService.getStats().subscribe({ next: (r) => (this.stats = r.data) });
    this.loadExams();
  }

  loadExams(): void {
    this.loading = true;
    this.examsService
      .getExams({ sectionId: this.sectionFilter, month: this.monthFilter })
      .subscribe({
        next: (res) => {
          this.exams = res.data || [];
          this.tableRows = this.exams.map((ex) => {
            const sec = typeof ex.sectionId === 'object' && ex.sectionId ? ex.sectionId : null;
            const stageName = sec?.stageId?.name ? `${sec.stageId.name} - ` : '';
            return {
              ...ex,
              sectionName: sec ? `${stageName}${sec.name}` : '—',
              monthLabel: `شهر ${ex.month}`,
              _raw: ex
            };
          });
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل الامتحانات');
        }
      });
  }

  openAdd(): void {
    this.editingId = null;
    this.form = {
      name: '',
      sectionId: this.sectionFilter || this.sections[0]?._id || '',
      month: new Date().getMonth() + 1,
      maxMark: 100,
      passMark: 50
    };
    this.modalOpen = true;
  }

  openEdit(ex: ExamRecord): void {
    this.editingId = ex._id || null;
    this.form = {
      name: ex.name,
      sectionId: typeof ex.sectionId === 'object' && ex.sectionId ? ex.sectionId._id : ex.sectionId,
      month: ex.month,
      maxMark: ex.maxMark,
      passMark: ex.passMark
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name?.trim() || !this.form.sectionId) {
      this.alert.error('يرجى إدخال اسم الامتحان واختيار الصف');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.examsService.updateExam(this.editingId, this.form)
      : this.examsService.createExam(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الامتحان');
      }
    });
  }

  openBulkModal(): void {
    this.bulkForm = {
      sectionId: this.sectionFilter || this.sections[0]?._id || '',
      month: new Date().getMonth() + 1,
      exams: [
        { name: '', maxMark: 100, passMark: 50 },
        { name: '', maxMark: 100, passMark: 50 }
      ]
    };
    this.bulkModalOpen = true;
  }

  addBulkRow(): void {
    this.bulkForm.exams.push({ name: '', maxMark: 100, passMark: 50 });
  }

  removeBulkRow(idx: number): void {
    if (this.bulkForm.exams.length > 1) {
      this.bulkForm.exams.splice(idx, 1);
    }
  }

  saveBulk(): void {
    const validRows = this.bulkForm.exams.filter((r) => r.name.trim());
    if (!this.bulkForm.sectionId || validRows.length === 0) {
      this.alert.error('يرجى اختيار الصف وإدخال امتحان واحد على الأقل');
      return;
    }
    this.saving = true;
    this.examsService
      .createBulkExams({
        sectionId: this.bulkForm.sectionId,
        month: Number(this.bulkForm.month),
        exams: validRows
      })
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.bulkModalOpen = false;
          this.alert.toastSuccess(res.message || 'تم إضافة الامتحانات بنجاح');
          this.loadAll();
        },
        error: (err) => {
          this.saving = false;
          this.alert.error(err?.error?.message || 'تعذر الحفظ المجمّع');
        }
      });
  }

  async remove(ex: ExamRecord): Promise<void> {
    if (!ex._id) return;
    const ok = await this.alert.confirmDelete(`الامتحان "${ex.name}" وجميع درجاته`);
    if (!ok) return;
    this.examsService.deleteExam(ex._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف بنجاح');
        this.loadAll();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الامتحان')
    });
  }
}
