import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ReportsService } from '../../../core/services/reports.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
import { FinanceService, SafeRecord } from '../../../core/services/finance.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { Employee, Group, Hall } from '../../../core/models/api.models';
import { REPORTS_CATALOG, ReportDefinition, ReportFilterKey } from '../reports.catalog';

@Component({
  selector: 'app-report-viewer',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataTableComponent],
  template: `
    @if (def) {
      <div class="cl-page-header">
        <div>
          <div class="small mb-1 no-print">
            <a routerLink="/reports" class="text-decoration-none">
              <i class="bi bi-arrow-right ms-1"></i>
              العودة إلى مركز التقارير
            </a>
          </div>
          <h2>{{ def.title }}</h2>
          <p>{{ def.description }}</p>
        </div>
        <div class="d-flex gap-2 no-print">
          <button type="button" class="btn btn-primary btn-sm" (click)="run()">
            <i class="bi bi-arrow-clockwise ms-1"></i>
            تحديث التقرير
          </button>
          <button type="button" class="btn btn-outline-secondary btn-sm" (click)="printReport()">
            <i class="bi bi-printer ms-1"></i>
            طباعة التقرير
          </button>
        </div>
      </div>

      <!-- Filter Bar -->
      @if (def.filters.length > 0) {
        <div class="cl-card p-3 mb-3 no-print">
          <div class="row g-2 align-items-end">
            @if (hasFilter('dateFrom')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">من تاريخ</label>
                <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateFrom" (ngModelChange)="run()" />
              </div>
            }
            @if (hasFilter('dateTo')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">إلى تاريخ</label>
                <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateTo" (ngModelChange)="run()" />
              </div>
            }
            @if (hasFilter('month')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">الشهر</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.month" (ngModelChange)="run()">
                  @for (m of months; track m) {
                    <option [ngValue]="m">شهر {{ m }}</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('year')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">السنة</label>
                <input type="number" class="form-control form-control-sm" [(ngModel)]="filters.year" (ngModelChange)="run()" />
              </div>
            }
            @if (hasFilter('sessionDate')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">تاريخ الحصة</label>
                <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.sessionDate" (ngModelChange)="run()" />
              </div>
            }
            @if (hasFilter('groupId')) {
              <div class="col-md-3">
                <label class="form-label small text-muted mb-1">المجموعة</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.groupId" (ngModelChange)="run()">
                  <option value="">-- اختر المجموعة --</option>
                  @for (g of groups; track g._id) {
                    <option [value]="g._id">{{ g.name }}</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('studentId')) {
              <div class="col-md-3">
                <label class="form-label small text-muted mb-1">الطالب</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.studentId" (ngModelChange)="run()">
                  <option value="">-- اختر الطالب --</option>
                  @for (st of students; track st._id) {
                    <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('teacherId')) {
              <div class="col-md-3">
                <label class="form-label small text-muted mb-1">المدرس</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.teacherId" (ngModelChange)="run()">
                  <option value="">-- جميع المدرسين --</option>
                  @for (t of teachers; track t._id) {
                    <option [value]="t._id">{{ t.name }}</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('hallId')) {
              <div class="col-md-3">
                <label class="form-label small text-muted mb-1">القاعة</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.hallId" (ngModelChange)="run()">
                  <option value="">-- جميع القاعات --</option>
                  @for (h of halls; track h._id) {
                    <option [value]="h._id">{{ h.name }}</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('cashId')) {
              <div class="col-md-3">
                <label class="form-label small text-muted mb-1">الخزينة</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.cashId" (ngModelChange)="run()">
                  <option value="">-- جميع الخزائن --</option>
                  @for (s of safes; track s._id) {
                    <option [value]="s._id">{{ s.name }}</option>
                  }
                </select>
              </div>
            }
            @if (hasFilter('sourceType')) {
              <div class="col-md-2">
                <label class="form-label small text-muted mb-1">نوع المصدر</label>
                <select class="form-select form-select-sm" [(ngModel)]="filters.sourceType" (ngModelChange)="run()">
                  <option value="all">الكل</option>
                  <option value="FeePayment">مصروفات طلاب</option>
                  <option value="Installment">أقساط طلاب</option>
                  <option value="Return">مرتجعات</option>
                  <option value="BookDelivery">كتب ومذكرات</option>
                  <option value="Expense">مصروفات عامة</option>
                  <option value="Income">إيرادات أخرى</option>
                  <option value="Asset">أصول</option>
                  <option value="AssetDownPayment">مقدم أصول</option>
                  <option value="AssetInstallment">أقساط أصول</option>
                  <option value="SalaryPayment">رواتب</option>
                  <option value="CashTransfer">تحويلات</option>
                </select>
              </div>
            }
          </div>
        </div>
      }

      <!-- Summary Stat Cards -->
      @if (summary && def.summaryCards.length > 0) {
        <div class="row g-3 mb-3">
          @for (card of def.summaryCards; track card.key) {
            <div class="col-sm-6 col-xl-3">
              <div class="cl-card p-3">
                <div class="text-muted small">{{ card.label }}</div>
                <div class="fs-4 fw-bold" [ngClass]="card.colorClass || 'text-dark'">
                  @if (card.isCurrency) {
                    {{ summary[card.key] || 0 | number:'1.0-2' }} <span class="fs-6 text-muted">ج.م</span>
                  } @else {
                    {{ summary[card.key] ?? 0 }}
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }

      <!-- Data Table -->
      <app-data-table
        [columns]="def.columns"
        [data]="rows"
        [loading]="loading"
        [serverSide]="false"
        [showPrint]="false"
        searchPlaceholder="بحث داخل التقرير..."
        emptyMessage="لا توجد بيانات مطابقة لهذا التقرير"
      ></app-data-table>
    } @else {
      <div class="cl-card p-5 text-center text-muted">
        التقرير المطلوب غير موجود.
        <a routerLink="/reports" class="d-block mt-2">العودة لمركز التقارير</a>
      </div>
    }
  `
})
export class ReportViewerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly reportsService = inject(ReportsService);
  private readonly teachersService = inject(TeachersService);
  private readonly studentsService = inject(StudentsService);
  private readonly financeService = inject(FinanceService);
  private readonly alert = inject(AlertService);

  readonly months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  def: ReportDefinition | null = null;
  summary: Record<string, any> | null = null;
  rows: any[] = [];
  loading = false;

  groups: Group[] = [];
  students: StudentRecord[] = [];
  teachers: Employee[] = [];
  halls: Hall[] = [];
  safes: SafeRecord[] = [];

  filters: Record<string, any> = {};

  ngOnInit(): void {
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
    this.teachersService.lookupTeachers().subscribe({ next: (r) => (this.teachers = r.data || []) });
    this.teachersService.lookupHalls().subscribe({ next: (r) => (this.halls = r.data || []) });
    this.studentsService.getStudents({ limit: 'all' }).subscribe({ next: (r) => (this.students = r.data || []) });
    this.financeService.getSafes().subscribe({ next: (r) => (this.safes = r.data || []) });

    this.route.paramMap.subscribe((params) => {
      const key = params.get('key') || '';
      this.def = REPORTS_CATALOG.find((r) => r.key === key) || null;
      this.initDefaultFilters();
      if (this.def) this.run();
    });
  }

  hasFilter(f: ReportFilterKey): boolean {
    return Boolean(this.def?.filters.includes(f));
  }

  initDefaultFilters(): void {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    this.filters = {
      dateFrom: this.def?.key === 'daily-closing' ? today : firstOfMonth,
      dateTo: today,
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      sessionDate: today,
      groupId: '',
      studentId: '',
      teacherId: '',
      hallId: '',
      cashId: '',
      sourceType: 'all'
    };
  }

  run(): void {
    if (!this.def) return;
    this.loading = true;
    this.reportsService.runReport(this.def.key, this.filters).subscribe({
      next: (res) => {
        this.summary = res.data?.summary || {};
        this.rows = res.data?.rows || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل التقرير');
      }
    });
  }

  printReport(): void {
    window.print();
  }
}
