import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FinanceService, FeeStatusRow, SafeRecord } from '../../../core/services/finance.service';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { Group } from '../../../core/models/api.models';

@Component({
  selector: 'app-course-fees',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>تحصيل مصروفات المجموعات (شهري / بالحصة)</h2>
        <p>متابعة حالة السداد، التحصيل الفردي أو المتعدد، وطباعة إيصال حراري 80mm</p>
      </div>
      @if (filterMode === 'student' && unpaidRows.length > 1) {
        <button type="button" class="btn btn-success d-inline-flex align-items-center gap-1" (click)="openMultiPayModal()">
          <i class="bi bi-cash-stack"></i>
          <span>تحصيل متعدد ({{ unpaidRows.length }} مجموعات)</span>
        </button>
      }
    </div>

    <!-- Query Bar -->
    <div class="cl-card p-4 mb-4">
      <div class="row g-3 align-items-end">
        <div class="col-12 col-md-2">
          <label class="form-label small">الاستعلام بواسطة</label>
          <select class="form-select" [(ngModel)]="filterMode" (ngModelChange)="rows = []">
            <option value="group">المجموعة</option>
            <option value="student">الطالب</option>
          </select>
        </div>

        @if (filterMode === 'group') {
          <div class="col-12 col-md-3">
            <label class="form-label small">المجموعة</label>
            <select class="form-select" [(ngModel)]="selectedGroupId" (ngModelChange)="onGroupSelect()">
              <option value="">-- اختر المجموعة --</option>
              @for (g of groups; track g._id) {
                <option [value]="g._id">{{ g.name }} ({{ g.payMode === 'monthly' ? 'شهري' : 'حصة' }})</option>
              }
            </select>
          </div>
        } @else {
          <div class="col-12 col-md-3">
            <label class="form-label small">الطالب</label>
            <select class="form-select" [(ngModel)]="selectedStudentId">
              <option value="">-- اختر الطالب --</option>
              @for (st of students; track st._id) {
                <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
              }
            </select>
          </div>
        }

        <div class="col-6 col-md-2">
          <label class="form-label small">النظام</label>
          <select class="form-select" [(ngModel)]="payMode">
            <option value="monthly">شهري</option>
            <option value="session">بالحصة</option>
          </select>
        </div>

        @if (payMode === 'monthly') {
          <div class="col-3 col-md-2">
            <label class="form-label small">الشهر</label>
            <select class="form-select" [(ngModel)]="month">
              @for (m of months; track m.value) {
                <option [ngValue]="m.value">{{ m.label }}</option>
              }
            </select>
          </div>
          <div class="col-3 col-md-1">
            <label class="form-label small">السنة</label>
            <input type="number" class="form-control" [(ngModel)]="year" />
          </div>
        } @else {
          <div class="col-6 col-md-3">
            <label class="form-label small">تاريخ الحصة</label>
            <input type="date" class="form-control" [(ngModel)]="sessionDate" />
          </div>
        }

        <div class="col-12 col-md-2">
          <button type="button" class="btn btn-primary w-100 fw-bold" (click)="loadStatus()" [disabled]="loading">
            @if (loading) {
              <span class="spinner-border spinner-border-sm ms-1"></span>
            }
            عرض الحالة
          </button>
        </div>
      </div>
    </div>

    <!-- Results Table -->
    <div class="cl-card p-3">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th>#</th>
              <th>الطالب</th>
              <th>المجموعة</th>
              <th>نوع الدفع</th>
              <th>الأساسي</th>
              <th>الصافي</th>
              <th>المدفوع</th>
              <th>المتبقي</th>
              <th>الحالة</th>
              <th class="text-center">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows; track row.student._id + '-' + row.group._id; let i = $index) {
              <tr>
                <td>{{ i + 1 }}</td>
                <td>
                  <div class="fw-bold">{{ row.student.name }}</div>
                  <div class="small text-muted">{{ row.student.barcode }}</div>
                </td>
                <td>{{ row.group.name }}</td>
                <td>
                  <span class="badge bg-light text-dark border">
                    {{ row.student.payType === 'exempt' ? 'معفى' : row.student.payType === 'partial' ? 'جزئي' : 'كامل' }}
                  </span>
                </td>
                <td>{{ row.baseCost | number }} ج.م</td>
                <td class="fw-semibold">{{ row.netDue | number }} ج.م</td>
                <td class="text-success fw-bold">{{ row.totalPaid | number }} ج.م</td>
                <td class="text-danger fw-bold">{{ row.remaining | number }} ج.م</td>
                <td>
                  <span
                    class="badge rounded-pill px-3"
                    [ngClass]="
                      row.status === 'paid'
                        ? 'bg-success-subtle text-success'
                        : row.status === 'partial'
                          ? 'bg-warning-subtle text-warning-emphasis'
                          : 'bg-danger-subtle text-danger'
                    "
                  >
                    {{ row.status === 'paid' ? 'مدفوع' : row.status === 'partial' ? 'جزئي' : 'غير مدفوع' }}
                  </span>
                </td>
                <td class="text-center">
                  <div class="d-inline-flex gap-1">
                    @if (row.remaining > 0 || row.status !== 'paid') {
                      <button type="button" class="btn btn-sm btn-primary" (click)="openPayModal(row)">
                        تحصيل
                      </button>
                    }
                    @if (row.lastPaymentId) {
                      <button
                        type="button"
                        class="btn btn-sm btn-outline-secondary"
                        title="طباعة إيصال 80mm"
                        (click)="printReceipt(row.lastPaymentId)"
                      >
                        <i class="bi bi-printer"></i>
                      </button>
                    }
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="10" class="text-center text-muted py-4">
                  اختر مجموعة أو طالباً واضغط "عرض الحالة" لمتابعة وتحصيل المصروفات
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Single Pay Modal -->
    <app-modal
      [isOpen]="payModalOpen"
      title="تحصيل مصروفات"
      icon="bi-cash-coin text-success"
      (close)="payModalOpen = false"
    >
      @if (activeRow) {
        <div class="alert alert-light border small mb-3">
          <strong>الطالب:</strong> {{ activeRow.student.name }} — <strong>المجموعة:</strong> {{ activeRow.group.name }}
        </div>
        <div class="row g-3">
          <div class="col-6">
            <label class="form-label">التكلفة الأساسية</label>
            <input type="number" class="form-control bg-light" [value]="activeRow.baseCost" readonly />
          </div>
          <div class="col-6">
            <label class="form-label">الخزينة <span class="text-danger">*</span></label>
            <select class="form-select" [(ngModel)]="payForm.cashId">
              @for (s of safes; track s._id) {
                <option [value]="s._id">{{ s.name }}</option>
              }
            </select>
          </div>
          <div class="col-4">
            <label class="form-label">خصم</label>
            <input type="number" class="form-control" [(ngModel)]="payForm.discount" min="0" (ngModelChange)="recalcSinglePay()" />
          </div>
          <div class="col-4">
            <label class="form-label">إضافي</label>
            <input type="number" class="form-control" [(ngModel)]="payForm.extra" min="0" (ngModelChange)="recalcSinglePay()" />
          </div>
          <div class="col-4">
            <label class="form-label">المدفوع <span class="text-danger">*</span></label>
            <input type="number" class="form-control fw-bold" [(ngModel)]="payForm.paid" min="0" />
          </div>
          <div class="col-12">
            <label class="form-label">ملاحظات</label>
            <input type="text" class="form-control" [(ngModel)]="payForm.notes" />
          </div>
        </div>
      }
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="payModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success px-4" (click)="submitSinglePay()" [disabled]="paying">
          تأكيد التحصيل
        </button>
      </div>
    </app-modal>

    <!-- Multi-Group Pay Modal -->
    <app-modal
      [isOpen]="multiPayModalOpen"
      title="تحصيل متعدد لعدة مجموعات"
      icon="bi-cash-stack text-success"
      size="lg"
      (close)="multiPayModalOpen = false"
    >
      <div class="mb-3">
        <label class="form-label">الخزينة <span class="text-danger">*</span></label>
        <select class="form-select" [(ngModel)]="multiCashId">
          @for (s of safes; track s._id) {
            <option [value]="s._id">{{ s.name }}</option>
          }
        </select>
      </div>
      <div class="table-responsive">
        <table class="table table-sm align-middle">
          <thead>
            <tr>
              <th>اختيار</th>
              <th>المجموعة</th>
              <th>المتبقي</th>
              <th>المبلغ المدفوع</th>
            </tr>
          </thead>
          <tbody>
            @for (item of multiItems; track item.groupId) {
              <tr>
                <td>
                  <input type="checkbox" class="form-check-input" [(ngModel)]="item.selected" />
                </td>
                <td class="fw-semibold">{{ item.groupName }}</td>
                <td>{{ item.remaining | number }} ج.م</td>
                <td style="width: 140px">
                  <input type="number" class="form-control form-control-sm" [(ngModel)]="item.paid" min="0" />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="multiPayModalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-success px-4" (click)="submitMultiPay()" [disabled]="paying">
          تحصيل المجموعات المحددة
        </button>
      </div>
    </app-modal>
  `
})
export class CourseFeesComponent implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly studentsService = inject(StudentsService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  groups: Group[] = [];
  students: StudentRecord[] = [];
  safes: SafeRecord[] = [];

  filterMode: 'group' | 'student' = 'group';
  selectedGroupId = '';
  selectedStudentId = '';
  payMode: 'monthly' | 'session' = 'monthly';
  month = new Date().getMonth() + 1;
  year = new Date().getFullYear();
  sessionDate = new Date().toISOString().slice(0, 10);

  readonly months = [
    { value: 1, label: 'يناير' }, { value: 2, label: 'فبراير' }, { value: 3, label: 'مارس' },
    { value: 4, label: 'أبريل' }, { value: 5, label: 'مايو' }, { value: 6, label: 'يونيو' },
    { value: 7, label: 'يوليو' }, { value: 8, label: 'أغسطس' }, { value: 9, label: 'سبتمبر' },
    { value: 10, label: 'أكتوبر' }, { value: 11, label: 'نوفمبر' }, { value: 12, label: 'ديسمبر' }
  ];

  rows: FeeStatusRow[] = [];
  loading = false;
  paying = false;

  payModalOpen = false;
  activeRow: FeeStatusRow | null = null;
  payForm = { cashId: '', discount: 0, extra: 0, paid: 0, notes: '' };

  multiPayModalOpen = false;
  multiCashId = '';
  multiItems: Array<{
    selected: boolean;
    studentId: string;
    groupId: string;
    groupName: string;
    payMode: 'monthly' | 'session';
    remaining: number;
    paid: number;
  }> = [];

  get unpaidRows(): FeeStatusRow[] {
    return this.rows.filter((r) => r.remaining > 0 || r.status !== 'paid');
  }

  ngOnInit(): void {
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
    this.studentsService.getStudents({ limit: 'all' }).subscribe({ next: (r) => (this.students = r.data || []) });
    this.finance.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });
  }

  onGroupSelect(): void {
    const g = this.groups.find((x) => x._id === this.selectedGroupId);
    if (g) this.payMode = g.payMode;
  }

  loadStatus(): void {
    if (this.filterMode === 'group' && !this.selectedGroupId) {
      this.alert.error('يرجى اختيار المجموعة');
      return;
    }
    if (this.filterMode === 'student' && !this.selectedStudentId) {
      this.alert.error('يرجى اختيار الطالب');
      return;
    }

    this.loading = true;
    this.finance
      .getFeeStatus({
        groupId: this.filterMode === 'group' ? this.selectedGroupId : undefined,
        studentId: this.filterMode === 'student' ? this.selectedStudentId : undefined,
        payMode: this.payMode,
        month: this.month,
        year: this.year,
        sessionDate: this.sessionDate
      })
      .subscribe({
        next: (res) => {
          this.rows = res.data || [];
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل حالة المصروفات');
        }
      });
  }

  openPayModal(row: FeeStatusRow): void {
    this.activeRow = row;
    this.payForm = {
      cashId: this.safes[0]?._id || '',
      discount: 0,
      extra: 0,
      paid: row.remaining,
      notes: ''
    };
    this.payModalOpen = true;
  }

  recalcSinglePay(): void {
    if (!this.activeRow) return;
    const net = Math.max(0, this.activeRow.remaining - (Number(this.payForm.discount) || 0) + (Number(this.payForm.extra) || 0));
    this.payForm.paid = net;
  }

  submitSinglePay(): void {
    if (!this.activeRow || !this.payForm.cashId) {
      this.alert.error('يرجى اختيار الخزينة');
      return;
    }
    this.paying = true;
    this.finance
      .payFee({
        studentId: this.activeRow.student._id,
        groupId: this.activeRow.group._id,
        payMode: this.activeRow.payMode,
        month: this.activeRow.month,
        year: this.activeRow.year,
        sessionDate: this.activeRow.sessionDate,
        discount: Number(this.payForm.discount) || 0,
        extra: Number(this.payForm.extra) || 0,
        paid: Number(this.payForm.paid) || 0,
        cashId: this.payForm.cashId,
        notes: this.payForm.notes
      })
      .subscribe({
        next: (res) => {
          this.paying = false;
          this.payModalOpen = false;
          this.alert.toastSuccess(res.message || 'تم التحصيل بنجاح');
          this.loadStatus();
          if (res.data?._id) {
            this.printReceipt(res.data._id);
          }
        },
        error: (err) => {
          this.paying = false;
          this.alert.error(err?.error?.message || 'تعذر تحصيل المصروفات');
        }
      });
  }

  openMultiPayModal(): void {
    this.multiCashId = this.safes[0]?._id || '';
    this.multiItems = this.unpaidRows.map((r) => ({
      selected: true,
      studentId: r.student._id,
      groupId: r.group._id,
      groupName: r.group.name,
      payMode: r.payMode,
      remaining: r.remaining,
      paid: r.remaining
    }));
    this.multiPayModalOpen = true;
  }

  submitMultiPay(): void {
    const selected = this.multiItems.filter((i) => i.selected);
    if (!this.multiCashId || selected.length === 0) {
      this.alert.error('يرجى اختيار الخزينة ومجموعة واحدة على الأقل');
      return;
    }
    const payload = selected.map((i) => ({
      studentId: i.studentId,
      groupId: i.groupId,
      payMode: i.payMode,
      month: this.month,
      year: this.year,
      sessionDate: this.sessionDate,
      discount: 0,
      extra: 0,
      paid: Number(i.paid) || 0,
      cashId: this.multiCashId
    }));

    this.paying = true;
    this.finance.payMultipleFees(payload).subscribe({
      next: (res) => {
        this.paying = false;
        this.multiPayModalOpen = false;
        this.alert.toastSuccess(res.message || 'تم التحصيل المتعدد بنجاح');
        this.loadStatus();
      },
      error: (err) => {
        this.paying = false;
        this.alert.error(err?.error?.message || 'تعذر التحصيل المتعدد');
      }
    });
  }

  printReceipt(paymentId: string): void {
    this.finance.getFeeReceipt(paymentId).subscribe({
      next: (res) => {
        const data = res.data;
        const win = window.open('', '_blank', 'width=360,height=600');
        if (!win) return;
        const p = data.payment;
        const c = data.company || {};
        const periodLabel =
          p.payMode === 'monthly' ? `شهر ${p.month} / ${p.year}` : `حصة ${p.sessionDate}`;

        win.document.open();
        win.document.write(`
          <!doctype html>
          <html lang="ar" dir="rtl">
          <head>
            <meta charset="utf-8" />
            <title>إيصال دفع ${p.receiptNumber}</title>
            <style>
              @page { size: 80mm auto; margin: 4mm; }
              body { font-family: 'Cairo', Arial, sans-serif; width: 72mm; margin: 0 auto; font-size: 12px; color: #000; direction: rtl; }
              .center { text-align: center; }
              .line { border-top: 1px dashed #000; margin: 8px 0; }
              .row { display: flex; justify-content: space-between; margin: 4px 0; }
              .bold { font-weight: bold; }
              img { max-height: 44px; margin-bottom: 4px; }
            </style>
          </head>
          <body>
            <div class="center">
              ${c.logoUrl ? `<img src="${c.logoUrl}" alt="logo" />` : ''}
              <div class="bold" style="font-size: 14px">${c.name || 'السنتر التعليمي'}</div>
              <div>${data.branchName || ''}</div>
              <div>${c.phone || ''}</div>
            </div>
            <div class="line"></div>
            <div class="row"><span>رقم الإيصال:</span><span class="bold">${p.receiptNumber}</span></div>
            <div class="row"><span>التاريخ:</span><span>${new Date(p.createdAt).toLocaleString('ar-EG')}</span></div>
            <div class="row"><span>الطالب:</span><span class="bold">${p.studentId?.name || '—'}</span></div>
            <div class="row"><span>الكود:</span><span>${p.studentId?.barcode || '—'}</span></div>
            <div class="row"><span>المجموعة:</span><span>${p.groupId?.name || '—'}</span></div>
            <div class="row"><span>الفترة:</span><span>${periodLabel}</span></div>
            <div class="line"></div>
            <div class="row"><span>الأساسي:</span><span>${p.baseCost} ج.م</span></div>
            <div class="row"><span>خصم:</span><span>${p.discount} ج.م</span></div>
            <div class="row"><span>إضافي:</span><span>${p.extra} ج.م</span></div>
            <div class="row bold"><span>الصافي:</span><span>${p.net} ج.م</span></div>
            <div class="row bold" style="font-size: 14px"><span>المدفوع:</span><span>${p.paid} ج.م</span></div>
            <div class="row"><span>المتبقي:</span><span>${p.remaining} ج.م</span></div>
            <div class="line"></div>
            <div class="center" style="font-size: 11px">${c.receiptNotes || 'شكراً لتعاملكم معنا'}</div>
            <script>window.onload = function() { window.print(); };</script>
          </body>
          </html>
        `);
        win.document.close();
      }
    });
  }
}
