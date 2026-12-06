import { Component, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StudentsService, StudentRecord } from '../../../core/services/students.service';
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
  selector: 'app-students-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>إدارة الطلاب</h2>
        <p>سجل الطلاب، إدارة المجموعات، الاستيراد من Excel، وطباعة كروت الباركود</p>
      </div>
      <div class="d-flex flex-wrap gap-2 no-print">
        <a routerLink="/students/cards" class="btn btn-outline-secondary d-inline-flex align-items-center gap-1">
          <i class="bi bi-upc-scan"></i>
          <span>كروت الباركود</span>
        </a>
        <button
          type="button"
          class="btn btn-outline-success d-inline-flex align-items-center gap-1"
          (click)="openImportModal()"
        >
          <i class="bi bi-file-earmark-excel"></i>
          <span>استيراد Excel</span>
        </button>
        <button
          type="button"
          class="btn btn-primary d-inline-flex align-items-center gap-1"
          (click)="openCreate()"
        >
          <i class="bi bi-person-plus"></i>
          <span>تسجيل طالب جديد</span>
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">المرحلة</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterStageId" (ngModelChange)="onFilterStageChange()">
            <option value="">الكل</option>
            @for (s of stages; track s._id) {
              <option [value]="s._id">{{ s.name }}</option>
            }
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">الصف</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterSectionId" (ngModelChange)="loadStudents()">
            <option value="">الكل</option>
            @for (sec of filterSections; track sec._id) {
              <option [value]="sec._id">{{ sec.name }}</option>
            }
          </select>
        </div>
        <div class="col-6 col-md-3">
          <label class="form-label small mb-1">المجموعة</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterGroupId" (ngModelChange)="loadStudents()">
            <option value="">الكل</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>
        <div class="col-6 col-md-2">
          <label class="form-label small mb-1">نظام الدفع</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterPayType" (ngModelChange)="loadStudents()">
            <option value="">الكل</option>
            <option value="full">كامل</option>
            <option value="partial">جزئي</option>
            <option value="exempt">معفى</option>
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
      [data]="students"
      [total]="total"
      [loading]="loading"
      [serverSide]="true"
      [cellTemplates]="cellTemplates"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث بالاسم أو الباركود أو الهاتف أو المدرسة..."
      emptyMessage="لا يوجد طلاب مسجلون"
      (queryChange)="onQueryChange($event)"
    ></app-data-table>

    <ng-template #barcodeTpl let-row>
      <code class="fw-bold text-primary">{{ row.barcode }}</code>
    </ng-template>

    <ng-template #groupsTpl let-row>
      <div class="d-flex flex-wrap gap-1">
        @for (g of row.groupIds || []; track g._id || g) {
          <span class="badge bg-light text-dark border">{{ g.name || 'مجموعة' }}</span>
        }
      </div>
    </ng-template>

    <ng-template #payTypeTpl let-row>
      @if (row.payType === 'exempt') {
        <span class="badge bg-info-subtle text-info-emphasis rounded-pill">معفى</span>
      } @else if (row.payType === 'partial') {
        <span class="badge bg-warning-subtle text-warning-emphasis rounded-pill">جزئي ({{ row.paidPart }} ج.م)</span>
      } @else {
        <span class="badge bg-success-subtle text-success rounded-pill">كامل</span>
      }
    </ng-template>

    <ng-template #statusTpl let-row>
      <span
        class="badge rounded-pill"
        [ngClass]="row.accountStatus === 'active' ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'"
      >
        {{ row.accountStatus === 'active' ? 'نشط' : 'موقوف' }}
      </span>
    </ng-template>

    <ng-template #actionsTpl let-row>
      <div class="d-inline-flex gap-1">
        <a
          class="btn btn-sm btn-outline-secondary"
          title="طباعة كارت الباركود"
          [routerLink]="['/students/cards']"
          [queryParams]="{ studentId: row._id }"
        >
          <i class="bi bi-upc"></i>
        </a>
        <button
          type="button"
          class="btn btn-sm btn-outline-info"
          title="إدارة المجموعات"
          (click)="openManageGroups(row)"
        >
          <i class="bi bi-collection"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-primary" title="تعديل" (click)="openEdit(row)">
          <i class="bi bi-pencil-square"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" title="حذف" (click)="remove(row)">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <!-- Add / Edit Student Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات الطالب' : 'تسجيل طالب جديد'"
      icon="bi-person-vcard text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="studentForm" novalidate>
        <div class="row g-3">
          <div class="col-12 col-md-6">
            <label class="form-label">اسم الطالب <span class="text-danger">*</span></label>
            <input type="text" class="form-control" name="name" [(ngModel)]="form.name" required />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">الباركود (يُولد تلقائياً إذا تُرك فارغاً)</label>
            <input type="text" class="form-control" name="barcode" [(ngModel)]="form.barcode" placeholder="تلقائي" />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">رقم الهاتف 1 (01xxxxxxxxx) <span class="text-danger">*</span></label>
            <input type="text" class="form-control" name="phone1" [(ngModel)]="form.phone1" required placeholder="010xxxxxxxx" />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">هاتف ولي الأمر (اختياري)</label>
            <input type="text" class="form-control" name="phone2" [(ngModel)]="form.phone2" placeholder="010xxxxxxxx" />
          </div>

          <!-- Stage with Quick Add -->
          <div class="col-12 col-md-6">
            <label class="form-label d-flex justify-content-between">
              <span>المرحلة الدراسية <span class="text-danger">*</span></span>
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="quickStageOpen = true">
                + إضافة سريعة
              </button>
            </label>
            <select
              class="form-select"
              name="stageId"
              [(ngModel)]="form.stageId"
              (ngModelChange)="onFormStageChange($event)"
              required
            >
              <option value="">-- اختر المرحلة --</option>
              @for (s of stages; track s._id) {
                <option [value]="s._id">{{ s.name }}</option>
              }
            </select>
          </div>

          <!-- Section with Quick Add -->
          <div class="col-12 col-md-6">
            <label class="form-label d-flex justify-content-between">
              <span>الصف / القسم <span class="text-danger">*</span></span>
              <button
                type="button"
                class="btn btn-link btn-sm p-0 text-decoration-none"
                [disabled]="!form.stageId"
                (click)="quickSectionOpen = true"
              >
                + إضافة سريعة
              </button>
            </label>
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

          <!-- Groups Multi-Select with Quick Add -->
          <div class="col-12">
            <label class="form-label d-flex justify-content-between">
              <span>المجموعات المسجل بها (مجموعة واحدة على الأقل) <span class="text-danger">*</span></span>
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="openQuickGroup()">
                + إضافة مجموعة سريعة
              </button>
            </label>
            <div class="border rounded-3 p-2 bg-light" style="max-height: 150px; overflow-y: auto">
              <div class="row g-2">
                @for (g of groups; track g._id) {
                  <div class="col-12 col-sm-6">
                    <label class="form-check small mb-0 d-flex align-items-center gap-2">
                      <input
                        type="checkbox"
                        class="form-check-input mt-0"
                        [checked]="form.groupIds.includes(g._id!)"
                        (change)="toggleFormGroup(g._id!)"
                      />
                      <span>{{ g.name }} ({{ g.cost }} ج.م)</span>
                    </label>
                  </div>
                } @empty {
                  <div class="text-muted small text-center py-2">لا توجد مجموعات متاحة</div>
                }
              </div>
            </div>
          </div>

          <div class="col-12 col-md-4">
            <label class="form-label">نظام الدفع <span class="text-danger">*</span></label>
            <select class="form-select" name="payType" [(ngModel)]="form.payType">
              <option value="full">دفع كامل</option>
              <option value="partial">دفع جزئي</option>
              <option value="exempt">معفى بالكامل</option>
            </select>
          </div>

          @if (form.payType === 'partial') {
            <div class="col-12 col-md-4">
              <label class="form-label">الجزء المدفوع (ج.م) <span class="text-danger">*</span></label>
              <input type="number" class="form-control" name="paidPart" [(ngModel)]="form.paidPart" min="1" required />
            </div>
          }

          <div class="col-12 col-md-4">
            <label class="form-label">حالة الحساب</label>
            <select class="form-select" name="accountStatus" [(ngModel)]="form.accountStatus">
              <option value="active">نشط</option>
              <option value="inactive">موقوف</option>
            </select>
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">المدرسة</label>
            <input type="text" class="form-control" name="school" [(ngModel)]="form.school" />
          </div>

          <div class="col-12 col-md-6">
            <label class="form-label">العنوان</label>
            <input type="text" class="form-control" name="address" [(ngModel)]="form.address" />
          </div>

          <div class="col-12">
            <label class="form-label">ملاحظات</label>
            <textarea class="form-control" rows="2" name="notes" [(ngModel)]="form.notes"></textarea>
          </div>
        </div>
      </form>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="studentForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديلات' : 'تسجيل الطالب' }}
        </button>
      </div>
    </app-modal>

    <!-- Manage Groups Modal -->
    <app-modal
      [isOpen]="manageGroupsOpen"
      [title]="'إدارة مجموعات الطالب: ' + (managingStudent?.name || '')"
      icon="bi-collection text-info"
      (close)="manageGroupsOpen = false"
    >
      <div class="d-flex flex-column gap-2" style="max-height: 280px; overflow-y: auto">
        @for (g of groups; track g._id) {
          <label class="form-check p-2 border rounded-3 mb-0 d-flex align-items-center gap-2">
            <input
              type="checkbox"
              class="form-check-input mt-0"
              [checked]="managedGroupIds.includes(g._id!)"
              (change)="toggleManagedGroup(g._id!)"
            />
            <span class="fw-semibold">{{ g.name }}</span>
            <span class="ms-auto badge bg-light text-dark border">{{ g.cost }} ج.م</span>
          </label>
        }
      </div>
      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="manageGroupsOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" (click)="saveManagedGroups()" [disabled]="savingGroups">
          حفظ المجموعات
        </button>
      </div>
    </app-modal>

    <!-- Excel Import Modal -->
    <app-modal
      [isOpen]="importModalOpen"
      title="استيراد طلاب من ملف Excel (Sheet1)"
      icon="bi-file-earmark-excel text-success"
      size="lg"
      (close)="importModalOpen = false"
    >
      <div class="alert alert-info small py-2">
        الأعمدة المدعومة في <strong>Sheet1</strong>:
        <code>name / الاسم</code>، <code>phone1 / الهاتف</code> (إلزاميان)، واختيارياً
        <code>phone2</code>، <code>barcode</code>، <code>school</code>، <code>address</code>، <code>notes</code>.
      </div>

      <div class="row g-3 mb-3">
        <div class="col-12 col-md-4">
          <label class="form-label">المرحلة المستهدفة <span class="text-danger">*</span></label>
          <select
            class="form-select"
            [(ngModel)]="importForm.stageId"
            (ngModelChange)="onImportStageChange($event)"
          >
            <option value="">-- اختر المرحلة --</option>
            @for (s of stages; track s._id) {
              <option [value]="s._id">{{ s.name }}</option>
            }
          </select>
        </div>
        <div class="col-12 col-md-4">
          <label class="form-label">الصف المستهدف <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="importForm.sectionId" [disabled]="!importForm.stageId">
            <option value="">-- اختر الصف --</option>
            @for (sec of importSections; track sec._id) {
              <option [value]="sec._id">{{ sec.name }}</option>
            }
          </select>
        </div>
        <div class="col-12 col-md-4">
          <label class="form-label">المجموعة المستهدفة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="importForm.groupId">
            <option value="">-- اختر المجموعة --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>
        <div class="col-12">
          <label class="form-label">ملف Excel (.xlsx أو .xls) <span class="text-danger">*</span></label>
          <input type="file" class="form-control" accept=".xls,.xlsx" (change)="onImportFile($event)" />
        </div>
      </div>

      @if (importResult) {
        <div class="alert alert-success small">
          تم استيراد <strong>{{ importResult.importedCount }}</strong> طالب بنجاح، وتم تخطي
          <strong>{{ importResult.skippedCount }}</strong> صف.
        </div>
      }

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="importModalOpen = false">إغلاق</button>
        <button type="button" class="btn btn-success px-4" (click)="runImport()" [disabled]="importing">
          @if (importing) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          بدء الاستيراد
        </button>
      </div>
    </app-modal>

    <!-- Quick Add Stage Modal -->
    <app-modal [isOpen]="quickStageOpen" title="إضافة مرحلة سريعة" size="sm" (close)="quickStageOpen = false">
      <input type="text" class="form-control" [(ngModel)]="quickStageName" placeholder="اسم المرحلة..." />
      <div modal-footer>
        <button type="button" class="btn btn-primary btn-sm" (click)="saveQuickStage()">حفظ</button>
      </div>
    </app-modal>

    <!-- Quick Add Section Modal -->
    <app-modal [isOpen]="quickSectionOpen" title="إضافة صف سريع" size="sm" (close)="quickSectionOpen = false">
      <input type="text" class="form-control" [(ngModel)]="quickSectionName" placeholder="اسم الصف..." />
      <div modal-footer>
        <button type="button" class="btn btn-primary btn-sm" (click)="saveQuickSection()">حفظ</button>
      </div>
    </app-modal>

    <!-- Quick Add Group Modal -->
    <app-modal [isOpen]="quickGroupOpen" title="إضافة مجموعة سريعة" (close)="quickGroupOpen = false">
      <div class="row g-2">
        <div class="col-12">
          <label class="form-label small">اسم المجموعة</label>
          <input type="text" class="form-control form-control-sm" [(ngModel)]="quickGroup.name" />
        </div>
        <div class="col-6">
          <label class="form-label small">التكلفة</label>
          <input type="number" class="form-control form-control-sm" [(ngModel)]="quickGroup.cost" min="0" />
        </div>
        <div class="col-6">
          <label class="form-label small">نظام الدفع</label>
          <select class="form-select form-select-sm" [(ngModel)]="quickGroup.payMode">
            <option value="monthly">شهري</option>
            <option value="session">بالحصة</option>
          </select>
        </div>
        <div class="col-6">
          <label class="form-label small">المادة</label>
          <select class="form-select form-select-sm" [(ngModel)]="quickGroup.subjectId">
            <option value="">-- اختر --</option>
            @for (sub of subjects; track sub._id) {
              <option [value]="sub._id">{{ sub.name }}</option>
            }
          </select>
        </div>
        <div class="col-6">
          <label class="form-label small">المدرس</label>
          <select class="form-select form-select-sm" [(ngModel)]="quickGroup.teacherId">
            <option value="">-- اختر --</option>
            @for (t of teachers; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>
      </div>
      <div modal-footer>
        <button type="button" class="btn btn-primary btn-sm" (click)="saveQuickGroup()">إضافة المجموعة</button>
      </div>
    </app-modal>
  `
})
export class StudentsListComponent implements OnInit {
  private readonly studentsService = inject(StudentsService);
  private readonly academic = inject(AcademicService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  @ViewChild('barcodeTpl', { static: true }) barcodeTpl!: TemplateRef<any>;
  @ViewChild('groupsTpl', { static: true }) groupsTpl!: TemplateRef<any>;
  @ViewChild('payTypeTpl', { static: true }) payTypeTpl!: TemplateRef<any>;
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<any>;

  stages: Stage[] = [];
  filterSections: Section[] = [];
  formSections: Section[] = [];
  importSections: Section[] = [];
  subjects: Subject[] = [];
  teachers: Employee[] = [];
  groups: Group[] = [];

  students: StudentRecord[] = [];
  total = 0;
  loading = false;
  saving = false;

  filterStageId = '';
  filterSectionId = '';
  filterGroupId = '';
  filterPayType = '';

  modalOpen = false;
  editingId: string | null = null;
  form = {
    name: '',
    barcode: '',
    stageId: '',
    sectionId: '',
    groupIds: [] as string[],
    phone1: '',
    phone2: '',
    school: '',
    address: '',
    payType: 'full' as 'full' | 'partial' | 'exempt',
    paidPart: 0,
    accountStatus: 'active' as 'active' | 'inactive',
    notes: ''
  };

  manageGroupsOpen = false;
  managingStudent: StudentRecord | null = null;
  managedGroupIds: string[] = [];
  savingGroups = false;

  importModalOpen = false;
  importing = false;
  importFile: File | null = null;
  importForm = { stageId: '', sectionId: '', groupId: '' };
  importResult: { importedCount: number; skippedCount: number } | null = null;

  quickStageOpen = false;
  quickStageName = '';
  quickSectionOpen = false;
  quickSectionName = '';
  quickGroupOpen = false;
  quickGroup = { name: '', cost: 0, payMode: 'monthly', subjectId: '', teacherId: '' };

  query: DataTableQuery = { search: '', page: 1, limit: 25, sortBy: 'createdAt', sortDir: 'desc' };
  cellTemplates: Record<string, TemplateRef<any>> = {};

  readonly columns: DataTableColumn[] = [
    { key: 'barcode', label: 'الباركود', sortable: true },
    { key: 'name', label: 'اسم الطالب', sortable: true },
    { key: 'phone1', label: 'الهاتف', sortable: true },
    { key: 'stageId.name', label: 'المرحلة', sortable: false },
    { key: 'sectionId.name', label: 'الصف', sortable: false },
    { key: 'groupIds', label: 'المجموعات', sortable: false },
    { key: 'payType', label: 'الدفع', sortable: true },
    { key: 'accountStatus', label: 'الحالة', sortable: true }
  ];

  ngOnInit(): void {
    this.cellTemplates = {
      barcode: this.barcodeTpl,
      groupIds: this.groupsTpl,
      payType: this.payTypeTpl,
      accountStatus: this.statusTpl
    };
    this.loadLookups();
    this.loadStudents();
  }

  loadLookups(): void {
    this.academic.lookupStages().subscribe({ next: (r) => (this.stages = r.data || []) });
    this.academic.lookupSubjects().subscribe({ next: (r) => (this.subjects = r.data || []) });
    this.teachersService.lookupTeachers().subscribe({ next: (r) => (this.teachers = r.data || []) });
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
  }

  onFilterStageChange(): void {
    this.filterSectionId = '';
    if (this.filterStageId) {
      this.academic.lookupSectionsByStage(this.filterStageId).subscribe({
        next: (r) => (this.filterSections = r.data || [])
      });
    } else {
      this.filterSections = [];
    }
    this.loadStudents();
  }

  resetFilters(): void {
    this.filterStageId = '';
    this.filterSectionId = '';
    this.filterGroupId = '';
    this.filterPayType = '';
    this.filterSections = [];
    this.loadStudents();
  }

  onQueryChange(q: DataTableQuery): void {
    this.query = q;
    this.loadStudents();
  }

  loadStudents(): void {
    this.loading = true;
    this.studentsService
      .getStudents({
        ...this.query,
        stageId: this.filterStageId || undefined,
        sectionId: this.filterSectionId || undefined,
        groupId: this.filterGroupId || undefined,
        payType: this.filterPayType || undefined
      })
      .subscribe({
        next: (res) => {
          this.students = res.data || [];
          this.total = res.total || 0;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل قائمة الطلاب');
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
      next: (r) => (this.formSections = r.data || [])
    });
  }

  toggleFormGroup(groupId: string): void {
    if (this.form.groupIds.includes(groupId)) {
      this.form.groupIds = this.form.groupIds.filter((id) => id !== groupId);
    } else {
      this.form.groupIds = [...this.form.groupIds, groupId];
    }
  }

  openCreate(): void {
    this.editingId = null;
    this.form = {
      name: '',
      barcode: '',
      stageId: '',
      sectionId: '',
      groupIds: [],
      phone1: '',
      phone2: '',
      school: '',
      address: '',
      payType: 'full',
      paidPart: 0,
      accountStatus: 'active',
      notes: ''
    };
    this.formSections = [];
    this.modalOpen = true;
  }

  openEdit(row: StudentRecord): void {
    this.editingId = row._id || null;
    const stageId = typeof row.stageId === 'object' ? row.stageId?._id || '' : row.stageId || '';
    const sectionId = typeof row.sectionId === 'object' ? row.sectionId?._id || '' : row.sectionId || '';
    const groupIds = (row.groupIds || []).map((g) => (typeof g === 'object' ? g._id : g));
    this.form = {
      name: row.name,
      barcode: row.barcode || '',
      stageId,
      sectionId,
      groupIds,
      phone1: row.phone1,
      phone2: row.phone2 || '',
      school: row.school || '',
      address: row.address || '',
      payType: row.payType,
      paidPart: row.paidPart || 0,
      accountStatus: row.accountStatus,
      notes: row.notes || ''
    };
    this.onFormStageChange(stageId, sectionId);
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim() || !/^01[0-9]{9}$/.test(this.form.phone1.trim())) {
      this.alert.error('يرجى إدخال اسم الطالب ورقم هاتف مصري صحيح (11 رقم يبدأ بـ 01)');
      return;
    }
    if (!this.form.stageId || !this.form.sectionId || this.form.groupIds.length === 0) {
      this.alert.error('يرجى اختيار المرحلة والصف ومجموعة واحدة على الأقل');
      return;
    }

    this.saving = true;
    const req$ = this.editingId
      ? this.studentsService.updateStudent(this.editingId, this.form)
      : this.studentsService.createStudent(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.loadStudents();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ بيانات الطالب');
      }
    });
  }

  async remove(row: StudentRecord): Promise<void> {
    if (!row._id) return;
    if (!(await this.alert.confirmDelete(`الطالب "${row.name}"`))) return;
    this.studentsService.deleteStudent(row._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.loadStudents();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الطالب')
    });
  }

  openManageGroups(row: StudentRecord): void {
    this.managingStudent = row;
    this.managedGroupIds = (row.groupIds || []).map((g) => (typeof g === 'object' ? g._id : g));
    this.manageGroupsOpen = true;
  }

  toggleManagedGroup(id: string): void {
    if (this.managedGroupIds.includes(id)) {
      this.managedGroupIds = this.managedGroupIds.filter((g) => g !== id);
    } else {
      this.managedGroupIds = [...this.managedGroupIds, id];
    }
  }

  saveManagedGroups(): void {
    if (!this.managingStudent?._id || this.managedGroupIds.length === 0) {
      this.alert.error('يجب اختيار مجموعة واحدة على الأقل');
      return;
    }
    this.savingGroups = true;
    this.studentsService.updateStudentGroups(this.managingStudent._id, this.managedGroupIds).subscribe({
      next: (res) => {
        this.savingGroups = false;
        this.manageGroupsOpen = false;
        this.alert.toastSuccess(res.message || 'تم تحديث المجموعات');
        this.loadStudents();
      },
      error: (err) => {
        this.savingGroups = false;
        this.alert.error(err?.error?.message || 'تعذر تحديث المجموعات');
      }
    });
  }

  // Excel Import
  openImportModal(): void {
    this.importResult = null;
    this.importFile = null;
    this.importForm = { stageId: '', sectionId: '', groupId: '' };
    this.importSections = [];
    this.importModalOpen = true;
  }

  onImportStageChange(stageId: string): void {
    this.importForm.sectionId = '';
    if (!stageId) {
      this.importSections = [];
      return;
    }
    this.academic.lookupSectionsByStage(stageId).subscribe({
      next: (r) => (this.importSections = r.data || [])
    });
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.importFile = input.files?.[0] || null;
  }

  runImport(): void {
    if (!this.importFile || !this.importForm.stageId || !this.importForm.sectionId || !this.importForm.groupId) {
      this.alert.error('يرجى اختيار المرحلة والصف والمجموعة وملف Excel');
      return;
    }
    const fd = new FormData();
    fd.append('file', this.importFile);
    fd.append('stageId', this.importForm.stageId);
    fd.append('sectionId', this.importForm.sectionId);
    fd.append('groupId', this.importForm.groupId);

    this.importing = true;
    this.studentsService.importStudentsExcel(fd).subscribe({
      next: (res) => {
        this.importing = false;
        this.importResult = res.data;
        this.alert.toastSuccess(res.message || 'تم الاستيراد بنجاح');
        this.loadStudents();
      },
      error: (err) => {
        this.importing = false;
        this.alert.error(err?.error?.message || 'فشل استيراد ملف Excel');
      }
    });
  }

  // Quick-add helpers inside Student Modal
  saveQuickStage(): void {
    if (!this.quickStageName.trim()) return;
    this.academic.createStage(this.quickStageName.trim()).subscribe({
      next: (res) => {
        this.quickStageOpen = false;
        this.quickStageName = '';
        this.academic.lookupStages().subscribe({
          next: (r) => {
            this.stages = r.data || [];
            if (res.data?._id) {
              this.form.stageId = res.data._id;
              this.onFormStageChange(res.data._id);
            }
          }
        });
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة المرحلة')
    });
  }

  saveQuickSection(): void {
    if (!this.quickSectionName.trim() || !this.form.stageId) return;
    this.academic.createSection({ name: this.quickSectionName.trim(), stageId: this.form.stageId }).subscribe({
      next: (res) => {
        this.quickSectionOpen = false;
        this.quickSectionName = '';
        this.onFormStageChange(this.form.stageId, res.data?._id || '');
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة الصف')
    });
  }

  openQuickGroup(): void {
    if (!this.form.stageId || !this.form.sectionId) {
      this.alert.error('اختر المرحلة والصف أولاً قبل إضافة مجموعة سريعة');
      return;
    }
    this.quickGroup = { name: '', cost: 0, payMode: 'monthly', subjectId: '', teacherId: '' };
    this.quickGroupOpen = true;
  }

  saveQuickGroup(): void {
    if (!this.quickGroup.name.trim() || !this.quickGroup.subjectId || !this.quickGroup.teacherId) {
      this.alert.error('يرجى إدخال اسم المجموعة والمادة والمدرس');
      return;
    }
    this.teachersService
      .createGroup({
        ...this.quickGroup,
        stageId: this.form.stageId,
        sectionId: this.form.sectionId
      })
      .subscribe({
        next: (res) => {
          this.quickGroupOpen = false;
          this.teachersService.lookupGroups().subscribe({
            next: (r) => {
              this.groups = r.data || [];
              if (res.data?._id && !this.form.groupIds.includes(res.data._id)) {
                this.form.groupIds = [...this.form.groupIds, res.data._id];
              }
            }
          });
        },
        error: (err) => this.alert.error(err?.error?.message || 'تعذر إضافة المجموعة')
      });
  }
}
