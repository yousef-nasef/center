import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import {
  DataTableColumn,
  Employee,
  TeacherDuesResponse
} from '../../../core/models/api.models';

@Component({
  selector: 'app-teacher-dues',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>حاسبة مستحقات المدرسين</h2>
        <p>احتساب مستحقات المدرس وحصة السنتر حسب الفترة الزمنية والمجموعات</p>
      </div>
      @if (dues) {
        <button type="button" class="btn btn-outline-primary btn-sm no-print" (click)="printReport()">
          <i class="bi bi-printer ms-1"></i>
          طباعة كشف المستحقات
        </button>
      }
    </div>

    <!-- Calculator Filter Card -->
    <div class="cl-card p-4 mb-4 no-print">
      <div class="row g-3 align-items-end">
        <div class="col-12 col-md-4">
          <label class="form-label">اختر المدرس <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="selectedTeacherId">
            <option value="">-- اختر المدرس --</option>
            @for (t of teachers; track t._id) {
              <option [value]="t._id">
                {{ t.name }} ({{ t.payType === 'fixed' ? 'راتب ثابت' : t.teacherPercent + '%' }})
              </option>
            }
          </select>
        </div>

        <div class="col-6 col-md-3">
          <label class="form-label">من تاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="dateFrom" />
        </div>

        <div class="col-6 col-md-3">
          <label class="form-label">إلى تاريخ</label>
          <input type="date" class="form-control" [(ngModel)]="dateTo" />
        </div>

        <div class="col-12 col-md-2">
          <button
            type="button"
            class="btn btn-primary w-100 fw-bold"
            (click)="calculate()"
            [disabled]="!selectedTeacherId || loading"
          >
            @if (loading) {
              <span class="spinner-border spinner-border-sm ms-1"></span>
            }
            احتساب
          </button>
        </div>
      </div>
    </div>

    @if (dues) {
      <!-- Teacher Header Info -->
      <div class="cl-card p-3 mb-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h5 class="fw-bold mb-1">{{ dues.teacher.name }}</h5>
            <div class="text-muted small">
              الفترة: {{ dues.dateFrom }} إلى {{ dues.dateTo }} |
              النظام:
              @if (dues.teacher.payType === 'fixed') {
                راتب ثابت ({{ dues.summary.fixedSalary | number }} ج.م)
              } @else {
                نسبة المدرس {{ dues.summary.teacherPercent }}% — نسبة السنتر {{ dues.summary.centerPercent }}%
              }
            </div>
          </div>
          <span class="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill">
            عدد المجموعات: {{ dues.summary.groupsCount }}
          </span>
        </div>
      </div>

      <!-- Summary Stat Cards -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-lg-3">
          <div class="cl-card p-3 h-100">
            <div class="text-muted small">إجمالي التحصيل</div>
            <div class="fs-4 fw-bold text-dark">{{ dues.summary.totalCollected | number }} ج.م</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cl-card p-3 h-100">
            <div class="text-muted small">إجمالي مستحق المدرس</div>
            <div class="fs-4 fw-bold text-success">{{ dues.summary.totalDue | number }} ج.م</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cl-card p-3 h-100">
            <div class="text-muted small">حصة السنتر</div>
            <div class="fs-4 fw-bold text-primary">{{ dues.summary.centerShareTotal | number }} ج.م</div>
          </div>
        </div>
        <div class="col-6 col-lg-3">
          <div class="cl-card p-3 h-100">
            <div class="text-muted small">صافي المستحق المتبقي</div>
            <div class="fs-4 fw-bold text-danger">{{ dues.summary.netDue | number }} ج.م</div>
            <div class="small text-muted">مدفوع مسبقاً: {{ dues.summary.alreadyPaid | number }} ج.م</div>
          </div>
        </div>
      </div>

      <!-- Group Breakdown Table -->
      <app-data-table
        [columns]="columns"
        [data]="dues.groupBreakdown"
        [serverSide]="false"
        searchPlaceholder="ابحث باسم المجموعة أو المادة..."
        emptyMessage="لا توجد مجموعات مرتبطة بهذا المدرس"
        (printRequested)="printReport()"
      ></app-data-table>
    }
  `
})
export class TeacherDuesComponent implements OnInit {
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);
  private readonly route = inject(ActivatedRoute);

  teachers: Employee[] = [];
  selectedTeacherId = '';
  dateFrom = '';
  dateTo = '';
  loading = false;
  dues: TeacherDuesResponse | null = null;

  readonly columns: DataTableColumn[] = [
    { key: 'groupName', label: 'المجموعة', sortable: true },
    { key: 'stageName', label: 'المرحلة', sortable: true },
    { key: 'sectionName', label: 'الصف', sortable: true },
    { key: 'subjectName', label: 'المادة', sortable: true },
    { key: 'cost', label: 'التكلفة', sortable: true, type: 'currency' },
    { key: 'presentCount', label: 'الحضور بالفترة', sortable: true, type: 'number' },
    { key: 'collected', label: 'إجمالي التحصيل', sortable: true, type: 'currency' },
    { key: 'teacherShare', label: 'حصة المدرس', sortable: true, type: 'currency' },
    { key: 'centerShare', label: 'حصة السنتر', sortable: true, type: 'currency' }
  ];

  ngOnInit(): void {
    const now = new Date();
    this.dateFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    this.dateTo = now.toISOString().slice(0, 10);

    const presetTeacherId = this.route.snapshot.queryParamMap.get('teacherId') || '';

    this.teachersService.lookupTeachers().subscribe({
      next: (res) => {
        this.teachers = res.data || [];
        if (presetTeacherId) {
          this.selectedTeacherId = presetTeacherId;
          this.calculate();
        }
      }
    });
  }

  calculate(): void {
    if (!this.selectedTeacherId) {
      this.alert.error('يرجى اختيار المدرس أولاً');
      return;
    }
    this.loading = true;
    this.teachersService
      .getTeacherDues(this.selectedTeacherId, this.dateFrom, this.dateTo)
      .subscribe({
        next: (res) => {
          this.dues = res.data;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر احتساب مستحقات المدرس');
        }
      });
  }

  printReport(): void {
    window.print();
  }
}
