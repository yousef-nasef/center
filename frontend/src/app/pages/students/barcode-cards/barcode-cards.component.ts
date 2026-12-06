import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { SetupService } from '../../../core/services/setup.service';
import { CompanyData, Group } from '../../../core/models/api.models';

@Component({
  selector: 'app-barcode-cards',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header no-print">
      <div>
        <h2>كروت الباركود القابلة للطباعة</h2>
        <p>طباعة كارت باركود لطالب واحد أو لجميع طلاب مجموعة كاملة</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1"
        (click)="printCards()"
        [disabled]="cards.length === 0"
      >
        <i class="bi bi-printer"></i>
        <span>طباعة الكروت ({{ cards.length }})</span>
      </button>
    </div>

    <!-- Selector -->
    <div class="cl-card p-3 mb-4 no-print">
      <div class="row g-3 align-items-end">
        <div class="col-12 col-md-4">
          <label class="form-label small mb-1">طباعة حسب المجموعة</label>
          <select class="form-select" [(ngModel)]="selectedGroupId" (ngModelChange)="loadByGroup()">
            <option value="">-- اختر مجموعة --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-4">
          <label class="form-label small mb-1">أو اختيار طالب محدد</label>
          <select class="form-select" [(ngModel)]="selectedStudentId" (ngModelChange)="loadSingleStudent()">
            <option value="">-- اختر طالباً --</option>
            @for (st of allStudents; track st._id) {
              <option [value]="st._id">{{ st.name }} ({{ st.barcode }})</option>
            }
          </select>
        </div>
      </div>
    </div>

    <!-- Printable Cards Grid -->
    <div class="cards-grid">
      @for (st of cards; track st._id) {
        <div class="id-card border rounded-4 p-3 bg-white shadow-sm">
          <div class="d-flex justify-content-between align-items-center border-bottom pb-2 mb-2">
            <div>
              <div class="fw-bold text-primary small">{{ company?.name || 'CenterLogeen' }}</div>
              <div class="text-muted" style="font-size: 0.7rem">{{ company?.phone || '' }}</div>
            </div>
            @if (company?.logoUrl) {
              <img [src]="company!.logoUrl" alt="Logo" style="max-height: 32px" />
            } @else {
              <i class="bi bi-mortarboard-fill text-primary fs-4"></i>
            }
          </div>

          <div class="fw-bold fs-6 text-dark mb-1">{{ st.name }}</div>
          <div class="small text-muted mb-1">
            {{ getStageName(st) }} — {{ getSectionName(st) }}
          </div>
          <div class="small text-muted mb-2">
            <i class="bi bi-telephone ms-1"></i>{{ st.phone1 }}
          </div>

          <!-- Visual Barcode Bars -->
          <div class="barcode-box text-center border rounded-3 p-2 bg-light">
            <svg [attr.viewBox]="'0 0 ' + getBars(st.barcode || '').length * 3 + ' 42'" class="barcode-svg">
              @for (bar of getBars(st.barcode || ''); track $index) {
                @if (bar === 1) {
                  <rect [attr.x]="$index * 3" y="0" width="2.2" height="42" fill="#0f172a" />
                }
              }
            </svg>
            <div class="fw-bold font-monospace small mt-1 tracking-wide">{{ st.barcode }}</div>
          </div>
        </div>
      } @empty {
        <div class="cl-card p-5 text-center text-muted w-100">
          اختر مجموعة أو طالباً لعرض وطباعة كروت الباركود
        </div>
      }
    </div>
  `,
  styles: [
    `
      .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 16px;
      }
      .id-card {
        break-inside: avoid;
      }
      .barcode-svg {
        width: 100%;
        max-width: 220px;
        height: 42px;
      }
      @media print {
        .cards-grid {
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
      }
    `
  ]
})
export class BarcodeCardsComponent implements OnInit {
  private readonly studentsService = inject(StudentsService);
  private readonly teachersService = inject(TeachersService);
  private readonly setupService = inject(SetupService);
  private readonly route = inject(ActivatedRoute);

  company: CompanyData | null = null;
  groups: Group[] = [];
  allStudents: StudentRecord[] = [];
  cards: StudentRecord[] = [];

  selectedGroupId = '';
  selectedStudentId = '';

  ngOnInit(): void {
    this.setupService.getCompany().subscribe({ next: (r) => (this.company = r.data) });
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
    this.studentsService.getStudents({ limit: 'all' }).subscribe({
      next: (r) => {
        this.allStudents = r.data || [];
        const presetId = this.route.snapshot.queryParamMap.get('studentId');
        if (presetId) {
          this.selectedStudentId = presetId;
          this.loadSingleStudent();
        }
      }
    });
  }

  loadByGroup(): void {
    this.selectedStudentId = '';
    if (!this.selectedGroupId) {
      this.cards = [];
      return;
    }
    this.studentsService.getStudents({ groupId: this.selectedGroupId, limit: 'all' }).subscribe({
      next: (r) => (this.cards = r.data || [])
    });
  }

  loadSingleStudent(): void {
    this.selectedGroupId = '';
    const found = this.allStudents.find((s) => s._id === this.selectedStudentId);
    this.cards = found ? [found] : [];
  }

  getStageName(st: StudentRecord): string {
    return typeof st.stageId === 'object' ? st.stageId?.name || '' : '';
  }

  getSectionName(st: StudentRecord): string {
    return typeof st.sectionId === 'object' ? st.sectionId?.name || '' : '';
  }

  // Deterministic pseudo-Code128 bar pattern from barcode string
  getBars(code: string): number[] {
    const bars: number[] = [1, 0, 1, 1, 0, 1];
    for (let i = 0; i < code.length; i++) {
      const c = code.charCodeAt(i);
      for (let bit = 0; bit < 6; bit++) {
        bars.push((c >> bit) & 1);
      }
      bars.push(0);
    }
    bars.push(1, 0, 1, 1, 0, 1);
    return bars;
  }

  printCards(): void {
    window.print();
  }
}
