import { Component, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcademicService } from '../../../core/services/academic.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import {
  DataTableColumn,
  DataTableQuery,
  Employee,
  Group,
  Section,
  Stage,
  Subject
} from '../../../core/models/api.models';

@Component({
  selector: 'app-groups-list',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>المجموعات الدراسية</h2>
        <p>إدارة المجموعات وربطها بالمرحلة والصف والمادة والمدرس ونظام الدفع</p>
      </div>
      <button
        type="button"
        class="btn btn-primary d-inline-flex align-items-center gap-1 no-print"
        (click)="openCreate()"
      >
        <i class="bi bi-plus-lg"></i>
        <span>إضافة مجموعة جديدة</span>
      </button>
    </div>

    <!-- Cascading Filters -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">المرحلة</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterStageId" (ngModelChange)="onFilterStageChange()">
            <option value="">الكل</option>
            @for (st of stages; track st._id) {
              <option [value]="st._id">{{ st.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">الصف / القسم</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterSectionId" (ngModelChange)="loadGroups()">
            <option value="">الكل</option>
            @for (sec of filterSections; track sec._id) {
              <option [value]="sec._id">{{ sec.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">المدرس</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterTeacherId" (ngModelChange)="loadGroups()">
            <option value="">الكل</option>
            @for (t of teachers; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <button type="button" class="btn btn-outline-secondary btn-sm w-100" (click)="resetFilters()">
            إعادة تعيين التصفية
          </button>
        </div>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="groups"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [cellTemplates]="cellTemplates"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث باسم المجموعة أو المدرس أو المادة..."
      emptyMessage="لا توجد مجموعات مسجلة"
      (queryChange)="onQueryChange($event)"
    ></app-data-table>

    <ng-template #payModeTpl let-row>
      <span
        class="badge rounded-pill px-2"
        [ngClass]="row.payMode === 'monthly' ? 'bg-primary-subtle text-primary' : 'bg-info-subtle text-info-emphasis'"
      >
        {{ row.payMode === 'monthly' ? 'شهري' : 'بالحصة' }}
      </span>
    </ng-template>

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

    <!-- Add / Edit Group Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل المجموعة' : 'إضافة مجموعة جديدة'"
      icon="bi-collection text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="groupForm" novalidate>
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label">اسم المجموعة <span class="text-danger">*</span></label>
            <input
              type="text"
              class="form-control"
              name="name"
              [(ngModel)]="form.name"
              required
              placeholder="مثال: مجموعة فيزياء 3ث - سبت وثلاثاء"
            />
          </div>

          <div class="col-6 col-md-3">
            <label class="form-label">التكلفة (ج.م) <span class="text-danger">*</span></label>
            <input
              type="number"
              class="form-control"
              name="cost"
              [(ngModel)]="form.cost"
              required
              min="0"
            />
          </div>

          <div class="col-6 col-md-3">
            <label class="form-label">نظام الدفع</label>
            <select class="form-select" name="payMode" [(ngModel)]="form.payMode">
              <option value="monthly">شهري</option>
              <option value="session">بالحصة</option>
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">المرحلة الدراسية <span class="text-danger">*</span></label>
            <select
              class="form-select"
              name="stageId"
              [(ngModel)]="form.stageId"
              (ngModelChange)="onFormStageChange($event)"
              required
            >
              <option value="">-- اختر المرحلة --</option>
              @for (st of stages; track st._id) {
                <option [value]="st._id">{{ st.name }}</option>
              }
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الصف / القسم <span class="text-danger">*</span></label>
            <select
              class="form-select"
              name="sectionId"
              [(ngModel)]="form.sectionId"
              [disabled]="!form.stageId"
              required
            >
              <option value="">-- اختر الصف --</option>
              @for (sec of formSections; track sec._id) {
                <option [value]="sec._id">{{ sec.name }}</option>
              }
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">المادة الدراسية <span class="text-danger">*</span></label>
            <select class="form-select" name="subjectId" [(ngModel)]="form.subjectId" required>
              <option value="">-- اختر المادة --</option>
              @for (sub of subjects; track sub._id) {
                <option [value]="sub._id">{{ sub.name }}</option>
              }
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">المدرس <span class="text-danger">*</span></label>
            <select class="form-select" name="teacherId" [(ngModel)]="form.teacherId" required>
              <option value="">-- اختر المدرس --</option>
              @for (t of teachers; track t._id) {
                <option [value]="t._id">{{ t.name }}</option>
              }
            </select>
          </div>
        </div>
      </form>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="groupForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديل' : 'إضافة المجموعة' }}
        </button>
      </div>
    </app-modal>
  `
})
export class GroupsListComponent implements OnInit {
  private readonly academic = inject(AcademicService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  @ViewChild('payModeTpl', { static: true }) payModeTpl!: TemplateRef<any>;

  stages: Stage[] = [];
  filterSections: Section[] = [];
  formSections: Section[] = [];
  subjects: Subject[] = [];
  teachers: Employee[] = [];

  groups: Group[] = [];
  total = 0;
  loading = false;
  saving = false;

  filterStageId = '';
  filterSectionId = '';
  filterTeacherId = '';

  modalOpen = false;
  editingId: string | null = null;
  form = {
    name: '',
    cost: 0,
    stageId: '',
    sectionId: '',
    subjectId: '',
    teacherId: '',
    payMode: 'monthly' as 'monthly' | 'session'
  };

  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };
  cellTemplates: Record<string, TemplateRef<any>> = {};

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'اسم المجموعة', sortable: true },
    { key: 'stageId.name', label: 'المرحلة', sortable: false },
    { key: 'sectionId.name', label: 'الصف', sortable: false },
    { key: 'subjectId.name', label: 'المادة', sortable: false },
    { key: 'teacherId.name', label: 'المدرس', sortable: false },
    { key: 'cost', label: 'التكلفة', sortable: true, type: 'currency' },
    { key: 'payMode', label: 'نظام الدفع', sortable: true }
  ];

  ngOnInit(): void {
    this.cellTemplates = { payMode: this.payModeTpl };
    this.academic.lookupStages().subscribe({ next: (res) => (this.stages = res.data || []) });
    this.academic.lookupSubjects().subscribe({ next: (res) => (this.subjects = res.data || []) });
    this.teachersService.lookupTeachers().subscribe({ next: (res) => (this.teachers = res.data || []) });
    this.loadGroups();
  }

  onFilterStageChange(): void {
    this.filterSectionId = '';
    if (this.filterStageId) {
      this.academic.lookupSectionsByStage(this.filterStageId).subscribe({
        next: (res) => (this.filterSections = res.data || [])
      });
    } else {
      this.filterSections = [];
    }
    this.loadGroups();
  }

  resetFilters(): void {
    this.filterStageId = '';
    this.filterSectionId = '';
    this.filterTeacherId = '';
    this.filterSections = [];
    this.loadGroups();
  }

  onQueryChange(q: DataTableQuery): void {
    this.query = q;
    this.loadGroups();
  }

  loadGroups(): void {
    this.loading = true;
    this.teachersService
      .getGroups({
        ...this.query,
        stageId: this.filterStageId || undefined,
        sectionId: this.filterSectionId || undefined,
        teacherId: this.filterTeacherId || undefined
      })
      .subscribe({
        next: (res) => {
          this.groups = res.data || [];
          this.total = res.total || 0;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل المجموعات');
        }
      });
  }

  onFormStageChange(stageId: string, presetSectionId = ''): void {
    this.form.sectionId = presetSectionId;
    if (!stageId) {
      this.formSections = [];
      return;
    }
    this.academic.lookupSectionsByStage(stageId).subscribe({
      next: (res) => (this.formSections = res.data || [])
    });
  }

  openCreate(): void {
    this.editingId = null;
    this.form = {
      name: '',
      cost: 0,
      stageId: '',
      sectionId: '',
      subjectId: '',
      teacherId: '',
      payMode: 'monthly'
    };
    this.formSections = [];
    this.modalOpen = true;
  }

  openEdit(row: Group): void {
    this.editingId = row._id || null;
    const stageId = typeof row.stageId === 'object' ? row.stageId?._id || '' : row.stageId || '';
    const sectionId = typeof row.sectionId === 'object' ? row.sectionId?._id || '' : row.sectionId || '';
    this.form = {
      name: row.name,
      cost: row.cost,
      stageId,
      sectionId,
      subjectId: typeof row.subjectId === 'object' ? row.subjectId?._id || '' : row.subjectId || '',
      teacherId: typeof row.teacherId === 'object' ? row.teacherId?._id || '' : row.teacherId || '',
      payMode: row.payMode
    };
    this.onFormStageChange(stageId, sectionId);
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim() || !this.form.stageId || !this.form.sectionId || !this.form.subjectId || !this.form.teacherId) {
      this.alert.error('يرجى استكمال جميع الحقول المطلوبة');
      return;
    }

    this.saving = true;
    const payload = {
      ...this.form,
      name: this.form.name.trim(),
      cost: Number(this.form.cost)
    };
    const req$ = this.editingId
      ? this.teachersService.updateGroup(this.editingId, payload)
      : this.teachersService.createGroup(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم حفظ المجموعة بنجاح');
        this.loadGroups();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ المجموعة');
      }
    });
  }

  async remove(row: Group): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`المجموعة "${row.name}"`))) return;
    this.teachersService.deleteGroup(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم حذف المجموعة');
        this.loadGroups();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المجموعة')
    });
  }
}
