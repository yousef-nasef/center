import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { REPORTS_CATALOG, ReportDefinition } from '../reports.catalog';

@Component({
  selector: 'app-reports-hub',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>مركز التقارير والإحصائيات</h2>
        <p>جميع التقارير المالية والأكاديمية والإدارية مع الفلترة المتقدمة والطباعة الفورية</p>
      </div>
    </div>

    @for (section of sections; track section.key) {
      <div class="mb-4">
        <h5 class="fw-bold mb-3 d-flex align-items-center gap-2">
          <i class="bi" [ngClass]="section.icon + ' ' + section.color"></i>
          <span>{{ section.title }}</span>
        </h5>
        <div class="row g-3">
          @for (rep of getByCategory(section.key); track rep.key) {
            <div class="col-md-6 col-xl-4">
              <a [routerLink]="['/reports', rep.key]" class="text-decoration-none">
                <div class="cl-card p-3 h-100 report-card">
                  <div class="d-flex align-items-start gap-3">
                    <div class="report-icon" [ngClass]="section.bg">
                      <i class="bi" [ngClass]="rep.icon"></i>
                    </div>
                    <div class="flex-grow-1">
                      <div class="fw-bold text-dark mb-1">{{ rep.title }}</div>
                      <div class="small text-muted">{{ rep.description }}</div>
                    </div>
                    <i class="bi bi-arrow-left text-muted"></i>
                  </div>
                </div>
              </a>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [
    `
      .report-card {
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .report-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
      }
      .report-icon {
        width: 44px;
        height: 44px;
        min-width: 44px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.2rem;
      }
    `
  ]
})
export class ReportsHubComponent {
  readonly sections: Array<{
    key: 'finance' | 'students' | 'staff';
    title: string;
    icon: string;
    color: string;
    bg: string;
  }> = [
    {
      key: 'finance',
      title: 'التقارير المالية والخزائن',
      icon: 'bi-cash-coin',
      color: 'text-success',
      bg: 'bg-success-subtle text-success'
    },
    {
      key: 'students',
      title: 'تقارير الطلاب والحضور والتحصيل',
      icon: 'bi-people',
      color: 'text-primary',
      bg: 'bg-primary-subtle text-primary'
    },
    {
      key: 'staff',
      title: 'تقارير المدرسين والقاعات والرواتب',
      icon: 'bi-briefcase',
      color: 'text-warning',
      bg: 'bg-warning-subtle text-warning'
    }
  ];

  getByCategory(cat: 'finance' | 'students' | 'staff'): ReportDefinition[] {
    return REPORTS_CATALOG.filter((r) => r.category === cat);
  }
}
