import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-safes-transfers',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الخزائن والتحويلات المالية</h2>
        <p>متابعة أرصدة الخزائن الحية من الدفتر النقدي والتحويل بين الخزائن</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <button
          type="button"
          class="btn btn-outline-primary d-inline-flex align-items-center gap-1"
          (click)="openTransferModal()"
          [disabled]="safes.length < 2"
        >
          <i class="bi bi-arrow-left-right"></i>
          <span>تحويل بين الخزائن</span>
        </button>
        <button
          type="button"
          class="btn btn-primary d-inline-flex align-items-center gap-1"
          (click)="openCreateSafe()"
        >
          <i class="bi bi-plus-lg"></i>
          <span>إضافة خزينة</span>
        </button>
      </div>
    </div>

    <!-- Safes Live Balance Cards -->
    <div class="row g-3 mb-4">
      @for (s of safes; track s._id) {
        <div class="col-12 col-md-6 col-xl-4">
          <div class="cl-card p-3 h-100">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <div>
                <h5 class="fw-bold mb-0">{{ s.name }}</h5>
                <div class="text-muted small">{{ s.keeperName || 'بدون أمين خزينة' }} {{ s.keeperPhone ? '• ' + s.keeperPhone : '' }}</div>
              </div>
              <div class="d-flex gap-1 no-print">
                <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEditSafe(s)">
                  <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteSafe(s)">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>

            <div class="fs-3 fw-bold text-primary mb-2">
              {{ (s.currentBalance ?? 0) | number }} <span class="fs-6">ج.م</span>
            </div>

            <div class="row g-2 small text-center border-top pt-2">
              <div class="col-4">
                <div class="text-muted">افتتاحي</div>
                <div class="fw-bold">{{ s.openingBalance | number }}</div>
              </div>
              <div class="col-4">
                <div class="text-success">وارد (+)</div>
                <div class="fw-bold text-success">{{ (s.totalIn ?? 0) | number }}</div>
              </div>
              <div class="col-4">
                <div class="text-danger">صادر (-)</div>
                <div class="fw-bold text-danger">{{ (s.totalOut ?? 0) | number }}</div>
              </div>
            </div>
          </div>
        </div>
      }
    </div>

    <!-- Transfers Log -->
    <h5 class="fw-bold mb-2">
      <i class="bi bi-arrow-left-right text-primary ms-1"></i>
      سجل التحويلات بين الخزائن
    </h5>
    <app-data-table
      [columns]="transferColumns"
      [data]="transfers"
      [loading]="loadingTransfers"
      [serverSide]="false"
      searchPlaceholder="ابحث في ملاحظات التحويلات..."
      emptyMessage="لا توجد تحويلات مسجلة"
    ></app-data-table>

    <!-- Add/Edit Safe Modal -->
    <app-modal
      [isOpen]="safeModalOpen"
      [title]="editingSafeId ? 'تعديل الخزينة' : 'إضافة خزينة جديدة'"
      icon="bi-safe2 text-primary"
      (close)="safeModalOpen = false"
    >
      <form (ngSubmit)="saveSafe()" id="safeForm" novalidate>
        <div class="mb-3">
          <label class="form-label">اسم الخزينة <span class="text-danger">*</span></label>
          <input type="text" class="form-control" name="name" [(ngModel)]="safeForm.name" required />
        </div>
        <div class="row g-3 mb-3">
          <div class="col-6">
            <label class="form-label">أمين الخزينة</label>
            <input type="text" class="form-control" name="keeperName" [(ngModel)]="safeForm.keeperName" />
          </div>
          <div class="col-6">
            <label class="form-label">هاتف أمين الخزينة</label>
            <input type="text" class="form-control" name="keeperPhone" [(ngModel)]="safeForm.keeperPhone" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label">الرصيد الافتتاحي (ج.م) <span class="text-danger">*</span></label>
          <input type="number" class="form-control" name="openingBalance" [(ngModel)]="safeForm.openingBalance" min="0" required />
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="safeModalOpen = false">إلغاء</button>
        <button type="submit" form="safeForm" class="btn btn-primary px-4" [disabled]="saving">حفظ</button>
      </div>
    </app-modal>

    <!-- Transfer Modal -->
    <app-modal
      [isOpen]="transferModalOpen"
      title="تحويل رصيد بين الخزائن"
      icon="bi-arrow-left-right text-primary"
      (close)="transferModalOpen = false"
    >
      <form (ngSubmit)="saveTransfer()" id="transferForm" novalidate>
        <div class="mb-3">
          <label class="form-label">من خزينة <span class="text-danger">*</span></label>
          <select class="form-select" name="fromCashId" [(ngModel)]="transferForm.fromCashId" required>
            <option value="">-- اختر الخزينة --</option>
            @for (s of safes; track s._id) {
              <option [value]="s._id">{{ s.name }} (المتاح: {{ s.currentBalance | number }} ج.م)</option>
            }
          </select>
        </div>
        <div class="mb-3">
          <label class="form-label">إلى خزينة <span class="text-danger">*</span></label>
          <select class="form-select" name="toCashId" [(ngModel)]="transferForm.toCashId" required>
            <option value="">-- اختر الخزينة --</option>
            @for (s of safes; track s._id) {
              <option [value]="s._id" [disabled]="s._id === transferForm.fromCashId">{{ s.name }}</option>
            }
          </select>
        </div>
        <div class="row g-3 mb-3">
          <div class="col-6">
            <label class="form-label">المبلغ (ج.م) <span class="text-danger">*</span></label>
            <input type="number" class="form-control" name="amount" [(ngModel)]="transferForm.amount" min="1" required />
          </div>
          <div class="col-6">
            <label class="form-label">التاريخ والوقت</label>
            <input type="datetime-local" class="form-control" name="datetime" [(ngModel)]="transferForm.datetime" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" name="notes" [(ngModel)]="transferForm.notes" />
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="transferModalOpen = false">إلغاء</button>
        <button type="submit" form="transferForm" class="btn btn-primary px-4" [disabled]="savingTransfer">
          تنفيذ التحويل
        </button>
      </div>
    </app-modal>
  `
})
export class SafesTransfersComponent implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly alert = inject(AlertService);

  safes: SafeRecord[] = [];
  transfers: any[] = [];
  loadingTransfers = false;
  saving = false;
  savingTransfer = false;

  safeModalOpen = false;
  editingSafeId: string | null = null;
  safeForm = { name: '', keeperName: '', keeperPhone: '', openingBalance: 0 };

  transferModalOpen = false;
  transferForm = { fromCashId: '', toCashId: '', amount: 0, datetime: '', notes: '' };

  readonly transferColumns: DataTableColumn[] = [
    { key: 'datetime', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'fromCashId.name', label: 'من خزينة', sortable: false },
    { key: 'toCashId.name', label: 'إلى خزينة', sortable: false },
    { key: 'amount', label: 'المبلغ', sortable: true, type: 'currency' },
    { key: 'notes', label: 'ملاحظات', sortable: false },
    { key: 'createdBy.name', label: 'بواسطة', sortable: false }
  ];

  ngOnInit(): void {
    this.loadSafes();
    this.loadTransfers();
  }

  loadSafes(): void {
    this.finance.getSafes().subscribe({
      next: (res) => (this.safes = res.data || [])
    });
  }

  loadTransfers(): void {
    this.loadingTransfers = true;
    this.finance.getTransfers({ limit: 'all' }).subscribe({
      next: (res) => {
        this.transfers = res.data || [];
        this.loadingTransfers = false;
      },
      error: () => (this.loadingTransfers = false)
    });
  }

  openCreateSafe(): void {
    this.editingSafeId = null;
    this.safeForm = { name: '', keeperName: '', keeperPhone: '', openingBalance: 0 };
    this.safeModalOpen = true;
  }

  openEditSafe(s: SafeRecord): void {
    this.editingSafeId = s._id || null;
    this.safeForm = {
      name: s.name,
      keeperName: s.keeperName || '',
      keeperPhone: s.keeperPhone || '',
      openingBalance: s.openingBalance || 0
    };
    this.safeModalOpen = true;
  }

  saveSafe(): void {
    if (!this.safeForm.name.trim()) {
      this.alert.error('اسم الخزينة مطلوب');
      return;
    }
    this.saving = true;
    const req$ = this.editingSafeId
      ? this.finance.updateSafe(this.editingSafeId, this.safeForm)
      : this.finance.createSafe(this.safeForm);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.safeModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.loadSafes();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الخزينة');
      }
    });
  }

  async deleteSafe(s: SafeRecord): Promise<void> {
    if (!s._id) return;
    if (!(await this.alert.confirmDelete(`الخزينة "${s.name}"`))) return;
    this.finance.deleteSafe(s._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.loadSafes();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الخزينة')
    });
  }

  openTransferModal(): void {
    const now = new Date();
    this.transferForm = {
      fromCashId: this.safes[0]?._id || '',
      toCashId: this.safes[1]?._id || '',
      amount: 0,
      datetime: now.toISOString().slice(0, 16),
      notes: ''
    };
    this.transferModalOpen = true;
  }

  saveTransfer(): void {
    if (!this.transferForm.fromCashId || !this.transferForm.toCashId || !(this.transferForm.amount > 0)) {
      this.alert.error('يرجى استكمال بيانات التحويل بشكل صحيح');
      return;
    }
    this.savingTransfer = true;
    this.finance.createTransfer(this.transferForm).subscribe({
      next: (res) => {
        this.savingTransfer = false;
        this.transferModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم تنفيذ التحويل');
        this.loadSafes();
        this.loadTransfers();
      },
      error: (err) => {
        this.savingTransfer = false;
        this.alert.error(err?.error?.message || 'تعذر تنفيذ التحويل');
      }
    });
  }
}
