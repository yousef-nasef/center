import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcademicService } from '../../../core/services/academic.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, DataTableQuery, Subject } from '../../../core/models/api.models';

@Component({
  selector: 'app-subjects',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>المواد الدراسية</h2>
        <p>تعريف المواد الدراسية المقدمة في السنتر</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="openCreate()"
      >
        <i class="bi bi-plus-lg"></i>
        <span>إضافة مادة جديدة</span>
      </button>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="subjects"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم المادة..."
      emptyMessage="لا توجد مواد دراسية مسجلة"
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
      [title]="editingId ? 'تعديل المادة الدراسية' : 'إضافة مادة دراسية'"
      icon="bi-book text-primary"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="subjectForm" novalidate>
        <div class="mb-2">
          <label class="form-label">اسم المادة <span class="text-danger">*</span></label>
          <input
            type="text"
            class="form-control"
            name="name"
            [(ngModel)]="name"
            required
            placeholder="مثال: الفيزياء"
          />
        </div>
      </form>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="subjectForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديل' : 'إضافة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class SubjectsComponent implements OnInit {
  private readonly academic = inject(AcademicService);
  private readonly alert = inject(AlertService);

  subjects: Subject[] = [];
  total = 0;
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;
  name = '';

  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم المادة', sortable: true },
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
    this.academic.getSubjects(this.query).subscribe({
      next: (res) => {
        this.subjects = res.data || [];
        this.total = res.total || 0;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل المواد الدراسية');
      }
    });
  }

  openCreate(): void {
    this.editingId = null;
    this.name = '';
    this.modalOpen = true;
  }

  openEdit(row: Subject): void {
    this.editingId = row._id || null;
    this.name = row.name;
    this.modalOpen = true;
  }

  save(): void {
    if (!this.name.trim()) {
      this.alert.error('يرجى إدخال اسم المادة');
      return;
    }
    this.saving = true;
    const req$ = this.editingId
      ? this.academic.updateSubject(this.editingId, this.name.trim())
      : this.academic.createSubject(this.name.trim());

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ المادة');
      }
    });
  }

  async remove(row: Subject): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`المادة "${row.name}"`))) return;
    this.academic.deleteSubject(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المادة')
    });
  }
}
