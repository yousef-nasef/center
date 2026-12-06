import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AssetsService,
  AssetRecord,
  AssetStats,
  SupplierRecord,
  SupplierType
} from '../../../core/services/assets.service';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-assets-list',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الأصول والمشتريات</h2>
        <p>تسجيل أصول ومعدات السنتر (نقدي أو بالتقسيط الشهري) مع الربط التلقائي بدفتر الخزينة</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <select class="form-select form-select-sm" style="width: 150px" [(ngModel)]="paymentFilter" (ngModelChange)="loadAssets()">
          <option value="all">كل طرق الدفع</option>
          <option value="cash">نقدي</option>
          <option value="installments">تقسيط</option>
        </select>
        <button type="button" class="btn btn-primary btn-sm" (click)="openAdd()">
          <i class="bi bi-plus-circle ms-1"></i>
          شراء / إضافة أصل
        </button>
      </div>
    </div>

    <!-- Stat Cards -->
    <div class="row g-3 mb-3">
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي الأصول</div>
          <div class="fs-4 fw-bold text-primary">{{ stats?.totalAssets || 0 }}</div>
          <div class="small text-muted">عدد الموردين: {{ stats?.suppliersCount || 0 }}</div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي قيمة الأصول</div>
          <div class="fs-4 fw-bold text-dark">{{ stats?.totalCost || 0 | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي المسدد</div>
          <div class="fs-4 fw-bold text-success">{{ stats?.totalPaid || 0 | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
      <div class="col-sm-6 col-xl-3">
        <div class="cl-card p-3">
          <div class="text-muted small">الأقساط المستحقة المتبقية</div>
          <div class="fs-4 fw-bold text-danger">{{ stats?.dueAmount || 0 | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
          <div class="small text-muted">({{ stats?.dueCount || 0 }} قسط غير مسدد)</div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الأصل أو التصنيف أو المورد..."
      emptyMessage="لا توجد أصول مسجلة"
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

    <!-- Add / Edit Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات الأصل' : 'تسجيل أصل جديد'"
      icon="bi-pc-display text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-md-6">
          <label class="form-label">اسم الأصل <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" placeholder="مثال: جهاز بروجيكتور Epson" />
        </div>
        <div class="col-md-6">
          <label class="form-label">التصنيف <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.category" placeholder="مثال: أجهزة عرض / أثاث / تكييفات" />
        </div>

        <!-- Supplier Selection or Inline Creation -->
        <div class="col-12">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <label class="form-label mb-0">المورد</label>
            @if (!editingId) {
              <button
                type="button"
                class="btn btn-link btn-sm p-0 text-decoration-none"
                (click)="createInlineSupplier = !createInlineSupplier"
              >
                <i class="bi" [ngClass]="createInlineSupplier ? 'bi-list' : 'bi-plus-circle'"></i>
                {{ createInlineSupplier ? 'اختيار مورد حالي' : 'إضافة مورد جديد سريعاً' }}
              </button>
            }
          </div>

          @if (!createInlineSupplier || editingId) {
            <select class="form-select" [(ngModel)]="form.supplierId">
              <option value="">-- بدون مورد محدد --</option>
              @for (s of suppliers; track s._id) {
                <option [value]="s._id">{{ s.name }} ({{ s.phone }})</option>
              }
            </select>
          } @else {
            <div class="p-3 bg-light border rounded-3 row g-2">
              <div class="col-md-4">
                <input type="text" class="form-control form-control-sm" [(ngModel)]="newSupplier.name" placeholder="اسم المورد *" />
              </div>
              <div class="col-md-4">
                <input type="text" class="form-control form-control-sm" [(ngModel)]="newSupplier.phone" placeholder="هاتف 01xxxxxxxxx *" maxlength="11" />
              </div>
              <div class="col-md-4">
                <select class="form-select form-select-sm" [(ngModel)]="newSupplier.type">
                  <option value="devices">أجهزة ومعدات</option>
                  <option value="software">برمجيات</option>
                  <option value="printing">طباعة</option>
                  <option value="maintenance">صيانة</option>
                  <option value="financing">تمويل</option>
                  <option value="other">أخرى</option>
                </select>
              </div>
            </div>
          }
        </div>

        @if (!editingId) {
          <div class="col-md-4">
            <label class="form-label">تاريخ الشراء <span class="text-danger">*</span></label>
            <input type="date" class="form-control" [(ngModel)]="form.purchaseDate" />
          </div>
          <div class="col-md-4">
            <label class="form-label">التكلفة الإجمالية (ج.م) <span class="text-danger">*</span></label>
            <input type="number" class="form-control" [(ngModel)]="form.totalCost" min="1" />
          </div>
          <div class="col-md-4">
            <label class="form-label">طريقة الدفع</label>
            <div class="btn-group w-100" role="group">
              <button
                type="button"
                class="btn btn-sm"
                [ngClass]="form.paymentType === 'cash' ? 'btn-primary' : 'btn-outline-primary'"
                (click)="form.paymentType = 'cash'"
              >
                نقدي (كاش)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                [ngClass]="form.paymentType === 'installments' ? 'btn-primary' : 'btn-outline-primary'"
                (click)="form.paymentType = 'installments'"
              >
                تقسيط شهري
              </button>
            </div>
          </div>

          @if (form.paymentType === 'cash') {
            <div class="col-md-6">
              <label class="form-label">الخزينة (الصرف منها) <span class="text-danger">*</span></label>
              <select class="form-select" [(ngModel)]="form.cashId">
                @for (s of safes; track s._id) {
                  <option [value]="s._id">{{ s.name }} (الرصيد: {{ s.currentBalance | number:'1.0-2' }} ج.م)</option>
                }
              </select>
            </div>
          } @else {
            <div class="col-md-4">
              <label class="form-label">الدفعة المقدمة (ج.م)</label>
              <input type="number" class="form-control" [(ngModel)]="form.downPayment" min="0" />
            </div>
            <div class="col-md-4">
              <label class="form-label">عدد الأقساط الشهرية <span class="text-danger">*</span></label>
              <input type="number" class="form-control" [(ngModel)]="form.count" min="1" />
            </div>
            <div class="col-md-4">
              <label class="form-label">تاريخ أول قسط <span class="text-danger">*</span></label>
              <input type="date" class="form-control" [(ngModel)]="form.firstDate" />
            </div>
            @if ((form.downPayment || 0) > 0) {
              <div class="col-md-6">
                <label class="form-label">الخزينة (لسداد المقدم) <span class="text-danger">*</span></label>
                <select class="form-select" [(ngModel)]="form.cashId">
                  @for (s of safes; track s._id) {
                    <option [value]="s._id">{{ s.name }}</option>
                  }
                </select>
              </div>
            }
            <div class="col-12">
              <div class="alert alert-info py-2 mb-0 small">
                المبلغ المتبقي للتقسيط:
                <strong>{{ remainingForInstallments | number:'1.0-2' }} ج.م</strong>
                — قيمة القسط الشهري التقريبية:
                <strong>{{ monthlyInstallmentPreview | number:'1.0-2' }} ج.م</strong>
                × {{ form.count || 0 }} شهر
              </div>
            </div>
          }
        }

        <div class="col-12">
          <label class="form-label">ملاحظات</label>
          <textarea class="form-control" rows="2" [(ngModel)]="form.notes"></textarea>
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : (editingId ? 'حفظ التعديلات' : 'تسجيل الأصل') }}
        </button>
      </div>
    </app-modal>
  `
})
export class AssetsListComponent implements OnInit {
  private readonly assetsService = inject(AssetsService);
  private readonly financeService = inject(FinanceService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم الأصل', sortable: true },
    { key: 'category', label: 'التصنيف', sortable: true },
    { key: 'supplierName', label: 'المورد' },
    { key: 'purchaseDate', label: 'تاريخ الشراء', type: 'date', sortable: true },
    { key: 'paymentLabel', label: 'طريقة الدفع', type: 'badge' },
    { key: 'totalCost', label: 'التكلفة', type: 'currency', sortable: true },
    { key: 'paidAmount', label: 'المسدد', type: 'currency' },
    { key: 'remainingAmount', label: 'المتبقي', type: 'currency' }
  ];

  stats: AssetStats | null = null;
  assets: AssetRecord[] = [];
  tableRows: any[] = [];
  suppliers: SupplierRecord[] = [];
  safes: SafeRecord[] = [];

  paymentFilter = 'all';
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;
  createInlineSupplier = false;

  form: any = {};
  newSupplier: { name: string; phone: string; type: SupplierType } = {
    name: '',
    phone: '',
    type: 'devices'
  };

  get remainingForInstallments(): number {
    return Math.max(0, (Number(this.form.totalCost) || 0) - (Number(this.form.downPayment) || 0));
  }

  get monthlyInstallmentPreview(): number {
    const c = Number(this.form.count) || 0;
    return c > 0 ? this.remainingForInstallments / c : 0;
  }

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loadStats();
    this.loadAssets();
    this.assetsService.getSuppliers().subscribe({ next: (r) => (this.suppliers = r.data || []) });
    this.financeService.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
  }

  loadStats(): void {
    this.assetsService.getStats().subscribe({ next: (r) => (this.stats = r.data) });
  }

  loadAssets(): void {
    this.loading = true;
    this.assetsService.getAssets({ paymentType: this.paymentFilter }).subscribe({
      next: (res) => {
        this.assets = res.data || [];
        this.tableRows = this.assets.map((a) => ({
          ...a,
          supplierName: typeof a.supplierId === 'object' && a.supplierId ? a.supplierId.name : '—',
          paymentLabel: a.paymentType === 'cash' ? 'نقدي' : `تقسيط (${a.count})`,
          _raw: a
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل الأصول');
      }
    });
  }

  openAdd(): void {
    const today = new Date().toISOString().slice(0, 10);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    this.editingId = null;
    this.createInlineSupplier = false;
    this.newSupplier = { name: '', phone: '', type: 'devices' };
    this.form = {
      name: '',
      category: '',
      supplierId: '',
      purchaseDate: today,
      totalCost: 0,
      paymentType: 'cash',
      downPayment: 0,
      count: 6,
      firstDate: nextMonth.toISOString().slice(0, 10),
      cashId: this.safes[0]?._id || '',
      notes: ''
    };
    this.modalOpen = true;
  }

  openEdit(a: AssetRecord): void {
    this.editingId = a._id || null;
    this.createInlineSupplier = false;
    this.form = {
      name: a.name,
      category: a.category,
      supplierId: typeof a.supplierId === 'object' && a.supplierId ? a.supplierId._id : a.supplierId || '',
      notes: a.notes || ''
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name?.trim() || !this.form.category?.trim()) {
      this.alert.error('يرجى إدخال اسم الأصل والتصنيف');
      return;
    }

    const payload: Record<string, any> = { ...this.form };
    if (!this.editingId && this.createInlineSupplier) {
      if (!this.newSupplier.name.trim() || !this.newSupplier.phone.trim()) {
        this.alert.error('يرجى إدخال اسم وهاتف المورد الجديد');
        return;
      }
      payload['supplierId'] = null;
      payload['newSupplier'] = { ...this.newSupplier };
    }

    this.saving = true;
    const req$ = this.editingId
      ? this.assetsService.updateAsset(this.editingId, payload)
      : this.assetsService.createAsset(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الأصل');
      }
    });
  }

  async remove(a: AssetRecord): Promise<void> {
    if (!a._id) return;
    const ok = await this.alert.confirmDelete(`الأصل "${a.name}"`);
    if (!ok) return;
    this.assetsService.deleteAsset(a._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف بنجاح');
        this.loadAll();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الأصل')
    });
  }
}
