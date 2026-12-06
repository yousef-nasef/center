import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AssetsService, SupplierRecord, SupplierType } from '../../../core/services/assets.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الموردون</h2>
        <p>إدارة موردي الأجهزة والبرمجيات والصيانة ومتابعة المشتريات والمديونيات المتبقية</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <select class="form-select form-select-sm" style="width: 170px" [(ngModel)]="typeFilter" (ngModelChange)="load()">
          <option value="all">كل التصنيفات</option>
          @for (t of supplierTypes; track t.value) {
            <option [value]="t.value">{{ t.label }}</option>
          }
        </select>
        <button type="button" class="btn btn-primary btn-sm" (click)="openAdd()">
          <i class="bi bi-plus-circle ms-1"></i>
          إضافة مورد
        </button>
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي الموردين</div>
          <div class="fs-4 fw-bold text-primary">{{ suppliers.length }}</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي المشتريات</div>
          <div class="fs-4 fw-bold text-dark">{{ totalPurchasesSum | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="cl-card p-3">
          <div class="text-muted small">إجمالي المديونيات المتبقية</div>
          <div class="fs-4 fw-bold text-danger">{{ totalDebtSum | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span></div>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم المورد أو الهاتف أو العنوان..."
      emptyMessage="لا يوجد موردون مسجلون"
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
      [title]="editingId ? 'تعديل بيانات المورد' : 'إضافة مورد جديد'"
      icon="bi-truck text-primary"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-md-6">
          <label class="form-label">اسم المورد <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" placeholder="مثال: شركة النور للأجهزة" />
        </div>
        <div class="col-md-6">
          <label class="form-label">رقم الهاتف <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.phone" placeholder="01xxxxxxxxx" maxlength="11" />
        </div>
        <div class="col-md-6">
          <label class="form-label">التصنيف</label>
          <select class="form-select" [(ngModel)]="form.type">
            @for (t of supplierTypes; track t.value) {
              <option [value]="t.value">{{ t.label }}</option>
            }
          </select>
        </div>
        <div class="col-md-6">
          <label class="form-label">العنوان</label>
          <input type="text" class="form-control" [(ngModel)]="form.address" />
        </div>
        <div class="col-12">
          <label class="form-label">ملاحظات</label>
          <textarea class="form-control" rows="2" [(ngModel)]="form.notes"></textarea>
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : (editingId ? 'حفظ التعديلات' : 'إضافة المورد') }}
        </button>
      </div>
    </app-modal>
  `
})
export class SuppliersComponent implements OnInit {
  private readonly assetsService = inject(AssetsService);
  private readonly alert = inject(AlertService);

  readonly supplierTypes: Array<{ value: SupplierType; label: string }> = [
    { value: 'devices', label: 'أجهزة ومعدات' },
    { value: 'software', label: 'برمجيات وأنظمة' },
    { value: 'printing', label: 'طباعة ومذكرات' },
    { value: 'maintenance', label: 'صيانة' },
    { value: 'financing', label: 'تمويل وتقسيط' },
    { value: 'other', label: 'أخرى' }
  ];

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم المورد', sortable: true },
    { key: 'phone', label: 'الهاتف' },
    { key: 'typeLabel', label: 'التصنيف', type: 'badge' },
    { key: 'assetCount', label: 'عدد الأصول', type: 'number', sortable: true },
    { key: 'totalPurchases', label: 'إجمالي المشتريات', type: 'currency', sortable: true },
    { key: 'remainingDebt', label: 'المديونية المتبقية', type: 'currency', sortable: true },
    { key: 'address', label: 'العنوان' }
  ];

  suppliers: SupplierRecord[] = [];
  tableRows: any[] = [];
  typeFilter = 'all';
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;

  form: Partial<SupplierRecord> = {
    name: '',
    phone: '',
    address: '',
    type: 'devices',
    notes: ''
  };

  get totalPurchasesSum(): number {
    return this.suppliers.reduce((s, x) => s + (Number(x.totalPurchases) || 0), 0);
  }

  get totalDebtSum(): number {
    return this.suppliers.reduce((s, x) => s + (Number(x.remainingDebt) || 0), 0);
  }

  ngOnInit(): void {
    this.load();
  }

  typeLabel(type: string): string {
    return this.supplierTypes.find((t) => t.value === type)?.label || 'أخرى';
  }

  load(): void {
    this.loading = true;
    this.assetsService.getSuppliers({ type: this.typeFilter }).subscribe({
      next: (res) => {
        this.suppliers = res.data || [];
        this.tableRows = this.suppliers.map((s) => ({
          ...s,
          typeLabel: this.typeLabel(s.type),
          _raw: s
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل الموردين');
      }
    });
  }

  openAdd(): void {
    this.editingId = null;
    this.form = { name: '', phone: '', address: '', type: 'devices', notes: '' };
    this.modalOpen = true;
  }

  openEdit(s: SupplierRecord): void {
    this.editingId = s._id || null;
    this.form = {
      name: s.name,
      phone: s.phone,
      address: s.address || '',
      type: s.type || 'other',
      notes: s.notes || ''
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name?.trim() || !this.form.phone?.trim()) {
      this.alert.error('يرجى إدخال اسم المورد ورقم الهاتف');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.assetsService.updateSupplier(this.editingId, this.form)
      : this.assetsService.createSupplier(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ بيانات المورد');
      }
    });
  }

  async remove(s: SupplierRecord): Promise<void> {
    if (!s._id) return;
    const ok = await this.alert.confirmDelete(`المورد "${s.name}"`);
    if (!ok) return;
    this.assetsService.deleteSupplier(s._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف بنجاح');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المورد')
    });
  }
}
