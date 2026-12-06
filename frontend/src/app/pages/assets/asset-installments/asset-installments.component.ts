import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AssetsService, AssetInstallmentRecord } from '../../../core/services/assets.service';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-asset-installments',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>أقساط الأصول</h2>
        <p>متابعة الأقساط المستحقة والمدفوعة للموردين وسدادها مباشرة من الخزينة</p>
      </div>
    </div>

    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 no-print">
      <ul class="nav nav-pills gap-2">
        <li class="nav-item">
          <button type="button" class="nav-link fw-semibold" [class.active]="statusFilter === 'all'" (click)="setFilter('all')">
            الكل
          </button>
        </li>
        <li class="nav-item">
          <button type="button" class="nav-link fw-semibold" [class.active]="statusFilter === 'due'" (click)="setFilter('due')">
            مستحق (غير مسدد)
          </button>
        </li>
        <li class="nav-item">
          <button type="button" class="nav-link fw-semibold" [class.active]="statusFilter === 'paid'" (click)="setFilter('paid')">
            مسدد
          </button>
        </li>
      </ul>

      <div class="d-flex gap-3">
        <span class="badge bg-danger-subtle text-danger px-3 py-2">
          المستحق: {{ dueSum | number:'1.0-2' }} ج.م
        </span>
        <span class="badge bg-success-subtle text-success px-3 py-2">
          المسدد: {{ paidSum | number:'1.0-2' }} ج.م
        </span>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الأصل أو المورد..."
      emptyMessage="لا توجد أقساط مطابقة"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      @if (row._raw.status === 'due') {
        <button type="button" class="btn btn-sm btn-success" (click)="openPayModal(row._raw)">
          <i class="bi bi-cash-coin ms-1"></i>
          سداد
        </button>
      } @else {
        <span class="badge bg-success-subtle text-success">تم السداد</span>
      }
    </ng-template>

    <!-- Pay Installment Modal -->
    <app-modal
      [isOpen]="payModalOpen"
      title="سداد قسط أصل"
      icon="bi-cash-stack text-success"
      (close)="payModalOpen = false"
    >
      @if (selectedInst) {
        <div class="alert alert-light border mb-3 small">
          <div><strong>الأصل:</strong> {{ assetName(selectedInst) }}</div>
          <div><strong>القسط رقم:</strong> #{{ selectedInst.installmentNumber }}</div>
          <div><strong>المبلغ المطلوب:</strong> <span class="text-danger fw-bold">{{ selectedInst.amount | number:'1.0-2' }} ج.م</span></div>
        </div>

        <div class="row g-3">
          <div class="col-12">
            <label class="form-label">الخزينة (الصرف منها) <span class="text-danger">*</span></label>
            <select class="form-select" [(ngModel)]="payForm.cashId">
              @for (s of safes; track s._id) {
                <option [value]="s._id">{{ s.name }} (الرصيد: {{ s.currentBalance | number:'1.0-2' }} ج.م)</option>
              }
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label">تاريخ السداد</label>
            <input type="date" class="form-control" [(ngModel)]="payForm.paidDate" />
          </div>
          <div class="col-md-6">
            <label class="form-label">ملاحظات</label>
            <input type="text" class="form-control" [(ngModel)]="payForm.notes" />
          </div>
        </div>
      }

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="payModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success" [disabled]="paying" (click)="confirmPay()">
          {{ paying ? 'جاري السداد...' : 'تأكيد السداد وصرف من الخزينة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class AssetInstallmentsComponent implements OnInit {
  private readonly assetsService = inject(AssetsService);
  private readonly financeService = inject(FinanceService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'assetName', label: 'الأصل', sortable: true },
    { key: 'supplierName', label: 'المورد' },
    { key: 'installmentNumber', label: 'رقم القسط', type: 'number', sortable: true },
    { key: 'dueDate', label: 'تاريخ الاستحقاق', type: 'date', sortable: true },
    { key: 'amount', label: 'القيمة', type: 'currency', sortable: true },
    { key: 'statusLabel', label: 'الحالة', type: 'badge' },
    { key: 'paidDate', label: 'تاريخ السداد', type: 'date' },
    { key: 'safeName', label: 'الخزينة' }
  ];

  statusFilter: 'all' | 'due' | 'paid' = 'all';
  installments: AssetInstallmentRecord[] = [];
  tableRows: any[] = [];
  safes: SafeRecord[] = [];

  loading = false;
  paying = false;
  payModalOpen = false;
  selectedInst: AssetInstallmentRecord | null = null;
  payForm = { cashId: '', paidDate: '', notes: '' };

  get dueSum(): number {
    return this.installments
      .filter((x) => x.status === 'due')
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
  }

  get paidSum(): number {
    return this.installments
      .filter((x) => x.status === 'paid')
      .reduce((s, x) => s + (Number(x.amount) || 0), 0);
  }

  ngOnInit(): void {
    this.financeService.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
    this.load();
  }

  assetName(inst: AssetInstallmentRecord): string {
    return typeof inst.assetId === 'object' && inst.assetId ? inst.assetId.name : '—';
  }

  setFilter(st: 'all' | 'due' | 'paid'): void {
    this.statusFilter = st;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.assetsService.getInstallments({ status: this.statusFilter }).subscribe({
      next: (res) => {
        this.installments = res.data || [];
        this.tableRows = this.installments.map((it) => ({
          ...it,
          assetName: this.assetName(it),
          supplierName: typeof it.supplierId === 'object' && it.supplierId ? it.supplierId.name : '—',
          statusLabel: it.status === 'paid' ? 'مسدد' : 'مستحق',
          safeName: typeof it.cashId === 'object' && it.cashId ? it.cashId.name : '—',
          _raw: it
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل الأقساط');
      }
    });
  }

  openPayModal(inst: AssetInstallmentRecord): void {
    this.selectedInst = inst;
    this.payForm = {
      cashId: this.safes[0]?._id || '',
      paidDate: new Date().toISOString().slice(0, 10),
      notes: ''
    };
    this.payModalOpen = true;
  }

  confirmPay(): void {
    if (!this.selectedInst || !this.payForm.cashId) {
      this.alert.error('يرجى اختيار الخزينة');
      return;
    }
    this.paying = true;
    this.assetsService.payInstallment(this.selectedInst._id, this.payForm).subscribe({
      next: (res) => {
        this.paying = false;
        this.payModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم سداد القسط بنجاح');
        this.load();
      },
      error: (err) => {
        this.paying = false;
        this.alert.error(err?.error?.message || 'تعذر سداد القسط');
      }
    });
  }
}
