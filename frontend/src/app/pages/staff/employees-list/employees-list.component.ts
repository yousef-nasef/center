import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StaffService, StaffEmployeeRecord } from '../../../core/services/staff.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, Job } from '../../../core/models/api.models';

@Component({
  selector: 'app-employees-list',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>سجل الموظفين</h2>
        <p>إدارة جميع العاملين بالسنتر (الإداريين والمدرسين) وبيانات الوظيفة والراتب الأساسي</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <select class="form-select form-select-sm" style="width: 160px" [(ngModel)]="roleFilter" (ngModelChange)="load()">
          <option value="all">جميع العاملين</option>
          <option value="false">الموظفون الإداريون</option>
          <option value="true">المدرسون</option>
        </select>
        <button type="button" class="btn btn-primary btn-sm" (click)="openAdd()">
          <i class="bi bi-person-plus ms-1"></i>
          إضافة موظف
        </button>
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي العاملين</div>
          <div class="fs-4 fw-bold text-primary">{{ employees.length }}</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">الموظفون النشطون</div>
          <div class="fs-4 fw-bold text-success">{{ activeCount }}</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي الرواتب الثابتة</div>
          <div class="fs-4 fw-bold text-dark">{{ totalFixedSalaries | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الموظف أو الهاتف أو الرقم القومي..."
      emptyMessage="لا يوجد موظفون مسجلون"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-flex gap-1 justify-content-center">
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEdit(row._raw)" title="تعديل">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(row._raw)" title="حذف">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'"
      icon="bi-person-badge text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-md-6">
          <label class="form-label">الاسم الكامل <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" />
        </div>
        <div class="col-md-6">
          <label class="form-label">رقم الهاتف <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.phone" placeholder="01xxxxxxxxx" maxlength="11" />
        </div>
        <div class="col-md-6">
          <label class="form-label">الوظيفة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="form.jobId">
            <option value="">-- اختر الوظيفة --</option>
            @for (j of jobs; track j._id) {
              <option [value]="j._id">{{ j.name }}</option>
            }
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">الرقم القومي (14 رقم)</label>
          <input type="text" class="form-control" [(ngModel)]="form.ssn" maxlength="14" />
        </div>
        <div class="col-md-4">
          <label class="form-label">نوع العامل</label>
          <select class="form-select" [(ngModel)]="form.isTeacher" (ngModelChange)="onTeacherToggle()">
            <option [ngValue]="false">موظف إداري</option>
            <option [ngValue]="true">مدرس</option>
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label">نظام المحاسبة</label>
          <select class="form-select" [(ngModel)]="form.payType">
            <option value="fixed">راتب شهري ثابت</option>
            <option value="percentage">نسبة مئوية</option>
          </select>
        </div>
        <div class="col-md-4">
          @if (form.payType === 'fixed') {
            <label class="form-label">الراتب الأساسي (ج.م)</label>
            <input type="number" class="form-control" [(ngModel)]="form.salary" min="0" />
          } @else {
            <label class="form-label">نسبة المدرس (%)</label>
            <input type="number" class="form-control" [(ngModel)]="form.teacherPercent" min="0" max="100" />
          }
        </div>
        <div class="col-md-8">
          <label class="form-label">العنوان</label>
          <input type="text" class="form-control" [(ngModel)]="form.address" />
        </div>
        <div class="col-md-4 d-flex align-items-end">
          <div class="form-check form-switch mb-2">
            <input class="form-check-input" type="checkbox" id="empActiveSwitch" [(ngModel)]="form.isActive" />
            <label class="form-check-label" for="empActiveSwitch">موظف نشط</label>
          </div>
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : (editingId ? 'حفظ التعديلات' : 'إضافة الموظف') }}
        </button>
      </div>
    </app-modal>
  `
})
export class EmployeesListComponent implements OnInit {
  private readonly staffService = inject(StaffService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'الاسم', sortable: true },
    { key: 'phone', label: 'الهاتف' },
    { key: 'jobName', label: 'الوظيفة' },
    { key: 'roleLabel', label: 'التصنيف', type: 'badge' },
    { key: 'payLabel', label: 'نظام الراتب' },
    { key: 'salary', label: 'الراتب الأساسي', type: 'currency', sortable: true },
    { key: 'statusLabel', label: 'الحالة', type: 'badge' }
  ];

  employees: StaffEmployeeRecord[] = [];
  tableRows: any[] = [];
  jobs: Job[] = [];
  roleFilter = 'all';

  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;

  form: any = {};

  get activeCount(): number {
    return this.employees.filter((e) => e.isActive !== false).length;
  }

  get totalFixedSalaries(): number {
    return this.employees
      .filter((e) => e.isActive !== false && e.payType === 'fixed')
      .reduce((s, e) => s + (Number(e.salary) || 0), 0);
  }

  ngOnInit(): void {
    this.teachersService.getJobs().subscribe({ next: (r) => (this.jobs = r.data || []) });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.staffService.getEmployees({ isTeacher: this.roleFilter }).subscribe({
      next: (res) => {
        this.employees = res.data || [];
        this.tableRows = this.employees.map((e) => ({
          ...e,
          jobName: typeof e.jobId === 'object' && e.jobId ? e.jobId.name : '—',
          roleLabel: e.isTeacher ? 'مدرس' : 'موظف إداري',
          payLabel: e.payType === 'fixed' ? 'راتب ثابت' : `نسبة ${e.teacherPercent}%`,
          statusLabel: e.isActive !== false ? 'نشط' : 'موقوف',
          _raw: e
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل الموظفين');
      }
    });
  }

  onTeacherToggle(): void {
    this.form.payType = this.form.isTeacher ? 'percentage' : 'fixed';
  }

  openAdd(): void {
    this.editingId = null;
    this.form = {
      name: '',
      phone: '',
      ssn: '',
      address: '',
      jobId: this.jobs[0]?._id || '',
      isTeacher: false,
      payType: 'fixed',
      salary: 0,
      teacherPercent: 70,
      isActive: true
    };
    this.modalOpen = true;
  }

  openEdit(e: StaffEmployeeRecord): void {
    this.editingId = e._id || null;
    this.form = {
      name: e.name,
      phone: e.phone,
      ssn: e.ssn || '',
      address: e.address || '',
      jobId: typeof e.jobId === 'object' && e.jobId ? e.jobId._id : e.jobId || '',
      isTeacher: Boolean(e.isTeacher),
      payType: e.payType || 'fixed',
      salary: e.salary || 0,
      teacherPercent: e.teacherPercent ?? 70,
      isActive: e.isActive !== false
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name?.trim() || !this.form.phone?.trim() || !this.form.jobId) {
      this.alert.error('يرجى إدخال الاسم والهاتف والوظيفة');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.staffService.updateEmployee(this.editingId, this.form)
      : this.staffService.createEmployee(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ بيانات الموظف');
      }
    });
  }

  async remove(e: StaffEmployeeRecord): Promise<void> {
    if (!e._id) return;
    const ok = await this.alert.confirmDelete(`الموظف "${e.name}"`);
    if (!ok) return;
    this.staffService.deleteEmployee(e._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف بنجاح');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الموظف')
    });
  }
}
