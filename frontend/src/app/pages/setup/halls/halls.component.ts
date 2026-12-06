import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SetupService } from '../../../core/services/setup.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { DataTableColumn, DataTableQuery, Hall } from '../../../core/models/api.models';

@Component({
  selector: 'app-halls',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>إدارة القاعات</h2>
        <p>تعريف قاعات السنتر وتكلفة حجز القاعة وتكلفة الطالب</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="openCreateModal()"
      >
        <i class="bi bi-plus-lg"></i>
        <span>إضافة قاعة جديدة</span>
      </button>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="halls"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم القاعة..."
      emptyMessage="لا توجد قاعات مسجلة بعد"
      (queryChange)="onQueryChange($event)"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <button
          type="button"
          class="btn btn-sm btn-outline-primary"
          title="تعديل"
          (click)="openEditModal(row)"
        >
          <i class="bi bi-pencil-square"></i>
        </button>
        <button
          type="button"
          class="btn btn-sm btn-outline-danger"
          title="حذف"
          (click)="deleteHall(row)"
        >
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <!-- Add / Edit Hall Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات القاعة' : 'إضافة قاعة جديدة'"
      icon="bi-door-open text-primary"
      (close)="closeModal()"
    >
      <form #hallForm="ngForm" (ngSubmit)="saveHall()" id="hallModalForm" novalidate>
        <div class="mb-3">
          <label class="form-label">اسم القاعة <span class="text-danger">*</span></label>
          <input
            type="text"
            class="form-control"
            name="name"
            [(ngModel)]="form.name"
            required
            placeholder="مثال: القاعة الرئيسية (A1)"
          />
        </div>

        <div class="row g-3">
          <div class="col-12 col-sm-6">
            <label class="form-label">تكلفة القاعة (ج.م) <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="hallCost"
              [(ngModel)]="form.hallCost"
              required
              min="0"
              step="1"
            />
          </div>

          <div class="col-12 col-sm-6">
            <label class="form-label">تكلفة الطالب (ج.م) <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="studentCost"
              [(ngModel)]="form.studentCost"
              required
              min="0"
              step="1"
            />
          </div>
        </div>
      </form>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="closeModal()">إلغاء</button>
        <button
          type="submit"
          form="hallModalForm"
          class="btn btn-primary px-4"
          [disabled]="saving"
        >
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديلات' : 'إضافة القاعة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class HallsComponent implements OnInit {
  private readonly setupService = inject(SetupService);
  private readonly alert = inject(AlertService);

  halls: Hall[] = [];
  total = 0;
  loading = false;
  saving = false;

  modalOpen = false;
  editingId: string | null = null;
  form: Hall = { name: '', hallCost: 0, studentCost: 0 };

  currentQuery: DataTableQuery = {
    search: '',
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortDir: 'desc'
  };

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم القاعة', sortable: true },
    { key: 'hallCost', label: 'تكلفة القاعة', sortable: true, type: 'currency' },
    { key: 'studentCost', label: 'تكلفة الطالب', sortable: true, type: 'currency' },
    { key: 'createdAt', label: 'تاريخ الإضافة', sortable: true, type: 'date' }
  ];

  ngOnInit(): void {
    this.loadHalls();
  }

  onQueryChange(query: DataTableQuery): void {
    this.currentQuery = query;
    this.loadHalls();
  }

  loadHalls(): void {
    this.loading = true;
    this.setupService.getHalls(this.currentQuery).subscribe({
      next: (res) => {
        this.halls = res.data || [];
        this.total = res.total || 0;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل القاعات');
      }
    });
  }

  openCreateModal(): void {
    this.editingId = null;
    this.form = { name: '', hallCost: 0, studentCost: 0 };
    this.modalOpen = true;
  }

  openEditModal(hall: Hall): void {
    this.editingId = hall._id || null;
    this.form = {
      name: hall.name,
      hallCost: hall.hallCost,
      studentCost: hall.studentCost
    };
    this.modalOpen = true;
  }

  closeModal(): void {
    this.modalOpen = false;
  }

  saveHall(): void {
    if (!this.form.name.trim()) {
      this.alert.error('يرجى إدخال اسم القاعة');
      return;
    }

    this.saving = true;
    const req$ = this.editingId
      ? this.setupService.updateHall(this.editingId, this.form)
      : this.setupService.createHall(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم حفظ القاعة بنجاح');
        this.loadHalls();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ القاعة');
      }
    });
  }

  async deleteHall(hall: Hall): Promise<void> {
    if (!hall._id) return;
    const confirmed = await this.alert.confirmDelete(`القاعة "${hall.name}"`);
    if (!confirmed) return;

    this.setupService.deleteHall(hall._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم حذف القاعة');
        this.loadHalls();
      },
      error: (err) => {
        this.alert.error(err?.error?.message || 'تعذر حذف القاعة');
      }
    });
  }
}
