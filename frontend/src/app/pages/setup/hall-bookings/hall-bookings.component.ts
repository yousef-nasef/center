import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SetupService } from '../../../core/services/setup.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import {
  DataTableColumn,
  DataTableQuery,
  Hall,
  HallBooking,
  HallBookingPrintPayload
} from '../../../core/models/api.models';

@Component({
  selector: 'app-hall-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>حجوزات القاعات وسجل الحجوزات</h2>
        <p>تسجيل حجوزات القاعات اليومية وطباعة سجل الحجوزات</p>
      </div>
      <button
        type="button"
        class="btn btn-outline-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="printLog()"
        [disabled]="printing"
      >
        @if (printing) {
          <span class="spinner-border spinner-border-sm ms-1"></span>
        } @else {
          <i class="bi bi-printer"></i>
        }
        <span>طباعة سجل الحجوزات</span>
      </button>
    </div>

    <!-- Hall Booking Form Card -->
    <div class="cl-card p-4 mb-4 no-print">
      <div class="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
        <h5 class="fw-bold mb-0">
          <i class="bi bi-calendar-plus text-primary ms-1"></i>
          {{ editingId ? 'تعديل حجز قاعة' : 'تسجيل حجز قاعة جديد' }}
        </h5>
        @if (editingId) {
          <button type="button" class="btn btn-sm btn-outline-secondary" (click)="resetForm()">
            إلغاء التعديل
          </button>
        }
      </div>

      <form (ngSubmit)="saveBooking()" #bookingForm="ngForm" class="row g-3" novalidate>
        <div class="col-12 col-md-4">
          <label class="form-label">القاعة <span class="text-danger">*</span></label>
          <select
            class="form-select"
            name="hallId"
            [(ngModel)]="form.hallId"
            (ngModelChange)="onHallChange($event)"
            required
          >
            <option value="">-- اختر القاعة --</option>
            @for (h of halls; track h._id) {
              <option [value]="h._id">{{ h.name }} ({{ h.hallCost }} ج.م)</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-4">
          <label class="form-label">التاريخ <span class="text-danger">*</span></label>
          <input
            type="date"
            class="form-control"
            name="date"
            [(ngModel)]="form.date"
            required
          />
        </div>

        <div class="col-6 col-md-2">
          <label class="form-label">من الساعة <span class="text-danger">*</span></label>
          <input
            type="time"
            class="form-control"
            name="from"
            [(ngModel)]="form.from"
            required
          />
        </div>

        <div class="col-6 col-md-2">
          <label class="form-label">إلى الساعة <span class="text-danger">*</span></label>
          <input
            type="time"
            class="form-control"
            name="to"
            [(ngModel)]="form.to"
            required
          />
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label">المدرس (اختياري)</label>
          <select class="form-select" name="teacherId" [(ngModel)]="form.teacherId">
            <option value="">-- بدون مدرس --</option>
            @for (t of teachers; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label">المجموعة (اختياري)</label>
          <select class="form-select" name="groupId" [(ngModel)]="form.groupId">
            <option value="">-- بدون مجموعة --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-2">
          <label class="form-label">التكلفة الإجمالية <span class="text-danger">*</span></label>
          <input
            type="number"
            class="form-control"
            name="totalCost"
            [(ngModel)]="form.totalCost"
            required
            min="0"
          />
        </div>

        <div class="col-12 col-md-4">
          <label class="form-label">ملاحظات</label>
          <input
            type="text"
            class="form-control"
            name="notes"
            [(ngModel)]="form.notes"
            placeholder="ملاحظات إضافية حول الحجز..."
          />
        </div>

        <div class="col-12 d-flex justify-content-end">
          <button
            type="submit"
            class="btn btn-primary px-4 fw-bold"
            [disabled]="saving || bookingForm.invalid"
          >
            @if (saving) {
              <span class="spinner-border spinner-border-sm ms-1"></span>
            }
            <i class="bi bi-check2-circle ms-1"></i>
            {{ editingId ? 'حفظ التعديل' : 'تسجيل الحجز' }}
          </button>
        </div>
      </form>
    </div>

    <!-- Filters Bar -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">تصفية حسب القاعة</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterHallId" (ngModelChange)="loadBookings()">
            <option value="">جميع القاعات</option>
            @for (h of halls; track h._id) {
              <option [value]="h._id">{{ h.name }}</option>
            }
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label small mb-1">من تاريخ</label>
          <input
            type="date"
            class="form-control form-control-sm"
            [(ngModel)]="filterFromDate"
            (ngModelChange)="loadBookings()"
          />
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label small mb-1">إلى تاريخ</label>
          <input
            type="date"
            class="form-control form-control-sm"
            [(ngModel)]="filterToDate"
            (ngModelChange)="loadBookings()"
          />
        </div>
        <div class="col-12 col-md-3">
          <button
            type="button"
            class="btn btn-outline-secondary btn-sm w-100"
            (click)="clearFilters()"
          >
            <i class="bi bi-arrow-counterclockwise ms-1"></i>
            إعادة تعيين التصفية
          </button>
        </div>
      </div>
    </div>

    <!-- Hall Booking Log DataTable -->
    <app-data-table
      [columns]="columns"
      [data]="bookings"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث بالقاعة أو المدرس أو المجموعة أو الوقت..."
      emptyMessage="لا توجد حجوزات قاعات مسجلة"
      (queryChange)="onQueryChange($event)"
      (printRequested)="printLog()"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <button
          type="button"
          class="btn btn-sm btn-outline-primary"
          title="تعديل"
          (click)="editBooking(row)"
        >
          <i class="bi bi-pencil-square"></i>
        </button>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          title="حذف"
          (click)="deleteBooking(row)"
        >
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>
  `
})
export class HallBookingsComponent implements OnInit {
  private readonly setupService = inject(SetupService);
  private readonly alert = inject(AlertService);

  halls: Hall[] = [];
  teachers: Array<{ _id: string; name: string }> = [];
  groups: Array<{ _id: string; name: string }> = [];
  bookings: HallBooking[] = [];

  total = 0;
  loading = false;
  saving = false;
  printing = false;
  editingId: string | null = null;

  filterHallId = '';
  filterFromDate = '';
  filterToDate = '';

  form = {
    date: this.todayIso(),
    from: '14:00',
    to: '16:00',
    hallId: '',
    teacherId: '',
    groupId: '',
    totalCost: 0,
    notes: ''
  };

  currentQuery: DataTableQuery = {
    search: '',
    page: 1,
    limit: 25,
    sortBy: 'date',
    sortDir: 'desc'
  };

  readonly columns: DataTableColumn[] = [
    { key: 'date', label: 'التاريخ', sortable: true, type: 'date' },
    { key: 'hallId.name', label: 'القاعة', sortable: false },
    { key: 'from', label: 'من', sortable: true },
    { key: 'to', label: 'إلى', sortable: true },
    { key: 'teacherId.name', label: 'المدرس', sortable: false },
    { key: 'groupId.name', label: 'المجموعة', sortable: false },
    { key: 'totalCost', label: 'التكلفة', sortable: true, type: 'currency' },
    { key: 'notes', label: 'ملاحظات', sortable: false }
  ];

  ngOnInit(): void {
    this.loadLookups();
    this.loadBookings();
  }

  loadLookups(): void {
    this.setupService.getHallBookingLookups().subscribe({
      next: (res) => {
        this.halls = res.data?.halls || [];
        this.teachers = res.data?.teachers || [];
        this.groups = res.data?.groups || [];
      }
    });
  }

  onQueryChange(query: DataTableQuery): void {
    this.currentQuery = query;
    this.loadBookings();
  }

  loadBookings(): void {
    this.loading = true;
    this.setupService
      .getHallBookings({
        ...this.currentQuery,
        hallId: this.filterHallId || undefined,
        fromDate: this.filterFromDate || undefined,
        toDate: this.filterToDate || undefined
      })
      .subscribe({
        next: (res) => {
          this.bookings = res.data || [];
          this.total = res.total || 0;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل سجل الحجوزات');
        }
      });
  }

  onHallChange(hallId: string): void {
    if (this.editingId) return;
    const found = this.halls.find((h) => h._id === hallId);
    if (found) {
      this.form.totalCost = found.hallCost;
    }
  }

  saveBooking(): void {
    if (!this.form.hallId || !this.form.date || !this.form.from || !this.form.to) {
      this.alert.error('يرجى استكمال الحقول المطلوبة');
      return;
    }

    const payload = {
      date: this.form.date,
      from: this.form.from,
      to: this.form.to,
      hallId: this.form.hallId,
      teacherId: this.form.teacherId || null,
      groupId: this.form.groupId || null,
      totalCost: Number(this.form.totalCost),
      notes: this.form.notes.trim()
    };

    this.saving = true;
    const req$ = this.editingId
      ? this.setupService.updateHallBooking(this.editingId, payload)
      : this.setupService.createHallBooking(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.alert.toastSuccess(res.message || 'تم حفظ الحجز بنجاح');
        this.resetForm();
        this.loadBookings();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الحجز');
      }
    });
  }

  editBooking(row: HallBooking): void {
    this.editingId = row._id || null;
    const dateVal = row.date ? new Date(row.date).toISOString().slice(0, 10) : this.todayIso();
    this.form = {
      date: dateVal,
      from: row.from,
      to: row.to,
      hallId: typeof row.hallId === 'object' ? row.hallId?._id || '' : row.hallId || '',
      teacherId: typeof row.teacherId === 'object' ? row.teacherId?._id || '' : row.teacherId || '',
      groupId: typeof row.groupId === 'object' ? row.groupId?._id || '' : row.groupId || '',
      totalCost: row.totalCost,
      notes: row.notes || ''
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  resetForm(): void {
    this.editingId = null;
    this.form = {
      date: this.todayIso(),
      from: '14:00',
      to: '16:00',
      hallId: '',
      teacherId: '',
      groupId: '',
      totalCost: 0,
      notes: ''
    };
  }

  clearFilters(): void {
    this.filterHallId = '';
    this.filterFromDate = '';
    this.filterToDate = '';
    this.loadBookings();
  }

  async deleteBooking(row: HallBooking): Promise<void> {
    if (!row._id) return;
    const confirmed = await this.alert.confirmDelete('هذا الحجز');
    if (!confirmed) return;

    this.setupService.deleteHallBooking(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم حذف الحجز');
        this.loadBookings();
      },
      error: (err) => {
        this.alert.error(err?.error?.message || 'تعذر حذف الحجز');
      }
    });
  }

  printLog(): void {
    this.printing = true;
    this.setupService
      .getHallBookingsPrint({
        hallId: this.filterHallId || undefined,
        fromDate: this.filterFromDate || undefined,
        toDate: this.filterToDate || undefined
      })
      .subscribe({
        next: (res) => {
          this.printing = false;
          this.openPrintWindow(res.data);
        },
        error: (err) => {
          this.printing = false;
          this.alert.error(err?.error?.message || 'تعذر تجهيز سجل الطباعة');
        }
      });
  }

  private openPrintWindow(payload: HallBookingPrintPayload): void {
    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) {
      window.print();
      return;
    }

    const rowsHtml = (payload.bookings || [])
      .map((b, idx) => {
        const hallName = typeof b.hallId === 'object' ? b.hallId?.name || '—' : '—';
        const teacherName = typeof b.teacherId === 'object' ? b.teacherId?.name || '—' : '—';
        const groupName = typeof b.groupId === 'object' ? b.groupId?.name || '—' : '—';
        const dateStr = b.date ? new Date(b.date).toLocaleDateString('ar-EG') : '—';
        return `
          <tr>
            <td>${idx + 1}</td>
            <td>${dateStr}</td>
            <td>${hallName}</td>
            <td>${b.from} - ${b.to}</td>
            <td>${teacherName}</td>
            <td>${groupName}</td>
            <td>${Number(b.totalCost || 0).toLocaleString('ar-EG')} ج.م</td>
            <td>${b.notes || '—'}</td>
          </tr>
        `;
      })
      .join('');

    const html = `
      <!doctype html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>سجل حجوزات القاعات</title>
        <style>
          body { font-family: 'Cairo', Arial, sans-serif; padding: 24px; color: #0f172a; direction: rtl; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
          .header img { max-height: 60px; }
          h2 { margin: 0 0 4px; }
          .meta { font-size: 13px; color: #475569; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; }
          th { background: #f1f5f9; }
          .summary { margin-top: 16px; font-weight: bold; font-size: 15px; display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h2>${payload.company?.name || 'السنتر التعليمي'}</h2>
            <div class="meta">سجل حجوزات القاعات — ${payload.branchName || ''}</div>
            <div class="meta">${payload.company?.address || ''} ${payload.company?.phone ? ' | ' + payload.company.phone : ''}</div>
          </div>
          ${payload.company?.logoUrl ? `<img src="${payload.company.logoUrl}" alt="Logo" />` : ''}
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>التاريخ</th>
              <th>القاعة</th>
              <th>الوقت</th>
              <th>المدرس</th>
              <th>المجموعة</th>
              <th>التكلفة</th>
              <th>ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="8" style="text-align:center">لا توجد حجوزات</td></tr>'}
          </tbody>
        </table>
        <div class="summary">
          <span>عدد الحجوزات: ${payload.bookings?.length || 0}</span>
          <span>إجمالي التكلفة: ${Number(payload.totalCostSum || 0).toLocaleString('ar-EG')} ج.م</span>
        </div>
        <div class="meta" style="margin-top: 18px">
          طُبع بواسطة: ${payload.printedBy || '—'} | بتاريخ: ${new Date(payload.printedAt).toLocaleString('ar-EG')}
        </div>
        <script>window.onload = function() { window.print(); };</script>
      </body>
      </html>
    `;

    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
