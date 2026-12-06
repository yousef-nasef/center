import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcademicService } from '../../../core/services/academic.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, DataTableQuery, Stage } from '../../../core/models/api.models';

@Component({
  selector: 'app-stages',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>المراحل الدراسية</h2>
        <p>إدارة المراحل التعليمية بالسنتر (ابتدائي، إعدادي، ثانوي...)</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="openCreate()"
      >
        <i class="bi bi-plus-lg"></i>
        <span>إضافة مرحلة جديدة</span>
      </button>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="stages"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم المرحلة..."
      emptyMessage="لا توجد مراحل دراسية مسجلة"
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
      [title]="editingId ? 'تعديل المرحلة الدراسية' : 'إضافة مرحلة دراسية'"
      icon="bi-layers text-primary"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="stageForm" novalidate>
        <div class="mb-2">
          <label class="form-label">اسم المرحلة <span class="text-danger">*</span></label>
          <input
            type="text"
            class="form-control"
            name="name"
            [(ngModel)]="name"
            required
            placeholder="مثال: المرحلة الثانوية"
          />
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="stageForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديل' : 'إضافة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class StagesComponent implements OnInit {
  private readonly academic = inject(AcademicService);
  private readonly alert = inject(AlertService);

  stages: Stage[] = [];
  total = 0;
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;
  name = '';

  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم المرحلة', sortable: true },
    { key: 'createdAt', label: 'تاريخ الإضافة', sortable: true, type: 'date' }
  ];

  ngOnInit(): void {
    this.load();
  }

  onQueryChange(q: DataTableQuery): void {
    this.query = q;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.academic.getStages(this.query).subscribe({
      next: (res) => {
        this.stages = res.data || [];
        this.total = res.total || 0;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل المراحل الدراسية');
      }
    });
  }

  openCreate(): void {
    this.editingId = null;
    this.name = '';
    this.modalOpen = true;
  }

  openEdit(row: Stage): void {
    this.editingId = row._id || null;
    this.name = row.name;
    this.modalOpen = true;
  }

  save(): void {
    if (!this.name.trim()) {
      this.alert.error('يرجى إدخال اسم المرحلة');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.academic.updateStage(this.editingId, this.name.trim())
      : this.academic.createStage(this.name.trim());

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ المرحلة');
      }
    });
  }

  async remove(row: Stage): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`المرحلة "${row.name}"`))) return;
    this.academic.deleteStage(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المرحلة')
    });
  }
}
