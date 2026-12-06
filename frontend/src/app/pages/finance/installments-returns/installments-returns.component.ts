import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-installments-returns',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الأقساط والمرتجعات</h2>
        <p>تحصيل أقساط الطلاب (وارد للخزينة) وصرف المرتجعات (صادر من الخزينة)</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <button type="button" class="btn btn-success btn-sm" (click)="openInstallmentModal()">
          <i class="bi bi-plus-circle ms-1"></i>
          تسجيل قسط (وارد)
        </button>
        <button type="button" class="btn btn-danger btn-sm" (click)="openReturnModal()">
          <i class="bi bi-arrow-return-right ms-1"></i>
          تسجيل مرتجع (صادر)
        </button>
      </div>
    </div>

    <ul class="nav nav-pills mb-3 gap-2 no-print">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="tab === 'installments'"
          (click)="tab = 'installments'"
        >
          الأقساط ({{ installments.length }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="tab === 'returns'"
          (click)="tab = 'returns'"
        >
          المرتجعات ({{ returns.length }})
        </button>
      </li>
    </ul>

    @if (tab === 'installments') {
      <app-data-table
        [columns]="installmentColumns"
        [data]="installments"
        [loading]="loading"
        [serverSide]="false"
        [actionsTemplate]="instActionsTpl"
        searchPlaceholder="ابحث باسم الطالب أو الملاحظات..."
        emptyMessage="لا توجد أقساط مسجلة"
      ></app-data-table>

      <ng-template #instActionsTpl let-row>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteInstallment(row)">
          <i class="bi bi-trash"></i>
        </button>
      </ng-template>
    } @else {
      <app-data-table
        [columns]="returnColumns"
        [data]="returns"
        [loading]="loading"
        [serverSide]="false"
        [actionsTemplate]="retActionsTpl"
        searchPlaceholder="ابحث باسم الطالب أو السبب..."
        emptyMessage="لا توجد مرتجعات مسجلة"
      ></app-data-table>

      <ng-template #retActionsTpl let-row>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteReturn(row)">
          <i class="bi bi-trash"></i>
        </button>
      </ng-template>
    }

    <!-- Add Installment Modal -->
    <app-modal [isOpen]="instModalOpen" title="تسجيل قسط طالب (وارد)" icon="bi-cash-coin text-success" (close)="instModalOpen = false">
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">الطالب <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="instForm.studentId">
            <option value="">-- اختر الطالب --</option>
            @for (st of students; track st._id) {
              <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">المبلغ (ج.م) <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="instForm.amount" min="1" />
        </div>
        <div class="col-6">
          <label class="form-label">الخزينة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="instForm.cashId">
            @for (s of safes; track s._id) {
              <option [value]="s._id">{{ s.name }}</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">التاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="instForm.date" />
        </div>
        <div class="col-6">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" [(ngModel)]="instForm.notes" />
        </div>
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="instModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success" (click)="saveInstallment()" [disabled]="saving">حفظ القسط</button>
      </div>
    </app-modal>

    <!-- Add Return Modal -->
    <app-modal [isOpen]="retModalOpen" title="تسجيل مرتجع طالب (صادر)" icon="bi-arrow-return-right text-danger" (close)="retModalOpen = false">
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">الطالب <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="retForm.studentId">
            <option value="">-- اختر الطالب --</option>
            @for (st of students; track st._id) {
              <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">المبلغ المرتجع (ج.م) <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="retForm.amount" min="1" />
        </div>
        <div class="col-6">
          <label class="form-label">الخزينة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="retForm.cashId">
            @for (s of safes; track s._id) {
              <option [value]="s._id">{{ s.name }} (المتاح: {{ s.currentBalance | number }})</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">التاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="retForm.date" />
        </div>
        <div class="col-6">
          <label class="form-label">سبب الاسترجاع</label>
          <input type="text" class="form-control" [(ngModel)]="retForm.reason" />
        </div>
        <div class="col-12">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" [(ngModel)]="retForm.notes" />
        </div>
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="retModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-danger" (click)="saveReturn()" [disabled]="saving">صرف المرتجع</button>
      </div>
    </app-modal>
  `
})
export class InstallmentsReturnsComponent implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly studentsService = inject(StudentsService);
  private readonly alert = inject(AlertService);

  tab: 'installments' | 'returns' = 'installments';
  installments: any[] = [];
  returns: any[] = [];
  students: StudentRecord[] = [];
  safes: SafeRecord[] = [];
  loading = false;
  saving = false;

  instModalOpen = false;
  instForm = { studentId: '', amount: 0, cashId: '', date: new Date().toISOString().slice(0, 10), notes: '' };

  retModalOpen = false;
  retForm = { studentId: '', amount: 0, cashId: '', date: new Date().toISOString().slice(0, 10), reason: '', notes: '' };

  readonly installmentColumns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'studentId.name', label: 'الطالب', sortable: false },
    { key: 'amount', label: 'المبلغ', sortable: true, type: 'currency' },
    { key: 'cashId.name', label: 'الخزينة', sortable: false },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  readonly returnColumns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'studentId.name', label: 'الطالب', sortable: false },
    { key: 'amount', label: 'المبلغ', sortable: true, type: 'currency' },
    { key: 'cashId.name', label: 'الخزينة', sortable: false },
    { key: 'reason', label: 'السبب', sortable: false },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  ngOnInit(): void {
    this.studentsService.getStudents({ limit: 'all' }).subscribe({ next: (r) => (this.students = r.data || []) });
    this.loadSafes();
    this.loadAll();
  }

  loadSafes(): void {
    this.finance.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
  }

  loadAll(): void {
    this.loading = true;
    this.finance.getInstallments({ limit: 'all' }).subscribe({
      next: (r) => (this.installments = r.data || [])
    });
    this.finance.getReturns({ limit: 'all' }).subscribe({
      next: (r) => {
        this.returns = r.data || [];
        this.loading = false;
      },
      error: () => (this.loading = false)
    });
  }

  openInstallmentModal(): void {
    this.instForm = { studentId: '', amount: 0, cashId: this.safes[0]?._id || '', date: new Date().toISOString().slice(0, 10), notes: '' };
    this.instModalOpen = true;
  }

  saveInstallment(): void {
    if (!this.instForm.studentId || !this.instForm.cashId || !(this.instForm.amount > 0)) {
      this.alert.error('يرجى استكمال بيانات القسط');
      return;
    }
    this.saving = true;
    this.finance.createInstallment(this.instForm).subscribe({
      next: (res) => {
        this.saving = false;
        this.instModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم تسجيل القسط');
        this.loadSafes();
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر تسجيل القسط');
      }
    });
  }

  async deleteInstallment(row: any): Promise<void> {
    if (!(await this.alert.confirmDelete('هذا القسط'))) return;
    this.finance.deleteInstallment(row._id).subscribe({
      next: () => {
        this.alert.toastSuccess('تم الحذف');
        this.loadSafes();
        this.loadAll();
      }
    });
  }

  openReturnModal(): void {
    this.retForm = { studentId: '', amount: 0, cashId: this.safes[0]?._id || '', date: new Date().toISOString().slice(0, 10), reason: '', notes: '' };
    this.retModalOpen = true;
  }

  saveReturn(): void {
    if (!this.retForm.studentId || !this.retForm.cashId || !(this.retForm.amount > 0)) {
      this.alert.error('يرجى استكمال بيانات المرتجع');
      return;
    }
    this.saving = true;
    this.finance.createReturn(this.retForm).subscribe({
      next: (res) => {
        this.saving = false;
        this.retModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم تسجيل المرتجع');
        this.loadSafes();
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر تسجيل المرتجع');
      }
    });
  }

  async deleteReturn(row: any): Promise<void> {
    if (!(await this.alert.confirmDelete('هذا المرتجع'))) return;
    this.finance.deleteReturn(row._id).subscribe({
      next: () => {
        this.alert.toastSuccess('تم الحذف');
        this.loadSafes();
        this.loadAll();
      }
    });
  }
}
