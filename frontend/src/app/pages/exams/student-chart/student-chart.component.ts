import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExamsService, StudentChartResponse } from '../../../core/services/exams.service';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { Group } from '../../../core/models/api.models';

@Component({
  selector: 'app-student-chart',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>مخطط تطور درجات الطالب</h2>
        <p>تحليل بصري لمستوى الطالب عبر الامتحانات مع جدول تفصيلي قابل للطباعة</p>
      </div>
      @if (chartData && chartData.points.length > 0) {
        <button type="button" class="btn btn-outline-secondary btn-sm no-print" (click)="printReport()">
          <i class="bi bi-printer ms-1"></i>
          طباعة التقرير
        </button>
      }
    </div>

    <!-- Filters -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-md-4">
          <label class="form-label small text-muted mb-1">الطالب <span class="text-danger">*</span></label>
          <select class="form-select form-select-sm" [(ngModel)]="filters.studentId" (ngModelChange)="loadChart()">
            <option value="">-- اختر الطالب --</option>
            @for (st of students; track st._id) {
              <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
            }
          </select>
        </div>
        <div class="col-md-3">
          <label class="form-label small text-muted mb-1">المجموعة (اختياري)</label>
          <select class="form-select form-select-sm" [(ngModel)]="filters.groupId" (ngModelChange)="loadChart()">
            <option value="">-- جميع المجموعات --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">من تاريخ</label>
          <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateFrom" (ngModelChange)="loadChart()" />
        </div>
        <div class="col-md-2">
          <label class="form-label small text-muted mb-1">إلى تاريخ</label>
          <input type="date" class="form-control form-control-sm" [(ngModel)]="filters.dateTo" (ngModelChange)="loadChart()" />
        </div>
        <div class="col-md-1">
          <button type="button" class="btn btn-primary btn-sm w-100" (click)="loadChart()">عرض</button>
        </div>
      </div>
    </div>

    @if (loading) {
      <div class="cl-card p-5 text-center text-muted">جاري تحميل بيانات الطالب...</div>
    } @else if (chartData) {
      <!-- Student Summary Banner -->
      <div class="row g-3 mb-3">
        <div class="col-sm-6 col-xl-3">
          <div class="cl-card p-3">
            <div class="text-muted small">الطالب</div>
            <div class="fw-bold text-dark text-truncate">{{ chartData.student?.name }}</div>
            <div class="small text-muted">{{ chartData.student?.barcode }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-3">
          <div class="cl-card p-3">
            <div class="text-muted small">عدد الامتحانات</div>
            <div class="fs-4 fw-bold text-primary">{{ chartData.summary.count }}</div>
            <div class="small text-muted">ناجح: {{ chartData.summary.passedCount }} | راسب: {{ chartData.summary.failedCount }}</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-3">
          <div class="cl-card p-3">
            <div class="text-muted small">المتوسط العام</div>
            <div class="fs-4 fw-bold text-info">{{ chartData.summary.avgPercent }}%</div>
          </div>
        </div>
        <div class="col-sm-6 col-xl-3">
          <div class="cl-card p-3">
            <div class="text-muted small">أعلى نسبة</div>
            <div class="fs-4 fw-bold text-success">{{ chartData.summary.bestPercent }}%</div>
          </div>
        </div>
      </div>

      @if (chartData.points.length === 0) {
        <div class="cl-card p-5 text-center text-muted">لا توجد درجات مرصودة لهذا الطالب في النطاق المحدد</div>
      } @else {
        <!-- Clean SVG Bar + Line Chart -->
        <div class="cl-card p-3 mb-3">
          <h6 class="fw-bold mb-3">منحنى الأداء (%) عبر الامتحانات</h6>
          <div style="overflow-x: auto">
            <svg [attr.viewBox]="'0 0 ' + svgWidth + ' 260'" style="width: 100%; min-width: 520px; height: 260px">
              <!-- Horizontal Grid Lines -->
              @for (tick of [0, 25, 50, 75, 100]; track tick) {
                <line
                  x1="48"
                  [attr.x2]="svgWidth - 20"
                  [attr.y1]="yPos(tick)"
                  [attr.y2]="yPos(tick)"
                  stroke="#e2e8f0"
                  stroke-dasharray="4 4"
                />
                <text x="40" [attr.y]="yPos(tick) + 4" text-anchor="end" font-size="11" fill="#64748b">
                  {{ tick }}%
                </text>
              }

              <!-- Bars -->
              @for (pt of chartData.points; track pt.gradeId; let i = $index) {
                <rect
                  [attr.x]="xPos(i) - 16"
                  [attr.y]="yPos(pt.percent)"
                  width="32"
                  [attr.height]="Math.max(2, yPos(0) - yPos(pt.percent))"
                  rx="6"
                  [attr.fill]="pt.passed ? 'rgba(37, 99, 235, 0.22)' : 'rgba(220, 38, 38, 0.22)'"
                />
              }

              <!-- Polyline -->
              @if (chartData.points.length > 1) {
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  stroke-width="2.5"
                  [attr.points]="polylinePoints"
                />
              }

              <!-- Data Points & Labels -->
              @for (pt of chartData.points; track pt.gradeId; let i = $index) {
                <circle
                  [attr.cx]="xPos(i)"
                  [attr.cy]="yPos(pt.percent)"
                  r="5.5"
                  [attr.fill]="pt.passed ? '#16a34a' : '#dc2626'"
                  stroke="#fff"
                  stroke-width="2"
                />
                <text
                  [attr.x]="xPos(i)"
                  [attr.y]="yPos(pt.percent) - 10"
                  text-anchor="middle"
                  font-size="11"
                  font-weight="700"
                  fill="#0f172a"
                >
                  {{ pt.percent }}%
                </text>
                <text
                  [attr.x]="xPos(i)"
                  y="245"
                  text-anchor="middle"
                  font-size="11"
                  fill="#475569"
                >
                  {{ pt.examName.length > 14 ? pt.examName.slice(0, 14) + '…' : pt.examName }}
                </text>
              }
            </svg>
          </div>
        </div>

        <!-- Printable Table -->
        <div class="cl-card p-3">
          <h6 class="fw-bold mb-3">جدول درجات الطالب التفصيلي</h6>
          <div class="table-responsive">
            <table class="table table-bordered table-hover align-middle mb-0">
              <thead class="table-light">
                <tr>
                  <th>#</th>
                  <th>الامتحان</th>
                  <th>الشهر</th>
                  <th>الدرجة</th>
                  <th>العظمى</th>
                  <th>النجاح</th>
                  <th>النسبة</th>
                  <th>النتيجة</th>
                  <th>ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                @for (pt of chartData.points; track pt.gradeId; let i = $index) {
                  <tr>
                    <td>{{ i + 1 }}</td>
                    <td class="fw-semibold">{{ pt.examName }}</td>
                    <td>شهر {{ pt.month }}</td>
                    <td class="fw-bold">{{ pt.mark }}</td>
                    <td>{{ pt.maxMark }}</td>
                    <td>{{ pt.passMark }}</td>
                    <td class="fw-semibold">{{ pt.percent }}%</td>
                    <td>
                      <span class="badge" [ngClass]="pt.passed ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'">
                        {{ pt.passed ? 'ناجح' : 'راسب' }}
                      </span>
                    </td>
                    <td>{{ pt.notes || '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    } @else {
      <div class="cl-card p-5 text-center text-muted">
        <i class="bi bi-graph-up-arrow fs-1 d-block mb-2 text-primary"></i>
        اختر طالباً من القائمة لعرض مخطط تطور درجاته وتقريره التفصيلي.
      </div>
    }
  `
})
export class StudentChartComponent implements OnInit {
  private readonly examsService = inject(ExamsService);
  private readonly studentsService = inject(StudentsService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  readonly Math = Math;

  students: StudentRecord[] = [];
  groups: Group[] = [];
  filters = { studentId: '', groupId: '', dateFrom: '', dateTo: '' };

  chartData: StudentChartResponse | null = null;
  loading = false;

  get svgWidth(): number {
    const count = this.chartData?.points.length || 1;
    return Math.max(640, 100 + count * 95);
  }

  get polylinePoints(): string {
    if (!this.chartData) return '';
    return this.chartData.points
      .map((pt, i) => `${this.xPos(i)},${this.yPos(pt.percent)}`)
      .join(' ');
  }

  xPos(index: number): number {
    const count = this.chartData?.points.length || 1;
    if (count === 1) return this.svgWidth / 2;
    const leftPad = 85;
    const rightPad = 55;
    const usable = this.svgWidth - leftPad - rightPad;
    return leftPad + (usable * index) / (count - 1);
  }

  yPos(percent: number): number {
    const topPad = 28;
    const bottomY = 220;
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    return bottomY - ((bottomY - topPad) * clamped) / 100;
  }

  ngOnInit(): void {
    this.studentsService.getStudents({ limit: 'all' }).subscribe({ next: (r) => (this.students = r.data || []) });
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
  }

  loadChart(): void {
    if (!this.filters.studentId) {
      this.chartData = null;
      return;
    }
    this.loading = true;
    this.examsService.getStudentChart(this.filters).subscribe({
      next: (res) => {
        this.chartData = res.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل تقرير درجات الطالب');
      }
    });
  }

  printReport(): void {
    window.print();
  }
}
