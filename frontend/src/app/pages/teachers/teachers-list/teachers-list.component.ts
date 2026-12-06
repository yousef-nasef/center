import { Component, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import {
  DataTableColumn,
  DataTableQuery,
  Employee,
  Job,
  TeacherStats
} from '../../../core/models/api.models';

@Component({
  selector: 'app-teachers-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>المدرسون والوظائف</h2>
        <p>إدارة ملفات المدرسين ونسب التعامل والرواتب الثابتة والوظائف</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <button
          type="button"
          class="btn btn-outline-secondary d-inline-flex align-items-center gap-1"
          (click)="openJobsModal()"
        >
          <i class="bi bi-briefcase"></i>
          <span>إدارة الوظائف</span>
        </button>
        <button
          type="button"
          class="btn btn-primary d-inline-flex align-items-center gap-1"
          (click)="openCreate()"
        >
          <i class="bi bi-person-plus"></i>
          <span>إضافة مدرس جديد</span>
        </button>
      </div>
    </div>

    <!-- Summary Stat Cards -->
    <div class="row g-3 mb-4">
      <div class="col-12 col-md-4">
        <div class="cl-card p-3 h-100 d-flex align-items-center justify-content-between">
          <div>
            <div class="text-muted small fw-semibold">إجمالي المدرسين</div>
            <div class="fs-3 fw-bold">{{ stats.count }}</div>
            <div class="small text-muted">
              نسبة: {{ stats.percentageCount }} | راتب ثابت: {{ stats.fixedCount }}
            </div>
          </div>
          <div class="rounded-3 bg-primary-subtle text-primary p-3">
            <i class="bi bi-person-workspace fs-4"></i>
          </div>
        </div>
      </div>

      <div class="col-12 col-md-4">
        <div class="cl-card p-3 h-100 d-flex align-items-center justify-content-between">
          <div>
            <div class="text-muted small fw-semibold">متوسط نسبة المدرس</div>
            <div class="fs-3 fw-bold text-success">{{ stats.avgTeacherPercent }}%</div>
            <div class="small text-muted">للمدرسين بنظام النسبة</div>
          </div>
          <div class="rounded-3 bg-success-subtle text-success p-3">
            <i class="bi bi-percent fs-4"></i>
          </div>
        </div>
      </div>

      <div class="col-12 col-md-4">
        <div class="cl-card p-3 h-100 d-flex align-items-center justify-content-between">
          <div>
            <div class="text-muted small fw-semibold">متوسط نسبة السنتر</div>
            <div class="fs-3 fw-bold text-primary">{{ stats.avgCenterPercent }}%</div>
            <div class="small text-muted">تُحسب تلقائياً (100 - نسبة المدرس)</div>
          </div>
          <div class="rounded-3 bg-info-subtle text-info-emphasis p-3">
            <i class="bi bi-pie-chart-fill fs-4"></i>
          </div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="teachers"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [cellTemplates]="cellTemplates"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث بالاسم أو الهاتف أو الرقم القومي..."
      emptyMessage="لا يوجد مدرسون مسجلون"
      (queryChange)="onQueryChange($event)"
    ></app-data-table>

    <ng-template #payTypeTpl let-row>
      @if (row.payType === 'fixed') {
        <span class="badge bg-secondary-subtle text-secondary rounded-pill px-2">
          راتب ثابت ({{ row.salary | number }} ج.م)
        </span>
      } @else {
        <span class="badge bg-success-subtle text-success rounded-pill px-2">
          نسبة: {{ row.teacherPercent }}% / سنتر {{ row.centerPercent }}%
        </span>
      }
    </ng-template>

    <ng-template #actionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <a
          class="btn btn-sm btn-outline-success"
          title="مستحقات المدرس"
          [routerLink]="['/teachers/dues']"
          [queryParams]="{ teacherId: row._id }"
        >
          <i class="bi bi-calculator"></i>
        </a>
        <button type="button" class="btn btn-sm btn-outline-primary" title="تعديل" (click)="openEdit(row)">
          <i class="bi bi-pencil-square"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" title="حذف" (click)="remove(row)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <!-- Add / Edit Teacher Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات المدرس' : 'إضافة مدرس جديد'"
      icon="bi-person-badge text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="teacherForm" #tf="ngForm" novalidate>
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label">الاسم الكامل <span class="text-danger">*</span></label>
            <input
              type="text"
              class="form-control"
              name="name"
              [(ngModel)]="form.name"
              required
              placeholder="أ/ ..."
            />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">رقم الهاتف (11 رقم يبدأ بـ 01) <span class="text-danger">*</span></label>
            <input
              type="text"
              class="form-control"
              name="phone"
              [(ngModel)]="form.phone"
              required
              pattern="^01[0-9]{9}$"
              placeholder="01012345678"
            />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الرقم القومي (14 رقم - اختياري)</label>
            <input
              type="text"
              class="form-control"
              name="ssn"
              [(ngModel)]="form.ssn"
              pattern="^[0-9]{14}$"
              maxlength="14"
              placeholder="14 رقم"
            />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الوظيفة <span class="text-danger">*</span></label>
            <select class="form-select" name="jobId" [(ngModel)]="form.jobId" required>
              <option value="">-- اختر الوظيفة --</option>
              @for (j of jobs; track j._id) {
                <option [value]="j._id">{{ j.name }}</option>
              }
            </select>
          </div>

          <div class="col-12">
            <label class="form-label">العنوان</label>
            <input
              type="text"
              class="form-control"
              name="address"
              [(ngModel)]="form.address"
              placeholder="العنوان بالتفصيل"
            />
          </div>

          <div class="col-12 col-md-4">
            <label class="form-label">نظام الحساب</label>
            <select
              class="form-select"
              name="payType"
              [(ngModel)]="form.payType"
              (ngModelChange)="onPayTypeChange()"
            >
              <option value="percentage">بالنسبة (%)</option>
              <option value="fixed">راتب ثابت</option>
            </select>
          </div>

          @if (form.payType === 'percentage') {
            <div class="col-6 col-md-4">
              <label class="form-label">نسبة المدرس (%)</label>
              <input
                type="number"
                class="form-control"
                name="teacherPercent"
                [(ngModel)]="form.teacherPercent"
                (ngModelChange)="syncCenterPercent()"
                min="0"
                max="100"
              />
            </div>
            <div class="col-6 col-md-4">
              <label class="form-label">نسبة السنتر (%) — تلقائي</label>
              <input
                type="number"
                class="form-control bg-light fw-bold text-primary"
                [value]="form.centerPercent"
                readonly
              />
            </div>
          } @else {
            <div class="col-12 col-md-8">
              <label class="form-label">الراتب الشهري الثابت (ج.م)</label>
              <input
                type="number"
                class="form-control"
                name="salary"
                [(ngModel)]="form.salary"
                min="0"
              />
            </div>
          }

          <div class="col-12">
            <div class="form-check form-switch">
              <input
                class="form-check-input"
                type="checkbox"
                id="isTeacherSwitch"
                name="isTeacher"
                [(ngModel)]="form.isTeacher"
              />
              <label class="form-check-label" for="isTeacherSwitch">يُدرج ضمن قائمة المدرسين</label>
            </div>
          </div>
        </div>
      </form>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="teacherForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديلات' : 'إضافة المدرس' }}
        </button>
      </div>
    </app-modal>

    <!-- Jobs Management Modal -->
    <app-modal
      [isOpen]="jobsModalOpen"
      title="إدارة الوظائف"
      icon="bi-briefcase text-primary"
      (close)="jobsModalOpen = false"
    >
      <div class="input-group mb-3">
        <input
          type="text"
          class="form-control"
          [(ngModel)]="newJobName"
          placeholder="اسم الوظيفة الجديدة (مثال: مدرس، سكرتارية)..."
          (keyup.enter)="addJob()"
        />
        <button type="button" class="btn btn-primary" (click)="addJob()" [disabled]="!newJobName.trim()">
          إضافة
        </button>
      </div>

      <ul class="list-group">
        @for (j of jobs; track j._id) {
          <li class="list-group-item d-flex align-items-center justify-content-between">
            <span class="fw-semibold">{{ j.name }}</span>
            <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteJob(j)">
              <i class="bi bi-trash"></i>
            </button>
          </li>
        } @empty {
          <li class="list-group-item text-center text-muted small">لا توجد وظائف مسجلة بعد</li>
        }
      </ul>

      <div modal-footer>
        <button type="button" class="btn btn-secondary" (click)="jobsModalOpen = false">إغلاق</button>
      </div>
    </app-modal>
  `
})
export class TeachersListComponent implements OnInit {
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  @ViewChild('payTypeTpl', { static: true }) payTypeTpl!: TemplateRef<any>;

  teachers: Employee[] = [];
  jobs: Job[] = [];
  total = 0;
  loading = false;
  saving = false;

  stats: TeacherStats = {
    count: 0,
    percentageCount: 0,
    fixedCount: 0,
    avgTeacherPercent: 0,
    avgCenterPercent: 0
  };

  modalOpen = false;
  editingId: string | null = null;
  jobsModalOpen = false;
  newJobName = '';

  form = {
    name: '',
    phone: '',
    ssn: '',
    address: '',
    jobId: '',
    isTeacher: true,
    payType: 'percentage' as 'percentage' | 'fixed',
    salary: 0,
    teacherPercent: 70,
    centerPercent: 30
  };

  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };
  cellTemplates: Record<string, TemplateRef<any>> = {};

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'الاسم', sortable: true },
    { key: 'phone', label: 'رقم الهاتف', sortable: true },
    { key: 'jobId.name', label: 'الوظيفة', sortable: false },
    { key: 'payType', label: 'نظام الحساب', sortable: true },
    { key: 'address', label: 'العنوان', sortable: false }
  ];

  ngOnInit(): void {
    this.cellTemplates = { payType: this.payTypeTpl };
    this.loadJobs();
    this.loadStats();
    this.loadTeachers();
  }

  loadJobs(): void {
    this.teachersService.lookupJobs().subscribe({
      next: (res) => (this.jobs = res.data || [])
    });
  }

  loadStats(): void {
    this.teachersService.getTeacherStats().subscribe({
      next: (res) => {
        if (res.data) this.stats = res.data;
      }
    });
  }

  onQueryChange(q: DataTableQuery): void {
    this.query = q;
    this.loadTeachers();
  }

  loadTeachers(): void {
    this.loading = true;
    this.teachersService.getTeachers(this.query).subscribe({
      next: (res) => {
        this.teachers = res.data || [];
        this.total = res.total || 0;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل المدرسين');
      }
    });
  }

  syncCenterPercent(): void {
    const tp = Math.min(100, Math.max(0, Number(this.form.teacherPercent) || 0));
    this.form.teacherPercent = tp;
    this.form.centerPercent = Number((100 - tp).toFixed(2));
  }

  onPayTypeChange(): void {
    if (this.form.payType === 'percentage') {
      if (!this.form.teacherPercent) this.form.teacherPercent = 70;
      this.syncCenterPercent();
    } else {
      this.form.teacherPercent = 0;
      this.form.centerPercent = 100;
    }
  }

  openCreate(): void {
    this.editingId = null;
    this.form = {
      name: '',
      phone: '',
      ssn: '',
      address: '',
      jobId: this.jobs[0]?._id || '',
      isTeacher: true,
      payType: 'percentage',
      salary: 0,
      teacherPercent: 70,
      centerPercent: 30
    };
    this.modalOpen = true;
  }

  openEdit(row: Employee): void {
    this.editingId = row._id || null;
    this.form = {
      name: row.name,
      phone: row.phone,
      ssn: row.ssn || '',
      address: row.address || '',
      jobId: typeof row.jobId === 'object' ? row.jobId?._id || '' : row.jobId || '',
      isTeacher: row.isTeacher,
      payType: row.payType,
      salary: row.salary || 0,
      teacherPercent: row.teacherPercent ?? 70,
      centerPercent: row.centerPercent ?? 30
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim() || !/^01[0-9]{9}$/.test(this.form.phone.trim())) {
      this.alert.error('يرجى إدخال الاسم ورقم هاتف مصري صحيح (11 رقم يبدأ بـ 01)');
      return;
    }
    if (this.form.ssn && !/^[0-9]{14}$/.test(this.form.ssn.trim())) {
      this.alert.error('الرقم القومي يجب أن يتكون من 14 رقماً');
      return;
    }
    if (!this.form.jobId) {
      this.alert.error('يرجى اختيار الوظيفة (أو إضافتها أولاً من زر إدارة الوظائف)');
      return;
    }

    this.saving = true;
    const payload = {
      ...this.form,
      name: this.form.name.trim(),
      phone: this.form.phone.trim(),
      ssn: this.form.ssn.trim(),
      address: this.form.address.trim()
    };

    const req$ = this.editingId
      ? this.teachersService.updateTeacher(this.editingId, payload)
      : this.teachersService.createTeacher(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.loadTeachers();
        this.loadStats();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ بيانات المدرس');
      }
    });
  }

  async remove(row: Employee): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`المدرس "${row.name}"`))) return;
    this.teachersService.deleteTeacher(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.loadTeachers();
        this.loadStats();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المدرس')
    });
  }

  openJobsModal(): void {
    this.loadJobs();
    this.newJobName = '';
    this.jobsModalOpen = true;
  }

  addJob(): void {
    if (!this.newJobName.trim()) return;
    this.teachersService.createJob(this.newJobName.trim()).subscribe({
      next: (res) => {
        this.newJobName = '';
        this.alert.toastSuccess(res.message || 'تم إضافة الوظيفة');
        this.loadJobs();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة الوظيفة')
    });
  }

  async deleteJob(job: Job): Promise<void> {
    if (!job._id) return;
    if (!(await this.alert.confirmDelete(`الوظيفة "${job.name}"`))) return;
    this.teachersService.deleteJob(job._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم حذف الوظيفة');
        this.loadJobs();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الوظيفة')
    });
  }
}
