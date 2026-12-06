import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  StaffService,
  StaffEmployeeRecord,
  StaffAttendanceRecord
} from '../../../core/services/staff.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-staff-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>حضور وانصراف الموظفين</h2>
        <p>تسجيل ومتابعة مواعيد حضور وانصراف العاملين خلال فترة محددة</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <button type="button" class="btn btn-primary btn-sm" (click)="openAdd()">
          <i class="bi bi-clock-history ms-1"></i>
          تسجيل حضور / انصراف
        </button>
      </div>
    </div>

    <!-- Filters Bar -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-md-4">
          <label class="form-label small text-muted mb-1">الموظف</label>
          <select class="form-select form-select-sm" [(ngModel)]="filters.employeeId" (ngModelChange)="load()">
            <option value="">-- جميع الموظفين --</option>
            @for (e of employees; track e._id) {
              <option [value]="e._id">{{ e.name }}</option>
            }
          </select>
        </div>
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">من تاريخ</label>
          <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateFrom" (ngModelChange)="load()" />
        </div>
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">إلى تاريخ</label>
          <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateTo" (ngModelChange)="load()" />
        </div>
        <div class="col-md-2">
          <button type="button" class="btn btn-outline-secondary btn-sm w-100" (click)="resetFilters()">
            إعادة تعيين
          </button>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الموظف أو التاريخ أو الملاحظات..."
      emptyMessage="لا توجد سجلات حضور في هذه الفترة"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-flex gap-1 justify-content-center">
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEdit(row._raw)" title="تعديل / تسجيل انصراف">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(row._raw)" title="حذف">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل سجل الحضور والانصراف' : 'تسجيل حضور / انصراف موظف'"
      icon="bi-clock text-primary"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">الموظف <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="form.employeeId" [disabled]="!!editingId">
            <option value="">-- اختر الموظف --</option>
            @for (e of employees; track e._id) {
              <option [value]="e._id">{{ e.name }}</option>
            }
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label">التاريخ <span class="text-danger">*</span></label>
          <input type="date" class="form-control" [(ngModel)]="form.date" />
        </div>
        <div class="col-md-4">
          <label class="form-label d-flex justify-content-between">
            <span>وقت الحضور</span>
            <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="setNow('checkInTime')">الآن</button>
          </label>
          <input type="time" class="form-control" [(ngModel)]="form.checkInTime" />
        </div>
        <div class="col-md-4">
          <label class="form-label d-flex justify-content-between">
            <span>وقت الانصراف</span>
            <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="setNow('checkOutTime')">الآن</button>
          </label>
          <input type="time" class="form-control" [(ngModel)]="form.checkOutTime" />
        </div>
        <div class="col-12">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" [(ngModel)]="form.notes" placeholder="تأخير / إذن انصراف..." />
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : 'حفظ السجل' }}
        </button>
      </div>
    </app-modal>
  `
})
export class StaffAttendanceComponent implements OnInit {
  private readonly staffService = inject(StaffService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true },
    { key: 'employeeName', label: 'الموظف', sortable: true },
    { key: 'jobName', label: 'الوظيفة' },
    { key: 'checkInTime', label: 'وقت الحضور' },
    { key: 'checkOutTime', label: 'وقت الانصراف' },
    { key: 'notes', label: 'ملاحظات' }
  ];

  employees: StaffEmployeeRecord[] = [];
  records: StaffAttendanceRecord[] = [];
  tableRows: any[] = [];

  filters = { employeeId: '', dateFrom: '', dateTo: '' };
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;
  form: any = {};

  ngOnInit(): void {
    const today = new Date();
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
    this.filters.dateFrom = firstOfMonth;
    this.filters.dateTo = today.toISOString().slice(0, 10);

    this.staffService.getEmployees({ isActive: 'true' }).subscribe({
      next: (r) => (this.employees = r.data || [])
    });
    this.load();
  }

  resetFilters(): void {
    this.filters = { employeeId: '', dateFrom: '', dateTo: '' };
    this.load();
  }

  load(): void {
    this.loading = true;
    this.staffService.getAttendance(this.filters).subscribe({
      next: (res) => {
        this.records = res.data || [];
        this.tableRows = this.records.map((r) => {
          const emp = typeof r.employeeId === 'object' ? r.employeeId : null;
          return {
            ...r,
            employeeName: emp?.name || '—',
            jobName: emp?.jobId?.name || '—',
            checkInTime: r.checkInTime || '—',
            checkOutTime: r.checkOutTime || '—',
            _raw: r
          };
        });
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل سجل الحضور');
      }
    });
  }

  setNow(field: 'checkInTime' | 'checkOutTime'): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.form[field] = `${hh}:${mm}`;
  }

  openAdd(): void {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.editingId = null;
    this.form = {
      employeeId: this.filters.employeeId || '',
      date: now.toISOString().slice(0, 10),
      checkInTime: `${hh}:${mm}`,
      checkOutTime: '',
      notes: ''
    };
    this.modalOpen = true;
  }

  openEdit(r: StaffAttendanceRecord): void {
    this.editingId = r._id || null;
    this.form = {
      employeeId: typeof r.employeeId === 'object' && r.employeeId ? r.employeeId._id : r.employeeId || '',
      date: r.date,
      checkInTime: r.checkInTime || '',
      checkOutTime: r.checkOutTime || '',
      notes: r.notes || ''
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.employeeId || !this.form.date) {
      this.alert.error('يرجى اختيار الموظف والتاريخ');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.staffService.updateAttendance(this.editingId, this.form)
      : this.staffService.createAttendance(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ السجل');
      }
    });
  }

  async remove(r: StaffAttendanceRecord): Promise<void> {
    if (!r._id) return;
    const ok = await this.alert.confirmDelete('سجل الحضور');
    if (!ok) return;
    this.staffService.deleteAttendance(r._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر الحذف')
    });
  }
}
