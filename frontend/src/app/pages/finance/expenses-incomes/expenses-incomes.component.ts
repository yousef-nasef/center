import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-expenses-incomes',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>المصروفات والإيرادات الأخرى وبنودها</h2>
        <p>إدارة بنود المصروفات والإيرادات وتسجيل الحركات المالية المرتبطة بالخزائن</p>
      </div>
      <div class="d-flex flex-wrap gap-2 no-print">
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="typesModalOpen = true">
          <i class="bi bi-tags ms-1"></i>
          إدارة البنود
        </button>
        <button type="button" class="btn btn-danger btn-sm" (click)="openExpenseModal()">
          <i class="bi bi-dash-circle ms-1"></i>
          تسجيل مصروف
        </button>
        <button type="button" class="btn btn-success btn-sm" (click)="openIncomeModal()">
          <i class="bi bi-plus-circle ms-1"></i>
          تسجيل إيراد
        </button>
      </div>
    </div>

    <ul class="nav nav-pills mb-3 gap-2 no-print">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="tab === 'expenses'"
          (click)="tab = 'expenses'"
        >
          المصروفات ({{ expenses.length }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="tab === 'incomes'"
          (click)="tab = 'incomes'"
        >
          الإيرادات الأخرى ({{ incomes.length }})
        </button>
      </li>
    </ul>

    @if (tab === 'expenses') {
      <app-data-table
        [columns]="expenseColumns"
        [data]="expenses"
        [loading]="loading"
        [serverSide]="false"
        [actionsTemplate]="expActionsTpl"
        searchPlaceholder="ابحث في المصروفات..."
        emptyMessage="لا توجد مصروفات مسجلة"
      ></app-data-table>

      <ng-template #expActionsTpl let-row>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteExpense(row)">
          <i class="bi bi-trash"></i>
        </button>
      </ng-template>
    } @else {
      <app-data-table
        [columns]="incomeColumns"
        [data]="incomes"
        [loading]="loading"
        [serverSide]="false"
        [actionsTemplate]="incActionsTpl"
        searchPlaceholder="ابحث في الإيرادات..."
        emptyMessage="لا توجد إيرادات مسجلة"
      ></app-data-table>

      <ng-template #incActionsTpl let-row>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="deleteIncome(row)">
          <i class="bi bi-trash"></i>
        </button>
      </ng-template>
    }

    <!-- Add Expense Modal -->
    <app-modal [isOpen]="expModalOpen" title="تسجيل مصروف جديد" icon="bi-dash-circle text-danger" (close)="expModalOpen = false">
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">بند المصروف <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="expForm.expenseTypeId">
            <option value="">-- اختر البند --</option>
            @for (t of expenseTypes; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">المبلغ (ج.م) <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="expForm.amount" min="1" />
        </div>
        <div class="col-6">
          <label class="form-label">الخزينة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="expForm.cashId">
            @for (s of safes; track s._id) {
              <option [value]="s._id">{{ s.name }} (المتاح: {{ s.currentBalance | number }})</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">التاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="expForm.date" />
        </div>
        <div class="col-6">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" [(ngModel)]="expForm.notes" />
        </div>
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="expModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-danger" (click)="saveExpense()" [disabled]="saving">حفظ المصروف</button>
      </div>
    </app-modal>

    <!-- Add Income Modal -->
    <app-modal [isOpen]="incModalOpen" title="تسجيل إيراد جديد" icon="bi-plus-circle text-success" (close)="incModalOpen = false">
      <div class="row g-3">
        <div class="col-12">
          <label class="form-label">بند الإيراد <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="incForm.incomeTypeId">
            <option value="">-- اختر البند --</option>
            @for (t of incomeTypes; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">المبلغ (ج.م) <span class="text-danger">*</span></label>
          <input type="number" class="form-control" [(ngModel)]="incForm.amount" min="1" />
        </div>
        <div class="col-6">
          <label class="form-label">الخزينة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="incForm.cashId">
            @for (s of safes; track s._id) {
              <option [value]="s._id">{{ s.name }}</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label">التاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="incForm.date" />
        </div>
        <div class="col-6">
          <label class="form-label">ملاحظات</label>
          <input type="text" class="form-control" [(ngModel)]="incForm.notes" />
        </div>
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="incModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success" (click)="saveIncome()" [disabled]="saving">حفظ الإيراد</button>
      </div>
    </app-modal>

    <!-- Manage Types Modal -->
    <app-modal [isOpen]="typesModalOpen" title="إدارة بنود المصروفات والإيرادات" icon="bi-tags text-primary" size="lg" (close)="typesModalOpen = false">
      <div class="row g-4">
        <div class="col-12 col-md-6">
          <h6 class="fw-bold text-danger">بنود المصروفات</h6>
          <div class="input-group input-group-sm mb-2">
            <input type="text" class="form-control" [(ngModel)]="newExpenseType" placeholder="اسم بند مصروف..." />
            <button type="button" class="btn btn-danger" (click)="addExpenseType()">إضافة</button>
          </div>
          <ul class="list-group list-group-flush border rounded-3">
            @for (t of expenseTypes; track t._id) {
              <li class="list-group-item d-flex justify-content-between align-items-center py-2">
                <span>{{ t.name }}</span>
                <button type="button" class="btn btn-sm btn-link text-danger p-0" (click)="deleteExpenseType(t._id)">
                  <i class="bi bi-trash"></i>
                </button>
              </li>
            }
          </ul>
        </div>

        <div class="col-12 col-md-6">
          <h6 class="fw-bold text-success">بنود الإيرادات</h6>
          <div class="input-group input-group-sm mb-2">
            <input type="text" class="form-control" [(ngModel)]="newIncomeType" placeholder="اسم بند إيراد..." />
            <button type="button" class="btn btn-success" (click)="addIncomeType()">إضافة</button>
          </div>
          <ul class="list-group list-group-flush border rounded-3">
            @for (t of incomeTypes; track t._id) {
              <li class="list-group-item d-flex justify-content-between align-items-center py-2">
                <span>{{ t.name }}</span>
                <button type="button" class="btn btn-sm btn-link text-danger p-0" (click)="deleteIncomeType(t._id)">
                  <i class="bi bi-trash"></i>
                </button>
              </li>
            }
          </ul>
        </div>
      </div>
      <div modal-footer>
        <button type="button" class="btn btn-secondary" (click)="typesModalOpen = false">إغلاق</button>
      </div>
    </app-modal>
  `
})
export class ExpensesIncomesComponent implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly alert = inject(AlertService);

  tab: 'expenses' | 'incomes' = 'expenses';
  expenses: any[] = [];
  incomes: any[] = [];
  expenseTypes: Array<{ _id: string; name: string }> = [];
  incomeTypes: Array<{ _id: string; name: string }> = [];
  safes: SafeRecord[] = [];
  loading = false;
  saving = false;

  expModalOpen = false;
  expForm = { expenseTypeId: '', amount: 0, cashId: '', date: new Date().toISOString().slice(0, 10), notes: '' };

  incModalOpen = false;
  incForm = { incomeTypeId: '', amount: 0, cashId: '', date: new Date().toISOString().slice(0, 10), notes: '' };

  typesModalOpen = false;
  newExpenseType = '';
  newIncomeType = '';

  readonly expenseColumns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'expenseTypeId.name', label: 'البند', sortable: false },
    { key: 'amount', label: 'المبلغ', sortable: true, type: 'currency' },
    { key: 'cashId.name', label: 'الخزينة', sortable: false },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  readonly incomeColumns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'incomeTypeId.name', label: 'البند', sortable: false },
    { key: 'amount', label: 'المبلغ', sortable: true, type: 'currency' },
    { key: 'cashId.name', label: 'الخزينة', sortable: false },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  ngOnInit(): void {
    this.loadTypes();
    this.loadSafes();
    this.loadData();
  }

  loadSafes(): void {
    this.finance.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
  }

  loadTypes(): void {
    this.finance.getExpenseTypes().subscribe({ next: (r) => (this.expenseTypes = r.data || []) });
    this.finance.getIncomeTypes().subscribe({ next: (r) => (this.incomeTypes = r.data || []) });
  }

  loadData(): void {
    this.loading = true;
    this.finance.getExpenses({ limit: 'all' }).subscribe({ next: (r) => (this.expenses = r.data || []) });
    this.finance.getIncomes({ limit: 'all' }).subscribe({
      next: (r) => {
        this.incomes = r.data || [];
        this.loading = false;
      },
      error: () => (this.loading = false)
    });
  }

  openExpenseModal(): void {
    this.expForm = {
      expenseTypeId: this.expenseTypes[0]?._id || '',
      amount: 0,
      cashId: this.safes[0]?._id || '',
      date: new Date().toISOString().slice(0, 10),
      notes: ''
    };
    this.expModalOpen = true;
  }

  saveExpense(): void {
    if (!this.expForm.expenseTypeId || !this.expForm.cashId || !(this.expForm.amount > 0)) {
      this.alert.error('يرجى استكمال بيانات المصروف');
      return;
    }
    this.saving = true;
    this.finance.createExpense(this.expForm).subscribe({
      next: (res) => {
        this.saving = false;
        this.expModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم تسجيل المصروف');
        this.loadSafes();
        this.loadData();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر تسجيل المصروف');
      }
    });
  }

  async deleteExpense(row: any): Promise<void> {
    if (!(await this.alert.confirmDelete('هذا المصروف'))) return;
    this.finance.deleteExpense(row._id).subscribe({
      next: () => {
        this.alert.toastSuccess('تم الحذف');
        this.loadSafes();
        this.loadData();
      }
    });
  }

  openIncomeModal(): void {
    this.incForm = {
      incomeTypeId: this.incomeTypes[0]?._id || '',
      amount: 0,
      cashId: this.safes[0]?._id || '',
      date: new Date().toISOString().slice(0, 10),
      notes: ''
    };
    this.incModalOpen = true;
  }

  saveIncome(): void {
    if (!this.incForm.incomeTypeId || !this.incForm.cashId || !(this.incForm.amount > 0)) {
      this.alert.error('يرجى استكمال بيانات الإيراد');
      return;
    }
    this.saving = true;
    this.finance.createIncome(this.incForm).subscribe({
      next: (res) => {
        this.saving = false;
        this.incModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم تسجيل الإيراد');
        this.loadSafes();
        this.loadData();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر تسجيل الإيراد');
      }
    });
  }

  async deleteIncome(row: any): Promise<void> {
    if (!(await this.alert.confirmDelete('هذا الإيراد'))) return;
    this.finance.deleteIncome(row._id).subscribe({
      next: () => {
        this.alert.toastSuccess('تم الحذف');
        this.loadSafes();
        this.loadData();
      }
    });
  }

  addExpenseType(): void {
    if (!this.newExpenseType.trim()) return;
    this.finance.createExpenseType(this.newExpenseType.trim()).subscribe({
      next: () => {
        this.newExpenseType = '';
        this.loadTypes();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة البند')
    });
  }

  deleteExpenseType(id: string): void {
    this.finance.deleteExpenseType(id).subscribe({
      next: () => this.loadTypes(),
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف البند')
    });
  }

  addIncomeType(): void {
    if (!this.newIncomeType.trim()) return;
    this.finance.createIncomeType(this.newIncomeType.trim()).subscribe({
      next: () => {
        this.newIncomeType = '';
        this.loadTypes();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة البند')
    });
  }

  deleteIncomeType(id: string): void {
    this.finance.deleteIncomeType(id).subscribe({
      next: () => this.loadTypes(),
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف البند')
    });
  }
}
