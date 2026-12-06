import { Component, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcademicService } from '../../../core/services/academic.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import {
  Book,
  BookDelivery,
  DataTableColumn,
  DataTableQuery
} from '../../../core/models/api.models';

@Component({
  selector: 'app-books',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>مخزون الكتب والمذكرات وتسليم الطلاب</h2>
        <p>متابعة الكميات المتاحة وتسليم الكتب للطلاب مع الترحيل الفوري للخزينة</p>
      </div>
      <div class="d-flex gap-2 no-print">
        <button
          type="button"
          class="btn btn-success d-inline-flex align-items-center gap-1"
          (click)="openDeliveryModal()"
        >
          <i class="bi bi-bag-check"></i>
          <span>تسليم كتاب لطالب</span>
        </button>
        <button
          type="button"
          class="btn btn-primary d-inline-flex align-items-center gap-1"
          (click)="openCreateBook()"
        >
          <i class="bi bi-plus-lg"></i>
          <span>إضافة كتاب / مذكرة</span>
        </button>
      </div>
    </div>

    <!-- Tabs -->
    <ul class="nav nav-pills mb-3 gap-2 no-print">
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="activeTab === 'inventory'"
          (click)="activeTab = 'inventory'"
        >
          <i class="bi bi-box-seam ms-1"></i>
          مخزون الكتب ({{ booksTotal }})
        </button>
      </li>
      <li class="nav-item">
        <button
          type="button"
          class="nav-link fw-semibold"
          [class.active]="activeTab === 'deliveries'"
          (click)="switchToDeliveries()"
        >
          <i class="bi bi-receipt ms-1"></i>
          سجل تسليم الكتب ({{ deliveriesTotal }})
        </button>
      </li>
    </ul>

    <!-- Inventory Tab -->
    @if (activeTab === 'inventory') {
      <app-data-table
        [columns]="bookColumns"
        [data]="books"
        [total]="booksTotal"
        [loading]="booksLoading"
        [serverSide]="true"
        [cellTemplates]="bookCellTemplates"
        [actionsTemplate]="bookActionsTpl"
        searchPlaceholder="ابحث باسم الكتاب أو المذكرة..."
        emptyMessage="لا توجد كتب أو مذكرات في المخزون"
        (queryChange)="onBooksQueryChange($event)"
      ></app-data-table>
    }

    <!-- Deliveries Log Tab -->
    @if (activeTab === 'deliveries') {
      <app-data-table
        [columns]="deliveryColumns"
        [data]="deliveries"
        [total]="deliveriesTotal"
        [loading]="deliveriesLoading"
        [serverSide]="true"
        [actionsTemplate]="deliveryActionsTpl"
        searchPlaceholder="ابحث باسم الطالب أو الكتاب أو الملاحظات..."
        emptyMessage="لا توجد عمليات تسليم كتب مسجلة"
        (queryChange)="onDeliveriesQueryChange($event)"
      ></app-data-table>
    }

    <ng-template #availableQtyTpl let-row>
      <span
        class="badge rounded-pill px-3 py-2"
        [ngClass]="
          (row.availableQty ?? 0) > 5
            ? 'bg-success-subtle text-success'
            : (row.availableQty ?? 0) > 0
              ? 'bg-warning-subtle text-warning-emphasis'
              : 'bg-danger-subtle text-danger'
        "
      >
        {{ row.availableQty ?? 0 }} نسخة
      </span>
    </ng-template>

    <ng-template #bookActionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <button
          type="button"
          class="btn btn-sm btn-outline-success"
          title="تسليم لطالب"
          [disabled]="(row.availableQty ?? 0) <= 0"
          (click)="openDeliveryModal(row)"
        >
          <i class="bi bi-bag-check"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-primary" title="تعديل" (click)="openEditBook(row)">
          <i class="bi bi-pencil-square"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" title="حذف" (click)="deleteBook(row)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <ng-template #deliveryActionsTpl let-row>
      <button
        type="button"
        class="btn btn-sm btn-outline-danger"
        title="حذف وإعادة للمخزون"
        (click)="deleteDelivery(row)"
      >
        <i class="bi bi-trash"></i>
      </button>
    </ng-template>

    <!-- Add/Edit Book Modal -->
    <app-modal
      [isOpen]="bookModalOpen"
      [title]="editingBookId ? 'تعديل بيانات الكتاب' : 'إضافة كتاب / مذكرة'"
      icon="bi-book-half text-primary"
      (close)="bookModalOpen = false"
    >
      <form (ngSubmit)="saveBook()" id="bookForm" novalidate>
        <div class="mb-3">
          <label class="form-label">اسم الكتاب / المذكرة <span class="text-danger">*</span></label>
          <input
            type="text"
            class="form-control"
            name="name"
            [(ngModel)]="bookForm.name"
            required
            placeholder="مثال: مذكرة الفيزياء - الترم الأول"
          />
        </div>
        <div class="row g-3">
          <div class="col-12 col-sm-6">
            <label class="form-label">سعر البيع (ج.م) <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="salePrice"
              [(ngModel)]="bookForm.salePrice"
              required
              min="0"
            />
          </div>
          <div class="col-12 col-sm-6">
            <label class="form-label">الكمية المستلمة <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="qtyReceived"
              [(ngModel)]="bookForm.qtyReceived"
              required
              min="0"
            />
          </div>
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="bookModalOpen = false">إلغاء</button>
        <button type="submit" form="bookForm" class="btn btn-primary px-4" [disabled]="savingBook">
          @if (savingBook) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingBookId ? 'حفظ التعديل' : 'إضافة للمخزون' }}
        </button>
      </div>
    </app-modal>

    <!-- Book Delivery Modal -->
    <app-modal
      [isOpen]="deliveryModalOpen"
      title="تسليم كتاب / مذكرة لطالب"
      icon="bi-bag-check text-success"
      size="lg"
      (close)="deliveryModalOpen = false"
    >
      <form (ngSubmit)="saveDelivery()" id="deliveryForm" novalidate>
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label">الطالب <span class="text-danger">*</span></label>
            <select class="form-select" name="studentId" [(ngModel)]="deliveryForm.studentId" required>
              <option value="">-- اختر الطالب --</option>
              @for (st of lookupStudents; track st._id) {
                <option [value]="st._id">{{ st.name }} {{ st.barcode ? '(' + st.barcode + ')' : '' }}</option>
              }
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الكتاب / المذكرة <span class="text-danger">*</span></label>
            <select
              class="form-select"
              name="bookId"
              [(ngModel)]="deliveryForm.bookId"
              (ngModelChange)="onDeliveryBookChange($event)"
              required
            >
              <option value="">-- اختر الكتاب --</option>
              @for (b of lookupBooks; track b._id) {
                <option [value]="b._id" [disabled]="(b.availableQty ?? 0) <= 0">
                  {{ b.name }} — متاح: {{ b.availableQty ?? 0 }} ({{ b.salePrice }} ج.م)
                </option>
              }
            </select>
          </div>

          <div class="col-12 col-md-4">
            <label class="form-label">السعر (ج.م)</label>
            <input
              type="number"
              class="form-control"
              name="price"
              [(ngModel)]="deliveryForm.price"
              min="0"
              required
            />
          </div>

          <div class="col-12 col-md-4">
            <label class="form-label">المدفوع (ج.م) <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="paid"
              [(ngModel)]="deliveryForm.paid"
              min="0"
              [max]="deliveryForm.price"
              required
            />
          </div>

          <div class="col-12 col-md-4">
            <label class="form-label">المتبقي (ج.م)</label>
            <input
              type="number"
              class="form-control bg-light fw-bold"
              [value]="deliveryRemaining"
              readonly
            />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الخزينة <span class="text-danger">*</span></label>
            <select class="form-select" name="cashId" [(ngModel)]="deliveryForm.cashId" required>
              <option value="">-- اختر الخزينة --</option>
              @for (s of lookupSafes; track s._id) {
                <option [value]="s._id">{{ s.name }}</option>
              }
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">ملاحظات</label>
            <input
              type="text"
              class="form-control"
              name="notes"
              [(ngModel)]="deliveryForm.notes"
              placeholder="ملاحظات اختيارية..."
            />
          </div>
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="deliveryModalOpen = false">إلغاء</button>
        <button type="submit" form="deliveryForm" class="btn btn-success px-4" [disabled]="savingDelivery">
          @if (savingDelivery) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          تأكيد التسليم والترحيل للخزينة
        </button>
      </div>
    </app-modal>
  `
})
export class BooksComponent implements OnInit {
  private readonly academic = inject(AcademicService);
  private readonly alert = inject(AlertService);

  @ViewChild('availableQtyTpl', { static: true }) availableQtyTpl!: TemplateRef<any>;

  activeTab: 'inventory' | 'deliveries' = 'inventory';

  books: Book[] = [];
  booksTotal = 0;
  booksLoading = false;
  booksQuery: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };

  deliveries: BookDelivery[] = [];
  deliveriesTotal = 0;
  deliveriesLoading = false;
  deliveriesQuery: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };

  bookModalOpen = false;
  editingBookId: string | null = null;
  savingBook = false;
  bookForm = { name: '', salePrice: 0, qtyReceived: 0 };

  deliveryModalOpen = false;
  savingDelivery = false;
  lookupBooks: Book[] = [];
  lookupStudents: Array<{ _id: string; name: string; barcode?: string; phone?: string }> = [];
  lookupSafes: Array<{ _id: string; name: string; balance: number }> = [];
  deliveryForm = { studentId: '', bookId: '', price: 0, paid: 0, cashId: '', notes: '' };

  bookCellTemplates: Record<string, TemplateRef<any>> = {};

  readonly bookColumns: DataTableColumn[] = [
    { key: 'name', label: 'اسم الكتاب / المذكرة', sortable: true },
    { key: 'salePrice', label: 'سعر البيع', sortable: true, type: 'currency' },
    { key: 'qtyReceived', label: 'الكمية المستلمة', sortable: true, type: 'number' },
    { key: 'qtyDelivered', label: 'المُسلم للطلاب', sortable: true, type: 'number' },
    { key: 'availableQty', label: 'المتاح بالمخزون', sortable: true }
  ];

  readonly deliveryColumns: DataTableColumn[] = [
    { key: 'deliveryDate', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'studentId.name', label: 'الطالب', sortable: false },
    { key: 'bookId.name', label: 'الكتاب / المذكرة', sortable: false },
    { key: 'price', label: 'السعر', sortable: true, type: 'currency' },
    { key: 'paid', label: 'المدفوع', sortable: true, type: 'currency' },
    { key: 'remaining', label: 'المتبقي', sortable: true, type: 'currency' },
    { key: 'cashId.name', label: 'الخزينة', sortable: false },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  get deliveryRemaining(): number {
    return Math.max(0, (Number(this.deliveryForm.price) || 0) - (Number(this.deliveryForm.paid) || 0));
  }

  ngOnInit(): void {
    this.bookCellTemplates = { availableQty: this.availableQtyTpl };
    this.loadBooks();
    this.loadDeliveries();
  }

  onBooksQueryChange(q: DataTableQuery): void {
    this.booksQuery = q;
    this.loadBooks();
  }

  onDeliveriesQueryChange(q: DataTableQuery): void {
    this.deliveriesQuery = q;
    this.loadDeliveries();
  }

  switchToDeliveries(): void {
    this.activeTab = 'deliveries';
    this.loadDeliveries();
  }

  loadBooks(): void {
    this.booksLoading = true;
    this.academic.getBooks(this.booksQuery).subscribe({
      next: (res) => {
        this.books = res.data || [];
        this.booksTotal = res.total || 0;
        this.booksLoading = false;
      },
      error: (err) => {
        this.booksLoading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل الكتب');
      }
    });
  }

  loadDeliveries(): void {
    this.deliveriesLoading = true;
    this.academic.getBookDeliveries(this.deliveriesQuery).subscribe({
      next: (res) => {
        this.deliveries = res.data || [];
        this.deliveriesTotal = res.total || 0;
        this.deliveriesLoading = false;
      },
      error: () => {
        this.deliveriesLoading = false;
      }
    });
  }

  openCreateBook(): void {
    this.editingBookId = null;
    this.bookForm = { name: '', salePrice: 0, qtyReceived: 0 };
    this.bookModalOpen = true;
  }

  openEditBook(row: Book): void {
    this.editingBookId = row._id || null;
    this.bookForm = {
      name: row.name,
      salePrice: row.salePrice,
      qtyReceived: row.qtyReceived
    };
    this.bookModalOpen = true;
  }

  saveBook(): void {
    if (!this.bookForm.name.trim()) {
      this.alert.error('يرجى إدخال اسم الكتاب');
      return;
    }
    this.savingBook = true;
    const payload = {
      name: this.bookForm.name.trim(),
      salePrice: Number(this.bookForm.salePrice),
      qtyReceived: Number(this.bookForm.qtyReceived)
    };
    const req$ = this.editingBookId
      ? this.academic.updateBook(this.editingBookId, payload)
      : this.academic.createBook(payload);

    req$.subscribe({
      next: (res) => {
        this.savingBook = false;
        this.bookModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم حفظ الكتاب بنجاح');
        this.loadBooks();
      },
      error: (err) => {
        this.savingBook = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الكتاب');
      }
    });
  }

  async deleteBook(row: Book): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`الكتاب "${row.name}"`))) return;
    this.academic.deleteBook(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.loadBooks();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الكتاب')
    });
  }

  openDeliveryModal(preselectedBook?: Book): void {
    this.academic.getBookDeliveryLookups().subscribe({
      next: (res) => {
        this.lookupBooks = res.data?.books || [];
        this.lookupStudents = res.data?.students || [];
        this.lookupSafes = res.data?.safes || [];

        const defaultSafe = this.lookupSafes[0]?._id || '';
        this.deliveryForm = {
          studentId: '',
          bookId: preselectedBook?._id || '',
          price: preselectedBook ? preselectedBook.salePrice : 0,
          paid: preselectedBook ? preselectedBook.salePrice : 0,
          cashId: defaultSafe,
          notes: ''
        };
        this.deliveryModalOpen = true;
      },
      error: () => this.alert.error('تعذر تحميل بيانات التسليم')
    });
  }

  onDeliveryBookChange(bookId: string): void {
    const found = this.lookupBooks.find((b) => b._id === bookId);
    if (found) {
      this.deliveryForm.price = found.salePrice;
      this.deliveryForm.paid = found.salePrice;
    }
  }

  saveDelivery(): void {
    if (!this.deliveryForm.studentId || !this.deliveryForm.bookId || !this.deliveryForm.cashId) {
      this.alert.error('يرجى اختيار الطالب والكتاب والخزينة');
      return;
    }
    this.savingDelivery = true;
    this.academic
      .createBookDelivery({
        studentId: this.deliveryForm.studentId,
        bookId: this.deliveryForm.bookId,
        price: Number(this.deliveryForm.price),
        paid: Number(this.deliveryForm.paid),
        cashId: this.deliveryForm.cashId,
        notes: this.deliveryForm.notes.trim()
      })
      .subscribe({
        next: (res) => {
          this.savingDelivery = false;
          this.deliveryModalOpen = false;
          this.alert.toastSuccess(res.message || 'تم تسليم الكتاب بنجاح');
          this.loadBooks();
          this.loadDeliveries();
        },
        error: (err) => {
          this.savingDelivery = false;
          this.alert.error(err?.error?.message || 'تعذر إتمام عملية التسليم');
        }
      });
  }

  async deleteDelivery(row: BookDelivery): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete('سجل التسليم هذا (سيتم إعادة النسخة للمخزون)'))) return;
    this.academic.deleteBookDelivery(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف وإعادة النسخة للمخزون');
        this.loadBooks();
        this.loadDeliveries();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف سجل التسليم')
    });
  }
}
