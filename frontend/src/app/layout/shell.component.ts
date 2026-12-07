import { Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ModalComponent } from '../shared/components/modal/modal.component';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  permission?: string | string[];
  exact?: boolean;
  badge?: string;
}

interface NavGroup {
  code: string;
  title: string;
  items: NavItem[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ModalComponent],
  template: `
    <div
      class="cl-layout"
      [class.sidebar-collapsed]="collapsed"
      [class.mobile-menu-open]="mobileMenuOpen"
    >
      <!-- Mobile Backdrop Overlay -->
      @if (mobileMenuOpen) {
        <div class="cl-mobile-backdrop no-print" (click)="closeMobileMenu()"></div>
      }

      <!-- Sidebar -->
      <aside class="cl-sidebar no-print">
        <div class="cl-sidebar-header">
          <div class="d-flex align-items-center gap-2 overflow-hidden">
            <div class="cl-logo-icon">
              <i class="bi bi-mortarboard-fill"></i>
            </div>
            @if (!collapsed || mobileMenuOpen) {
              <div class="text-truncate">
                <div class="fw-bold text-white lh-sm">CenterLogeen</div>
                <div class="small text-secondary" style="font-size: 0.72rem">إدارة السنتر التعليمي</div>
              </div>
            }
          </div>
          <!-- Desktop collapse button -->
          <button
            type="button"
            class="btn btn-sm btn-link text-light p-1 d-none d-lg-inline-flex"
            (click)="collapsed = !collapsed"
            [title]="collapsed ? 'توسيع القائمة' : 'طي القائمة'"
          >
            <i class="bi" [ngClass]="collapsed ? 'bi-chevron-double-left' : 'bi-chevron-double-right'"></i>
          </button>
          <!-- Mobile close button -->
          <button
            type="button"
            class="btn btn-sm btn-link text-light p-1 d-lg-none"
            (click)="closeMobileMenu()"
            title="إغلاق القائمة"
          >
            <i class="bi bi-x-lg"></i>
          </button>
        </div>

        <nav class="cl-sidebar-nav">
          <!-- Dashboard Link -->
          <a
            routerLink="/"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
            class="cl-nav-link mb-2"
            [title]="collapsed && !mobileMenuOpen ? 'لوحة التحكم' : ''"
            (click)="onNavClick()"
          >
            <i class="bi bi-speedometer2"></i>
            @if (!collapsed || mobileMenuOpen) {
              <span>لوحة التحكم</span>
            }
          </a>

          <!-- Grouped Modules M1 - M11 -->
          @for (group of visibleGroups; track group.code) {
            <div class="cl-nav-group">
              @if (!collapsed || mobileMenuOpen) {
                <button
                  type="button"
                  class="cl-group-header"
                  (click)="toggleGroup(group.code)"
                >
                  <span>
                    <span class="cl-group-code">{{ group.code }}</span>
                    {{ group.title }}
                  </span>
                  <i
                    class="bi small"
                    [ngClass]="openGroups[group.code] ? 'bi-chevron-up' : 'bi-chevron-down'"
                  ></i>
                </button>
              }

              @if ((collapsed && !mobileMenuOpen) || openGroups[group.code]) {
                <div class="cl-group-items">
                  @for (item of group.items; track item.route) {
                    <a
                      [routerLink]="item.route"
                      routerLinkActive="active"
                      [routerLinkActiveOptions]="{ exact: !!item.exact }"
                      class="cl-nav-link"
                      [title]="collapsed && !mobileMenuOpen ? item.label : ''"
                      (click)="onNavClick()"
                    >
                      <i class="bi" [ngClass]="item.icon"></i>
                      @if (!collapsed || mobileMenuOpen) {
                        <span class="flex-grow-1 text-truncate">{{ item.label }}</span>
                        @if (item.badge) {
                          <span class="badge bg-primary-subtle text-primary rounded-pill" style="font-size: 0.65rem">
                            {{ item.badge }}
                          </span>
                        }
                      }
                    </a>
                  }
                </div>
              }
            </div>
          }
        </nav>
      </aside>

      <!-- Main Column -->
      <div class="cl-main-wrapper">
        <!-- Topbar -->
        <header class="cl-topbar no-print">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              class="btn btn-light btn-sm border d-lg-none flex-shrink-0"
              (click)="toggleMobileMenu()"
              aria-label="فتح القائمة"
            >
              <i class="bi bi-list fs-5"></i>
            </button>

            <div class="d-flex align-items-center min-w-0">
              <span class="badge bg-primary-subtle text-primary px-2 px-sm-3 py-2 rounded-pill fw-semibold text-truncate cl-branch-badge">
                <i class="bi bi-building ms-1"></i>
                {{ auth.branchName() }}
              </span>
            </div>
          </div>

          <div class="d-flex align-items-center gap-2 flex-shrink-0">
            <!-- Operating Guide FAQ Button -->
            <button
              type="button"
              class="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
              (click)="faqOpen = true"
            >
              <i class="bi bi-question-circle"></i>
              <span class="d-none d-sm-inline">دليل التشغيل</span>
            </button>

            <!-- User Info -->
            <div class="d-flex align-items-center gap-2 px-2 py-1 rounded-3 bg-light border">
              <div class="cl-avatar">
                {{ (auth.user()?.name || 'م').charAt(0) }}
              </div>
              <div class="d-none d-md-block lh-sm">
                <div class="fw-bold small">{{ auth.user()?.name || 'مستخدم' }}</div>
                <div class="text-muted" style="font-size: 0.72rem">
                  {{ auth.user()?.role?.name || 'صلاحية النظام' }}
                </div>
              </div>
            </div>

            <!-- Logout -->
            <button
              type="button"
              class="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1"
              (click)="auth.logout()"
              title="تسجيل الخروج"
            >
              <i class="bi bi-box-arrow-right"></i>
              <span class="d-none d-sm-inline">خروج</span>
            </button>
          </div>
        </header>

        <!-- Page Outlet -->
        <main class="cl-main-content">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>

    <!-- Operating Guide FAQ Modal -->
    <app-modal
      [isOpen]="faqOpen"
      title="دليل التشغيل السريع — الأسئلة الشائعة"
      icon="bi-book-half text-primary"
      size="lg"
      (close)="faqOpen = false"
    >
      <div class="accordion" id="faqAccordion">
        @for (faq of faqItems; track faq.id; let i = $index) {
          <div class="accordion-item border rounded-3 mb-2 overflow-hidden">
            <h2 class="accordion-header">
              <button
                class="accordion-button fw-bold"
                [class.collapsed]="activeFaq !== i"
                type="button"
                (click)="activeFaq = activeFaq === i ? -1 : i"
              >
                <span class="badge bg-primary ms-2">{{ i + 1 }}</span>
                {{ faq.q }}
              </button>
            </h2>
            @if (activeFaq === i) {
              <div class="accordion-collapse collapse show">
                <div class="accordion-body text-muted small lh-lg">
                  {{ faq.a }}
                </div>
              </div>
            }
          </div>
        }
      </div>

      <div modal-footer>
        <button type="button" class="btn btn-primary" (click)="faqOpen = false">فهمت، إغلاق</button>
      </div>
    </app-modal>
  `,
  styles: [
    `
      .cl-layout {
        display: flex;
        min-height: 100vh;
      }

      .cl-sidebar {
        width: 270px;
        min-width: 270px;
        background: var(--cl-sidebar-bg);
        color: var(--cl-sidebar-text);
        display: flex;
        flex-direction: column;
        transition: width 0.2s ease, min-width 0.2s ease;
        position: sticky;
        top: 0;
        height: 100vh;
        overflow-y: auto;
        z-index: 1020;
      }

      .cl-layout.sidebar-collapsed .cl-sidebar {
        width: 72px;
        min-width: 72px;
      }

      .cl-sidebar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .cl-logo-icon {
        width: 38px;
        height: 38px;
        min-width: 38px;
        border-radius: 10px;
        background: #2563eb;
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.15rem;
      }

      .cl-sidebar-nav {
        padding: 12px 10px 24px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .cl-nav-group {
        margin-bottom: 4px;
      }

      .cl-group-header {
        width: 100%;
        background: transparent;
        border: none;
        color: #94a3b8;
        font-size: 0.78rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 10px 6px;
        cursor: pointer;
      }

      .cl-group-header:hover {
        color: #fff;
      }

      .cl-group-code {
        display: inline-block;
        background: rgba(59, 130, 246, 0.18);
        color: #93c5fd;
        border-radius: 6px;
        padding: 1px 6px;
        margin-left: 6px;
        font-size: 0.7rem;
      }

      .cl-group-items {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .cl-nav-link {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 9px 12px;
        border-radius: 10px;
        color: #cbd5e1;
        text-decoration: none;
        font-size: 0.88rem;
        font-weight: 600;
        transition: background 0.15s ease, color 0.15s ease;
      }

      .cl-nav-link:hover {
        background: var(--cl-sidebar-hover);
        color: #fff;
      }

      .cl-nav-link.active {
        background: #2563eb;
        color: #fff;
      }

      .cl-nav-link i {
        font-size: 1.05rem;
        width: 20px;
        text-align: center;
      }

      .cl-main-wrapper {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }

      .cl-topbar {
        height: 64px;
        background: #fff;
        border-bottom: 1px solid var(--cl-border);
        padding: 0 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: sticky;
        top: 0;
        z-index: 1010;
      }

      .cl-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: #2563eb;
        color: #fff;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.85rem;
      }

      .cl-main-content {
        padding: 22px;
        flex: 1;
        min-width: 0;
        width: 100%;
      }

      .cl-mobile-backdrop {
        display: none;
      }

      .cl-branch-badge {
        max-width: 240px;
      }

      @media (max-width: 1023.98px) {
        .cl-sidebar {
          position: fixed;
          top: 0;
          right: 0;
          height: 100dvh;
          width: 270px !important;
          min-width: 270px !important;
          z-index: 1050;
          transform: translateX(100%);
          transition: transform 0.25s ease;
          box-shadow: -8px 0 24px rgba(15, 23, 42, 0.25);
        }

        .cl-layout.mobile-menu-open .cl-sidebar {
          transform: translateX(0);
        }

        .cl-mobile-backdrop {
          display: block;
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          z-index: 1040;
          backdrop-filter: blur(1px);
        }

        .cl-topbar {
          padding: 0 12px;
          gap: 8px;
        }

        .cl-branch-badge {
          max-width: 145px;
          font-size: 0.78rem;
        }

        .cl-main-content {
          padding: 14px 12px;
        }
      }
    `
  ]
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);

  collapsed = false;
  mobileMenuOpen = false;
  faqOpen = false;
  activeFaq = 0;

  openGroups: Record<string, boolean> = {
    M1: true,
    M2: true,
    M3: true,
    M4: true,
    M5: true,
    M6: true,
    M7: true,
    M8: true,
    M9: true,
    M10: true,
    M11: true
  };

  readonly navGroups: NavGroup[] = [
    {
      code: 'M1',
      title: 'التأسيس والإعدادات',
      items: [
        { label: 'بيانات السنتر', route: '/setup/company', icon: 'bi-building-gear', permission: 'setup.company.view' },
        { label: 'القاعات', route: '/setup/halls', icon: 'bi-door-open', permission: 'setup.halls.view' },
        { label: 'حجوزات القاعات', route: '/setup/hall-bookings', icon: 'bi-calendar2-check', permission: 'setup.hall_bookings.view' }
      ]
    },
    {
      code: 'M2',
      title: 'المناهج والكتب',
      items: [
        { label: 'المراحل الدراسية', route: '/academic/stages', icon: 'bi-layers', permission: 'academic.view' },
        { label: 'الصفوف والأقسام', route: '/academic/sections', icon: 'bi-diagram-2', permission: 'academic.view' },
        { label: 'المواد الدراسية', route: '/academic/subjects', icon: 'bi-book', permission: 'academic.view' },
        { label: 'الكتب وتسليم الطلاب', route: '/academic/books', icon: 'bi-box-seam', permission: 'academic.view' }
      ]
    },
    {
      code: 'M3',
      title: 'المدرسون والمجموعات',
      items: [
        { label: 'المدرسون والوظائف', route: '/teachers', icon: 'bi-person-workspace', permission: 'teachers.view', exact: true },
        { label: 'المجموعات الدراسية', route: '/teachers/groups', icon: 'bi-collection', permission: ['groups.view', 'teachers.view'] },
        { label: 'الجدول الأسبوعي', route: '/teachers/schedule', icon: 'bi-calendar3-week', permission: ['groups.view', 'teachers.view'] },
        { label: 'مستحقات المدرسين', route: '/teachers/dues', icon: 'bi-calculator', permission: ['teachers.view', 'finance.view'] }
      ]
    },
    {
      code: 'M4',
      title: 'الطلاب والحضور',
      items: [
        { label: 'سجل الطلاب', route: '/students', icon: 'bi-people', permission: 'students.view', exact: true },
        { label: 'كروت الباركود', route: '/students/cards', icon: 'bi-upc', permission: 'students.view' },
        { label: 'الحضور بالباركود', route: '/attendance', icon: 'bi-upc-scan', permission: 'attendance.view' }
      ]
    },
    {
      code: 'M5',
      title: 'الواتساب والتواصل',
      items: [
        { label: 'ربط الواتساب والسجل', route: '/whatsapp/connection', icon: 'bi-whatsapp', permission: 'notifications.view' },
        { label: 'الإرسال الجماعي والدرجات', route: '/whatsapp/bulk', icon: 'bi-send', permission: 'notifications.manage' }
      ]
    },
    {
      code: 'M6',
      title: 'المالية والخزائن',
      items: [
        { label: 'الخزائن والتحويلات', route: '/finance/safes', icon: 'bi-safe2', permission: 'finance.view' },
        { label: 'تحصيل مصروفات المجموعات', route: '/finance/fees', icon: 'bi-cash-coin', permission: 'finance.view' },
        { label: 'الأقساط والمرتجعات', route: '/finance/installments', icon: 'bi-arrow-left-right', permission: 'finance.view' },
        { label: 'المصروفات والإيرادات', route: '/finance/expenses', icon: 'bi-receipt', permission: 'finance.view' }
      ]
    },
    {
      code: 'M7',
      title: 'الأصول والموردون',
      items: [
        { label: 'الموردون', route: '/assets/suppliers', icon: 'bi-truck', permission: ['assets.view', 'finance.view'] },
        { label: 'الأصول والمشتريات', route: '/assets/list', icon: 'bi-pc-display', permission: ['assets.view', 'finance.view'] },
        { label: 'أقساط الأصول', route: '/assets/installments', icon: 'bi-calendar-check', permission: ['assets.view', 'finance.view'] }
      ]
    },
    {
      code: 'M8',
      title: 'الموظفون والرواتب',
      items: [
        { label: 'سجل الموظفين', route: '/staff/employees', icon: 'bi-person-badge', permission: ['staff.view', 'teachers.view'] },
        { label: 'حضور وانصراف الموظفين', route: '/staff/attendance', icon: 'bi-clock-history', permission: ['staff.view', 'teachers.view'] },
        { label: 'الرواتب الشهرية', route: '/staff/salaries', icon: 'bi-wallet2', permission: ['staff.view', 'finance.view'] }
      ]
    },
    {
      code: 'M9',
      title: 'الامتحانات والدرجات',
      items: [
        { label: 'الامتحانات', route: '/exams/list', icon: 'bi-journal-check', permission: 'exams.view' },
        { label: 'رصد الدرجات', route: '/exams/grades', icon: 'bi-pencil-square', permission: 'exams.view' },
        { label: 'مخطط تطور الطالب', route: '/exams/chart', icon: 'bi-graph-up-arrow', permission: 'exams.view' }
      ]
    },
    {
      code: 'M10',
      title: 'التقارير والإحصائيات',
      items: [
        { label: 'مركز التقارير (14 تقرير)', route: '/reports', icon: 'bi-bar-chart-line', permission: ['reports.view', 'finance.view'], exact: true },
        { label: 'التقفيل اليومي', route: '/reports/daily-closing', icon: 'bi-calendar2-check', permission: ['reports.view', 'finance.view'] },
        { label: 'قائمة الدخل', route: '/reports/income-statement', icon: 'bi-graph-up', permission: ['reports.view', 'finance.view'] }
      ]
    },
    {
      code: 'M11',
      title: 'الإدارة والنسخ الاحتياطي',
      items: [
        { label: 'إدارة المستخدمين', route: '/admin/users', icon: 'bi-person-gear', permission: 'users.view' },
        { label: 'الأدوار والصلاحيات', route: '/admin/roles', icon: 'bi-shield-lock', permission: 'roles.view' },
        { label: 'النسخ الاحتياطي', route: '/admin/backup', icon: 'bi-cloud-arrow-down', permission: 'admin.backup' }
      ]
    }
  ];

  readonly faqItems = [
    {
      id: 1,
      q: 'كيف أبدأ تهيئة السنتر لأول مرة؟',
      a: 'ابدأ من قسم التأسيس (M1): ادخل إلى "بيانات السنتر" لرفع الشعار وإدخال الاسم والهاتف والعنوان ونمط طباعة الإيصال (80mm افتراضياً)، ثم أضف القاعات وتكلفتها من شاشة "القاعات".'
    },
    {
      id: 2,
      q: 'كيف أسجل حجز قاعة وأطبع سجل الحجوزات؟',
      a: 'من شاشة "حجوزات القاعات"، اختر القاعة والتاريخ ووقت البداية والنهاية (مع إمكانية ربط المدرس والمجموعة)، وسيتم احتساب التكلفة الافتراضية تلقائياً. يمكنك طباعة السجل بالكامل بزر "طباعة السجل".'
    },
    {
      id: 3,
      q: 'كيف تعمل الحركات النقدية في لوحة التحكم؟',
      a: 'يعتمد النظام على دفتر نقدي موحد (CashMovement) كمصدر وحيد للحقيقة؛ كل إيراد أو مصروف يُسجل في الدفتر ينعكس فوراً على بطاقات "إيرادات اليوم" و"مصروفات اليوم" في لوحة التحكم.'
    },
    {
      id: 4,
      q: 'كيف أتحكم في صلاحيات الموظفين؟',
      a: 'كل مستخدم مرتبط بدور (Role) وفرع (Branch). تظهر في القائمة الجانبية والبطاقات السريعة فقط الشاشات المصرح بها للمستخدم.'
    }
  ];

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      this.auth.fetchMe().subscribe({
        error: () => {
          // Handled by jwtInterceptor on 401
        }
      });
    }
  }

  get visibleGroups(): NavGroup[] {
    return this.navGroups
      .map((g) => ({
        ...g,
        items: g.items.filter((item) => this.auth.hasPermission(item.permission))
      }))
      .filter((g) => g.items.length > 0);
  }

  toggleGroup(code: string): void {
    this.openGroups[code] = !this.openGroups[code];
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  onNavClick(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.mobileMenuOpen = false;
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && this.mobileMenuOpen) {
      this.mobileMenuOpen = false;
    }
  }
}
