import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  TemplateRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataTableColumn, DataTableQuery } from '../../../core/models/api.models';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-card p-3">
      <!-- Toolbar -->
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 no-print">
        <div class="d-flex flex-wrap align-items-center gap-2">
          <!-- Page Size Selector -->
          <div class="d-flex align-items-center gap-2">
            <label class="text-muted small mb-0 text-nowrap">عرض</label>
            <select
              class="form-select form-select-sm"
              style="width: auto; min-width: 82px"
              [ngModel]="pageSize"
              (ngModelChange)="onPageSizeChange($event)"
            >
              <option [ngValue]="10">10</option>
              <option [ngValue]="25">25</option>
              <option [ngValue]="50">50</option>
              <option [ngValue]="100">100</option>
              <option [ngValue]="'all'">الكل</option>
            </select>
          </div>

          <!-- Instant Search -->
          <div class="input-group input-group-sm" style="flex: 1 1 200px; min-width: 0; max-width: 320px">
            <span class="input-group-text bg-white border-end-0 text-muted">
              <i class="bi bi-search"></i>
            </span>
            <input
              type="text"
              class="form-control border-start-0"
              [placeholder]="searchPlaceholder"
              [ngModel]="searchTerm"
              (ngModelChange)="onSearchChange($event)"
            />
            @if (searchTerm) {
              <button
                type="button"
                class="btn btn-outline-secondary"
                (click)="onSearchChange('')"
                title="مسح البحث"
              >
                <i class="bi bi-x"></i>
              </button>
            }
          </div>
        </div>

        <div class="d-flex align-items-center gap-2">
          <ng-content select="[table-toolbar]"></ng-content>
          @if (showPrint) {
            <button
              type="button"
              class="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              (click)="triggerPrint()"
            >
              <i class="bi bi-printer"></i>
              <span>طباعة</span>
            </button>
          }
        </div>
      </div>

      <!-- Table -->
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th style="width: 52px">#</th>
              @for (col of columns; track col.key) {
                <th
                  [style.width]="col.width || null"
                  [class.cursor-pointer]="col.sortable !== false"
                  (click)="col.sortable !== false && toggleSort(col.key)"
                >
                  <div class="d-inline-flex align-items-center gap-1">
                    <span>{{ col.label }}</span>
                    @if (col.sortable !== false) {
                      <i
                        class="bi small"
                        [ngClass]="
                          sortBy === col.key
                            ? sortDir === 'asc'
                              ? 'bi-sort-up text-primary'
                              : 'bi-sort-down text-primary'
                            : 'bi-arrow-down-up text-muted opacity-50'
                        "
                      ></i>
                    }
                  </div>
                </th>
              }
              @if (actionsTemplate) {
                <th class="text-center no-print" style="width: 130px">الإجراءات</th>
              }
            </tr>
          </thead>

          <tbody>
            @if (loading) {
              <tr>
                <td [attr.colspan]="colSpan" class="text-center py-4 text-muted">
                  <div class="spinner-border spinner-border-sm text-primary ms-2" role="status"></div>
                  جاري تحميل البيانات...
                </td>
              </tr>
            } @else if (displayedRows.length === 0) {
              <tr>
                <td [attr.colspan]="colSpan" class="text-center py-4 text-muted">
                  <i class="bi bi-inbox fs-4 d-block mb-1 opacity-50"></i>
                  {{ emptyMessage }}
                </td>
              </tr>
            } @else {
              @for (row of displayedRows; track trackByRow($index, row)) {
                <tr>
                  <td class="text-muted small">{{ startIndex + $index + 1 }}</td>
                  @for (col of columns; track col.key) {
                    <td>
                      @if (cellTemplates[col.key]) {
                        <ng-container
                          *ngTemplateOutlet="cellTemplates[col.key]; context: { $implicit: row, value: getCellValue(row, col.key) }"
                        ></ng-container>
                      } @else {
                        {{ formatCellValue(getCellValue(row, col.key), col.type) }}
                      }
                    </td>
                  }
                  @if (actionsTemplate) {
                    <td class="text-center no-print">
                      <ng-container
                        *ngTemplateOutlet="actionsTemplate; context: { $implicit: row }"
                      ></ng-container>
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <!-- Footer / Pagination -->
      <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-2 border-top no-print">
        <div class="text-muted small">
          @if (effectiveTotal > 0) {
            عرض {{ startIndex + 1 }} إلى {{ endIndex }} من إجمالي {{ effectiveTotal }} سجل
          } @else {
            إجمالي السجلات: 0
          }
        </div>

        @if (pageSize !== 'all' && totalPages > 1) {
          <nav aria-label="التنقل بين الصفحات">
            <ul class="pagination pagination-sm mb-0">
              <li class="page-item" [class.disabled]="page <= 1">
                <button class="page-link" type="button" (click)="goToPage(page - 1)">السابق</button>
              </li>

              @for (p of visiblePages; track p) {
                <li class="page-item" [class.active]="p === page">
                  <button class="page-link" type="button" (click)="goToPage(p)">{{ p }}</button>
                </li>
              }

              <li class="page-item" [class.disabled]="page >= totalPages">
                <button class="page-link" type="button" (click)="goToPage(page + 1)">التالي</button>
              </li>
            </ul>
          </nav>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .cursor-pointer {
        cursor: pointer;
        user-select: none;
      }
    `
  ]
})
export class DataTableComponent implements OnChanges {
  @Input() columns: DataTableColumn[] = [];
  @Input() data: any[] = [];
  @Input() total = 0;
  @Input() loading = false;
  @Input() serverSide = false;
  @Input() searchPlaceholder = 'بحث فوري...';
  @Input() emptyMessage = 'لا توجد بيانات لعرضها';
  @Input() showPrint = true;
  @Input() actionsTemplate?: TemplateRef<any>;
  @Input() cellTemplates: Record<string, TemplateRef<any>> = {};

  @Output() queryChange = new EventEmitter<DataTableQuery>();
  @Output() printRequested = new EventEmitter<void>();

  searchTerm = '';
  page = 1;
  pageSize: number | 'all' = 25;
  sortBy = '';
  sortDir: 'asc' | 'desc' = 'desc';

  displayedRows: any[] = [];
  effectiveTotal = 0;

  ngOnChanges(): void {
    this.recomputeRows();
  }

  get colSpan(): number {
    return this.columns.length + 1 + (this.actionsTemplate ? 1 : 0);
  }

  get startIndex(): number {
    if (this.pageSize === 'all') return 0;
    return (this.page - 1) * this.pageSize;
  }

  get endIndex(): number {
    return Math.min(this.startIndex + this.displayedRows.length, this.effectiveTotal);
  }

  get totalPages(): number {
    if (this.pageSize === 'all' || this.effectiveTotal === 0) return 1;
    return Math.max(1, Math.ceil(this.effectiveTotal / this.pageSize));
  }

  get visiblePages(): number[] {
    const pages: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, this.page - 2);
    const end = Math.min(this.totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  onSearchChange(val: string): void {
    this.searchTerm = val;
    this.page = 1;
    this.emitOrRecompute();
  }

  onPageSizeChange(val: number | 'all'): void {
    this.pageSize = val;
    this.page = 1;
    this.emitOrRecompute();
  }

  toggleSort(key: string): void {
    if (this.sortBy === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = key;
      this.sortDir = 'asc';
    }
    this.emitOrRecompute();
  }

  goToPage(target: number): void {
    if (target < 1 || target > this.totalPages || target === this.page) return;
    this.page = target;
    this.emitOrRecompute();
  }

  triggerPrint(): void {
    if (this.printRequested.observed) {
      this.printRequested.emit();
    } else {
      window.print();
    }
  }

  trackByRow(index: number, row: any): string | number {
    return row?._id || row?.id || index;
  }

  getCellValue(row: any, path: string): any {
    if (!row || !path) return '';
    return path.split('.').reduce((acc, part) => (acc != null ? acc[part] : undefined), row);
  }

  formatCellValue(value: any, type?: DataTableColumn['type']): string {
    if (value === null || value === undefined || value === '') return '—';
    if (type === 'currency') {
      return `${Number(value).toLocaleString('ar-EG')} ج.م`;
    }
    if (type === 'number') {
      return Number(value).toLocaleString('ar-EG');
    }
    if (type === 'date') {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('ar-EG');
    }
    return String(value);
  }

  private emitOrRecompute(): void {
    if (this.serverSide) {
      this.queryChange.emit({
        search: this.searchTerm.trim(),
        page: this.page,
        limit: this.pageSize,
        sortBy: this.sortBy || 'createdAt',
        sortDir: this.sortDir
      });
    } else {
      this.recomputeRows();
    }
  }

  private recomputeRows(): void {
    if (this.serverSide) {
      this.displayedRows = this.data || [];
      this.effectiveTotal = this.total || this.displayedRows.length;
      return;
    }

    let rows = [...(this.data || [])];

    if (this.searchTerm.trim()) {
      const q = this.searchTerm.trim().toLowerCase();
      rows = rows.filter((row) =>
        this.columns.some((col) => {
          const v = this.getCellValue(row, col.key);
          return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
        })
      );
    }

    if (this.sortBy) {
      const factor = this.sortDir === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        const va = this.getCellValue(a, this.sortBy) ?? '';
        const vb = this.getCellValue(b, this.sortBy) ?? '';
        if (typeof va === 'number' && typeof vb === 'number') {
          return (va - vb) * factor;
        }
        return String(va).localeCompare(String(vb), 'ar') * factor;
      });
    }

    this.effectiveTotal = rows.length;
    if (this.pageSize === 'all') {
      this.displayedRows = rows;
    } else {
      const start = (this.page - 1) * this.pageSize;
      this.displayedRows = rows.slice(start, start + this.pageSize);
    }
  }
}
