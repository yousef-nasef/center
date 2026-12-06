import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { SetupService } from '../../core/services/setup.service';
import { DashboardSummary } from '../../core/models/api.models';

interface QuickTile {
  title: string;
  subtitle: string;
  icon: string;
  route: string;
  colorClass: string;
  permission: string | string[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>لوحة التحكم الرئيسية</h2>
        <p>
          مرحباً {{ auth.user()?.name }} — نظرة فورية على أداء
          <strong>{{ summary?.company?.name || 'السنتر التعليمي' }}</strong>
        </p>
      </div>
      <button
        type="button"
        class="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
        (click)="loadSummary()"
        [disabled]="loading"
      >
        <i class="bi bi-arrow-clockwise"></i>
        <span>تحديث البيانات</span>
      </button>
    </div>

    <!-- Live Stat Cards -->
    <div class="row g-3 mb-4">
      <div class="col-12 col-md-4">
        <div class="cl-card p-4 h-100 stat-card stat-primary">
          <div class="d-flex align-items-center justify-content-between">
            <div>
              <div class="text-muted small fw-semibold mb-1">إجمالي الطلاب</div>
              <div class="fs-2 fw-bold text-dark">
                {{ (summary?.stats?.totalStudents ?? 0) | number }}
              </div>
              <div class="small text-muted mt-1">
                {{ summary?.counts?.groups ?? 0 }} مجموعة نشطة
              </div>
            </div>
            <div class="stat-icon bg-primary-subtle text-primary">
              <i class="bi bi-people-fill fs-3"></i>
            </div>
          </div>
        </div>
      </div>

      <div class="col-12 col-md-4">
        <div class="cl-card p-4 h-100 stat-card stat-success">
          <div class="d-flex align-items-center justify-content-between">
            <div>
              <div class="text-muted small fw-semibold mb-1">إيرادات اليوم</div>
              <div class="fs-2 fw-bold text-success">
                {{ (summary?.stats?.todayIncome ?? 0) | number }}
                <span class="fs-6 fw-semibold">ج.م</span>
              </div>
              <div class="small text-muted mt-1">من الدفتر النقدي الموحد</div>
            </div>
            <div class="stat-icon bg-success-subtle text-success">
              <i class="bi bi-arrow-down-left-circle-fill fs-3"></i>
            </div>
          </div>
        </div>
      </div>

      <div class="col-12 col-md-4">
        <div class="cl-card p-4 h-100 stat-card stat-danger">
          <div class="d-flex align-items-center justify-content-between">
            <div>
              <div class="text-muted small fw-semibold mb-1">مصروفات اليوم</div>
              <div class="fs-2 fw-bold text-danger">
                {{ (summary?.stats?.todayExpenses ?? 0) | number }}
                <span class="fs-6 fw-semibold">ج.م</span>
              </div>
              <div class="small text-muted mt-1">
                رصيد الخزينة: {{ (summary?.stats?.totalSafeBalance ?? 0) | number }} ج.م
              </div>
            </div>
            <div class="stat-icon bg-danger-subtle text-danger">
              <i class="bi bi-arrow-up-right-circle-fill fs-3"></i>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 5-Step Setup Roadmap -->
    <div class="cl-card p-4 mb-4">
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h5 class="fw-bold mb-1">
            <i class="bi bi-signpost-split text-primary ms-1"></i>
            خارطة طريق التشغيل (5 خطوات)
          </h5>
          <p class="text-muted small mb-0">
            أكمل الخطوات التالية لتشغيل السنتر بكفاءة كاملة
          </p>
        </div>
        <span class="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill">
          مكتمل {{ completedStepsCount }} / 5
        </span>
      </div>

      <div class="progress mb-4" style="height: 8px">
        <div
          class="progress-bar bg-primary"
          role="progressbar"
          [style.width.%]="(completedStepsCount / 5) * 100"
        ></div>
      </div>

      <div class="row g-3">
        @for (step of roadmapSteps; track step.step) {
          <div class="col-12 col-md-6 col-xl">
            <a [routerLink]="step.route" class="roadmap-item text-decoration-none d-block h-100 p-3 rounded-3 border">
              <div class="d-flex align-items-center justify-content-between mb-2">
                <span
                  class="step-circle"
                  [class.completed]="step.completed"
                >
                  @if (step.completed) {
                    <i class="bi bi-check-lg"></i>
                  } @else {
                    {{ step.step }}
                  }
                </span>
                <span
                  class="badge rounded-pill"
                  [ngClass]="step.completed ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning-emphasis'"
                >
                  {{ step.completed ? 'مكتمل' : 'قيد الإعداد' }}
                </span>
              </div>
              <div class="fw-bold text-dark small mb-1">{{ step.title }}</div>
              <div class="text-muted" style="font-size: 0.78rem">{{ step.description }}</div>
            </a>
          </div>
        }
      </div>
    </div>

    <!-- Permission-Filtered Quick Tiles -->
    <div class="cl-card p-4">
      <h5 class="fw-bold mb-3">
        <i class="bi bi-grid-fill text-primary ms-1"></i>
        الوصول السريع
      </h5>
      <div class="row g-3">
        @for (tile of visibleQuickTiles; track tile.route + tile.title) {
          <div class="col-12 col-sm-6 col-lg-3">
            <a [routerLink]="tile.route" class="quick-tile d-flex align-items-center gap-3 p-3 rounded-3 border text-decoration-none h-100">
              <div class="tile-icon" [ngClass]="tile.colorClass">
                <i class="bi fs-4" [ngClass]="tile.icon"></i>
              </div>
              <div>
                <div class="fw-bold text-dark">{{ tile.title }}</div>
                <div class="text-muted small">{{ tile.subtitle }}</div>
              </div>
            </a>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .stat-icon {
        width: 56px;
        height: 56px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .roadmap-item {
        background: #fafcff;
        transition: transform 0.15s ease, border-color 0.15s ease;
      }

      .roadmap-item:hover {
        transform: translateY(-2px);
        border-color: #93c5fd !important;
      }

      .step-circle {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: #e2e8f0;
        color: #334155;
        font-weight: 700;
        font-size: 0.85rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .step-circle.completed {
        background: #10b981;
        color: #fff;
      }

      .quick-tile {
        background: #fff;
        transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
      }

      .quick-tile:hover {
        transform: translateY(-2px);
        border-color: #93c5fd !important;
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.08);
      }

      .tile-icon {
        width: 48px;
        height: 48px;
        min-width: 48px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    `
  ]
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly setupService = inject(SetupService);

  summary: DashboardSummary | null = null;
  loading = false;

  readonly quickTiles: QuickTile[] = [
    {
      title: 'بيانات السنتر',
      subtitle: 'الشعار والإيصالات والتواصل',
      icon: 'bi-building-gear',
      route: '/setup/company',
      colorClass: 'bg-primary-subtle text-primary',
      permission: 'setup.company.view'
    },
    {
      title: 'إدارة القاعات',
      subtitle: 'تكلفة القاعة والطالب',
      icon: 'bi-door-open',
      route: '/setup/halls',
      colorClass: 'bg-info-subtle text-info-emphasis',
      permission: 'setup.halls.view'
    },
    {
      title: 'حجوزات القاعات',
      subtitle: 'جدول وسجل الحجوزات والطباعة',
      icon: 'bi-calendar2-check',
      route: '/setup/hall-bookings',
      colorClass: 'bg-success-subtle text-success',
      permission: 'setup.hall_bookings.view'
    },
    {
      title: 'سجل الطلاب',
      subtitle: 'إضافة واستيراد الطلاب والباركود',
      icon: 'bi-people',
      route: '/students',
      colorClass: 'bg-warning-subtle text-warning-emphasis',
      permission: 'students.view'
    },
    {
      title: 'الحضور بالباركود',
      subtitle: 'مسح سريع وكشف حضور حي',
      icon: 'bi-upc-scan',
      route: '/attendance',
      colorClass: 'bg-info-subtle text-info-emphasis',
      permission: 'attendance.view'
    },
    {
      title: 'تحصيل المصروفات',
      subtitle: 'شهري وبالحصة وإيصالات 80mm',
      icon: 'bi-cash-coin',
      route: '/finance/fees',
      colorClass: 'bg-success-subtle text-success',
      permission: 'finance.view'
    },
    {
      title: 'الخزائن والتحويلات',
      subtitle: 'أرصدة حية وتحويلات مالية',
      icon: 'bi-safe2',
      route: '/finance/safes',
      colorClass: 'bg-primary-subtle text-primary',
      permission: 'finance.view'
    },
    {
      title: 'المدرسون والمجموعات',
      subtitle: 'إدارة المدرسين والنسب والمجموعات',
      icon: 'bi-person-workspace',
      route: '/teachers',
      colorClass: 'bg-secondary-subtle text-secondary',
      permission: 'teachers.view'
    },
    {
      title: 'الجدول الأسبوعي',
      subtitle: 'التقويم الأسبوعي للمجموعات',
      icon: 'bi-calendar3-week',
      route: '/teachers/schedule',
      colorClass: 'bg-primary-subtle text-primary',
      permission: ['groups.view', 'teachers.view']
    },
    {
      title: 'الكتب وتسليم الطلاب',
      subtitle: 'المخزون وتسليم المذكرات',
      icon: 'bi-box-seam',
      route: '/academic/books',
      colorClass: 'bg-success-subtle text-success',
      permission: 'academic.view'
    },
    {
      title: 'المراحل والصفوف',
      subtitle: 'الهيكل الأكاديمي والمواد',
      icon: 'bi-diagram-3',
      route: '/academic/stages',
      colorClass: 'bg-danger-subtle text-danger',
      permission: 'academic.view'
    }
  ];

  ngOnInit(): void {
    this.loadSummary();
  }

  get roadmapSteps() {
    return this.summary?.roadmap || [];
  }

  get completedStepsCount(): number {
    return this.roadmapSteps.filter((s) => s.completed).length;
  }

  get visibleQuickTiles(): QuickTile[] {
    return this.quickTiles.filter((t) => this.auth.hasPermission(t.permission));
  }

  loadSummary(): void {
    this.loading = true;
    this.setupService.getDashboardSummary().subscribe({
      next: (res) => {
        this.summary = res.data;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }
}
