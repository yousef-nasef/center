import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StaffService, SalarySheetRow } from '../../../core/services/staff.service';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-salaries',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الرواتب الشهرية</h2>
        <p>كشف رواتب جميع الموظفين النشطين وصرف المستحقات مع الخصومات والحوافز من الخزينة</p>
      </div>
      <div class="d-flex gap-2 align-items-center no-print">
        <select class="form-select form-select-sm" style="width: 130px" [(ngModel)]="month" (ngModelChange)="load()">
          @for (m of months; track m.value) {
            <option [ngValue]="m.value">{{ m.label }}</option>
          }
        </select>
        <input
          type="number"
          class="form-control form-control-sm"
          style="width: 95px"
          [(ngModel)]="year"
          (ngModelChange)="load()"
          min="2020"
          max="2100"
        />
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">عدد الموظفين النشطين</div>
          <div class="fs-4 fw-bold text-primary">{{ rows.length }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">تم الصرف</div>
          <div class="fs-4 fw-bold text-success">{{ paidCount }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">لم يتم الصرف</div>
          <div class="fs-4 fw-bold text-warning">{{ unpaidCount }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي المنصرف للشهر</div>
          <div class="fs-4 fw-bold text-danger">{{ totalNetPaid | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الموظف أو الوظيفة..."
      emptyMessage="لا يوجد موظفون نشطون"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      @if (row._raw.status === 'unpaid') {
        <button type="button" class="btn btn-sm btn-success" (click)="openPayModal(row._raw)">
          <i class="bi bi-cash-coin ms-1"></i>
          صرف الراتب
        </button>
      } @else {
        <span class="badge bg-success-subtle text-success">
          <i class="bi bi-check2-circle ms-1"></i>
          تم الصرف
        </span>
      }
    </ng-template>

    <!-- Pay Salary Modal -->
    <app-modal
      [isOpen]="payModalOpen"
      title="صرف راتب شهري"
      icon="bi-wallet2 text-success"
      (close)="payModalOpen = false"
    >
      @if (selectedRow) {
        <div class="alert alert-light border mb-3 small">
          <div><strong>الموظف:</strong> {{ selectedRow.employee.name }}</div>
          <div><strong>الشهر / السنة:</strong> {{ month }} / {{ year }}</div>
        </div>

        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label">الراتب الأساسي (ج.م) <span class="text-danger">*</span></label>
            <input type="number" class="form-control" [(ngModel)]="payForm.baseSalary" min="0" />
          </div>
          <div class="col-md-4">
            <label class="form-label">الخصومات (ج.م)</label>
            <input type="number" class="form-control" [(ngModel)]="payForm.deductions" min="0" />
          </div>
          <div class="col-md-4">
            <label class="form-label">الحوافز / المكافآت (ج.م)</label>
            <input type="number" class="form-control" [(ngModel)]="payForm.bonus" min="0" />
          </div>

          <div class="col-12">
            <div class="p-3 rounded-3 bg-success-subtle text-success d-flex justify-content-between align-items-center">
              <span class="fw-semibold">صافي الراتب المستحق للصرف (الأساسي - الخصومات + الحوافز):</span>
              <span class="fs-4 fw-bold">{{ calculatedNet | number:'1.0-2' }} ج.م</span>
            </div>
          </div>

          <div class="col-md-6">
            <label class="form-label">الخزينة (الصرف منها) <span class="text-danger">*</span></label>
            <select class="form-select" [(ngModel)]="payForm.cashId">
              @for (s of safes; track s._id) {
                <option [value]="s._id">{{ s.name }} (الرصيد: {{ s.currentBalance | number:'1.0-2' }} ج.م)</option>
              }
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label">تاريخ الصرف</label>
            <input type="date" class="form-control" [(ngModel)]="payForm.payDate" />
          </div>
          <div class="col-12">
            <label class="form-label">ملاحظات</label>
            <input type="text" class="form-control" [(ngModel)]="payForm.notes" />
          </div>
        </div>
      }

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="payModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success" [disabled]="paying || calculatedNet <= 0" (click)="confirmPay()">
          {{ paying ? 'جاري الصرف...' : 'تأكيد الصرف وتسجيل حركة الخزينة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class SalariesComponent implements OnInit {
  private readonly staffService = inject(StaffService);
  private readonly financeService = inject(FinanceService);
  private readonly alert = inject(AlertService);

  readonly months = [
    { value: 1, label: 'يناير (1)' },
    { value: 2, label: 'فبراير (2)' },
    { value: 3, label: 'مارس (3)' },
    { value: 4, label: 'أبريل (4)' },
    { value: 5, label: 'مايو (5)' },
    { value: 6, label: 'يونيو (6)' },
    { value: 7, label: 'يوليو (7)' },
    { value: 8, label: 'أغسطس (8)' },
    { value: 9, label: 'سبتمبر (9)' },
    { value: 10, label: 'أكتوبر (10)' },
    { value: 11, label: 'نوفمبر (11)' },
    { value: 12, label: 'ديسمبر (12)' }
  ];

  readonly columns: DataTableColumn[] = [
    { key: 'employeeName', label: 'الموظف', sortable: true },
    { key: 'jobName', label: 'الوظيفة' },
    { key: 'baseSalary', label: 'الأساسي', type: 'currency', sortable: true },
    { key: 'deductions', label: 'الخصومات', type: 'currency' },
    { key: 'bonus', label: 'الحوافز', type: 'currency' },
    { key: 'netPaid', label: 'الصافي المصروف', type: 'currency', sortable: true },
    { key: 'statusLabel', label: 'الحالة', type: 'badge' },
    { key: 'safeName', label: 'الخزينة' }
  ];

  month = new Date().getMonth() + 1;
  year = new Date().getFullYear();

  rows: SalarySheetRow[] = [];
  tableRows: any[] = [];
  safes: SafeRecord[] = [];
  loading = false;

  payModalOpen = false;
  paying = false;
  selectedRow: SalarySheetRow | null = null;
  payForm = {
    baseSalary: 0,
    deductions: 0,
    bonus: 0,
    cashId: '',
    payDate: '',
    notes: ''
  };

  get paidCount(): number {
    return this.rows.filter((r) => r.status === 'paid').length;
  }

  get unpaidCount(): number {
    return this.rows.filter((r) => r.status === 'unpaid').length;
  }

  get totalNetPaid(): number {
    return this.rows.reduce((s, r) => s + (Number(r.netPaid) || 0), 0);
  }

  get calculatedNet(): number {
    return Number(
      (
        (Number(this.payForm.baseSalary) || 0) -
        (Number(this.payForm.deductions) || 0) +
        (Number(this.payForm.bonus) || 0)
      ).toFixed(2)
    );
  }

  ngOnInit(): void {
    this.financeService.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.staffService.getSalaries(this.month, this.year).subscribe({
      next: (res) => {
        this.rows = res.data || [];
        this.tableRows = this.rows.map((r) => ({
          employeeName: r.employee.name,
          jobName: typeof r.employee.jobId === 'object' && r.employee.jobId ? r.employee.jobId.name : '—',
          baseSalary: r.baseSalary,
          deductions: r.deductions,
          bonus: r.bonus,
          netPaid: r.netPaid,
          statusLabel: r.status === 'paid' ? 'تم الصرف' : 'لم يُصرف',
          safeName:
            r.payment && typeof r.payment.cashId === 'object' && r.payment.cashId
              ? r.payment.cashId.name
              : '—',
          _raw: r
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل كشف الرواتب');
      }
    });
  }

  openPayModal(row: SalarySheetRow): void {
    this.selectedRow = row;
    this.payForm = {
      baseSalary: Number(row.baseSalary) || 0,
      deductions: 0,
      bonus: 0,
      cashId: this.safes[0]?._id || '',
      payDate: new Date().toISOString().slice(0, 10),
      notes: ''
    };
    this.payModalOpen = true;
  }

  confirmPay(): void {
    if (!this.selectedRow?.employee._id || !this.payForm.cashId) {
      this.alert.error('يرجى اختيار الخزينة');
      return;
    }
    if (this.calculatedNet <= 0) {
      this.alert.error('صافي الراتب يجب أن يكون أكبر من صفر');
      return;
    }

    this.paying = true;
    this.staffService
      .paySalary({
        employeeId: this.selectedRow.employee._id,
        month: this.month,
        year: this.year,
        baseSalary: Number(this.payForm.baseSalary) || 0,
        deductions: Number(this.payForm.deductions) || 0,
        bonus: Number(this.payForm.bonus) || 0,
        cashId: this.payForm.cashId,
        payDate: this.payForm.payDate,
        notes: this.payForm.notes
      })
      .subscribe({
        next: (res) => {
          this.paying = false;
          this.payModalOpen = false;
          this.alert.toastSuccess(res.message || 'تم صرف الراتب بنجاح');
          this.load();
        },
        error: (err) => {
          this.paying = false;
          this.alert.error(err?.error?.message || 'تعذر صرف الراتب');
        }
      });
  }
}
