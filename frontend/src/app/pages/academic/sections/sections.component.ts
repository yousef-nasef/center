import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcademicService } from '../../../core/services/academic.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, DataTableQuery, Section, Stage } from '../../../core/models/api.models';

@Component({
  selector: 'app-sections',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الصفوف والأقسام الدراسية</h2>
        <p>إدارة الصفوف الدراسية وربطها بالمراحل مع التصفية حسب المرحلة</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="openCreate()"
      >
        <i class="bi bi-plus-lg"></i>
        <span>إضافة صف / قسم</span>
      </button>
    </div>

    <!-- Filter by Stage -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-12 col-md-4">
          <label class="form-label small mb-1">تصفية حسب المرحلة الدراسية</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterStageId" (ngModelChange)="load()">
            <option value="">جميع المراحل</option>
            @for (st of stages; track st._id) {
              <option [value]="st._id">{{ st.name }}</option>
            }
          </select>
        </div>
        @if (filterStageId) {
          <div class="col-auto">
            <button type="button" class="btn btn-outline-secondary btn-sm" (click)="filterStageId = ''; load()">
              عرض الكل
            </button>
          </div>
        }
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="sections"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم الصف أو المرحلة..."
      emptyMessage="لا توجد صفوف مسجلة"
      (queryChange)="onQueryChange($event)"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <button type="button" class="btn btn-sm btn-outline-primary" title="تعديل" (click)="openEdit(row)">
          <i class="bi bi-pencil-square"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" title="حذف" (click)="remove(row)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل الصف / القسم' : 'إضافة صف / قسم جديد'"
      icon="bi-diagram-2 text-primary"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="sectionForm" novalidate>
        <div class="mb-3">
          <label class="form-label">المرحلة الدراسية <span class="text-danger">*</span></label>
          <select class="form-select" name="stageId" [(ngModel)]="form.stageId" required>
            <option value="">-- اختر المرحلة --</option>
            @for (st of stages; track st._id) {
              <option [value]="st._id">{{ st.name }}</option>
            }
          </select>
        </div>
        <div class="mb-2">
          <label class="form-label">اسم الصف / القسم <span class="text-danger">*</span></label>
          <input
            type="text"
            class="form-control"
            name="name"
            [(ngModel)]="form.name"
            required
            placeholder="مثال: الصف الثالث الثانوي"
          />
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="sectionForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديل' : 'إضافة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class SectionsComponent implements OnInit {
  private readonly academic = inject(AcademicService);
  private readonly alert = inject(AlertService);

  stages: Stage[] = [];
  sections: Section[] = [];
  total = 0;
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;
  filterStageId = '';

  form = { name: '', stageId: '' };
  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم الصف / القسم', sortable: true },
    { key: 'stageId.name', label: 'المرحلة الدراسية', sortable: false },
    { key: 'createdAt', label: 'تاريخ الإضافة', sortable: true, type: 'date' }
  ];

  ngOnInit(): void {
    this.academic.lookupStages().subscribe({
      next: (res) => (this.stages = res.data || [])
    });
    this.load();
  }

  onQueryChange(q: DataTableQuery): void {
    this.query = q;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.academic
      .getSections({ ...this.query, stageId: this.filterStageId || undefined })
      .subscribe({
        next: (res) => {
          this.sections = res.data || [];
          this.total = res.total || 0;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل الصفوف');
        }
      });
  }

  openCreate(): void {
    this.editingId = null;
    this.form = { name: '', stageId: this.filterStageId || '' };
    this.modalOpen = true;
  }

  openEdit(row: Section): void {
    this.editingId = row._id || null;
    this.form = {
      name: row.name,
      stageId: typeof row.stageId === 'object' ? row.stageId?._id || '' : row.stageId || ''
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim() || !this.form.stageId) {
      this.alert.error('يرجى اختيار المرحلة وإدخال اسم الصف');
      return;
    }
    this.saving = true;
    const payload = { name: this.form.name.trim(), stageId: this.form.stageId };
    const req$ = this.editingId
      ? this.academic.updateSection(this.editingId, payload)
      : this.academic.createSection(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الصف');
      }
    });
  }

  async remove(row: Section): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`الصف "${row.name}"`))) return;
    this.academic.deleteSection(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الصف')
    });
  }
}
