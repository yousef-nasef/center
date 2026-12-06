import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import {
  DataTableColumn,
  DayOfWeek,
  Employee,
  Group,
  Hall,
  ScheduleSlot
} from '../../../core/models/api.models';

interface DayMeta {
  key: DayOfWeek;
  label: string;
}

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الجدول الأسبوعي للمجموعات</h2>
        <p>عرض التقويم الأسبوعي (السبت - الجمعة) وقائمة المواعيد مع التصفية والطباعة</p>
      </div>
      <div class="d-flex flex-wrap gap-2 no-print">
        <div class="btn-group btn-group-sm" role="group">
          <button
            type="button"
            class="btn"
            [ngClass]="viewMode === 'calendar' ? 'btn-primary' : 'btn-outline-primary'"
            (click)="viewMode = 'calendar'"
          >
            <i class="bi bi-calendar3-week ms-1"></i>
            التقويم الأسبوعي
          </button>
          <button
            type="button"
            class="btn"
            [ngClass]="viewMode === 'list' ? 'btn-primary' : 'btn-outline-primary'"
            (click)="viewMode = 'list'"
          >
            <i class="bi bi-list-ul ms-1"></i>
            قائمة المواعيد
          </button>
        </div>

        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="printSchedule()">
          <i class="bi bi-printer ms-1"></i>
          طباعة الجدول
        </button>

        <button type="button" class="btn btn-primary btn-sm" (click)="openCreate()">
          <i class="bi bi-plus-lg ms-1"></i>
          إضافة موعد
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="cl-card p-3 mb-3 no-print">
      <div class="row g-2 align-items-end">
        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">اليوم</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterDay" (ngModelChange)="loadSlots()">
            <option value="">جميع الأيام</option>
            @for (d of days; track d.key) {
              <option [value]="d.key">{{ d.label }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">القاعة</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterHallId" (ngModelChange)="loadSlots()">
            <option value="">جميع القاعات</option>
            @for (h of halls; track h._id) {
              <option [value]="h._id">{{ h.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label small mb-1">المدرس</label>
          <select class="form-select form-select-sm" [(ngModel)]="filterTeacherId" (ngModelChange)="loadSlots()">
            <option value="">جميع المدرسين</option>
            @for (t of teachers; track t._id) {
              <option [value]="t._id">{{ t.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <button type="button" class="btn btn-outline-secondary btn-sm w-100" (click)="clearFilters()">
            إعادة تعيين التصفية
          </button>
        </div>
      </div>
    </div>

    <!-- Weekly Calendar View (Saturday -> Friday) -->
    @if (viewMode === 'calendar') {
      <div class="row g-3">
        @for (d of days; track d.key) {
          <div class="col-12 col-md-6 col-xl-4">
            <div class="cl-card h-100 overflow-hidden">
              <div class="px-3 py-2 bg-primary-subtle text-primary fw-bold d-flex justify-content-between align-items-center">
                <span><i class="bi bi-calendar-day ms-1"></i> {{ d.label }}</span>
                <span class="badge bg-primary rounded-pill">{{ slotsForDay(d.key).length }}</span>
              </div>

              <div class="p-3 d-flex flex-column gap-2">
                @for (slot of slotsForDay(d.key); track slot._id) {
                  <div class="p-2 rounded-3 border bg-light-subtle">
                    <div class="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div class="fw-bold text-dark small">{{ getGroupName(slot) }}</div>
                        <div class="text-muted" style="font-size: 0.78rem">
                          <i class="bi bi-clock ms-1"></i>{{ slot.time }}
                          @if (getHallName(slot)) {
                            <span class="mx-1">|</span>
                            <i class="bi bi-door-open ms-1"></i>{{ getHallName(slot) }}
                          }
                        </div>
                        <div class="text-muted" style="font-size: 0.76rem">
                          {{ getTeacherName(slot) }} {{ getSubjectName(slot) ? '— ' + getSubjectName(slot) : '' }}
                        </div>
                      </div>
                      <div class="d-flex gap-1 no-print">
                        <button type="button" class="btn btn-sm btn-link p-0 text-primary" (click)="openEdit(slot)">
                          <i class="bi bi-pencil-square"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-link p-0 text-danger" (click)="remove(slot)">
                          <i class="bi bi-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                } @empty {
                  <div class="text-center text-muted small py-3 opacity-75">لا توجد حصص</div>
                }
              </div>
            </div>
          </div>
        }
      </div>
    }

    <!-- List View -->
    @if (viewMode === 'list') {
      <app-data-table
        [columns]="listColumns"
        [data]="listRows"
        [loading]="loading"
        [serverSide]="false"
        [actionsTemplate]="actionsTpl"
        searchPlaceholder="ابحث بالمجموعة أو اليوم أو الوقت أو القاعة..."
        emptyMessage="لا توجد مواعيد مسجلة"
        (printRequested)="printSchedule()"
      ></app-data-table>

      <ng-template #actionsTpl let-row>
        <div class="d-inline-flex gap-1">
          <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEdit(row._raw)">
            <i class="bi bi-pencil-square"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(row._raw)">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </ng-template>
    }

    <!-- Add / Edit Slot Modal -->
    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل موعد الحصة' : 'إضافة موعد للجدول'"
      icon="bi-calendar-plus text-primary"
      (close)="modalOpen = false"
    >
      <form (ngSubmit)="save()" id="slotForm" novalidate>
        <div class="mb-3">
          <label class="form-label">المجموعة <span class="text-danger">*</span></label>
          <select class="form-select" name="groupId" [(ngModel)]="form.groupId" required>
            <option value="">-- اختر المجموعة --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>

        <div class="row g-3 mb-3">
          <div class="col-12 col-sm-6">
            <label class="form-label">اليوم <span class="text-danger">*</span></label>
            <select class="form-select" name="day" [(ngModel)]="form.day" required>
              @for (d of days; track d.key) {
                <option [value]="d.key">{{ d.label }}</option>
              }
            </select>
          </div>
          <div class="col-12 col-sm-6">
            <label class="form-label">الوقت <span class="text-danger">*</span></label>
            <input type="time" class="form-control" name="time" [(ngModel)]="form.time" required />
          </div>
        </div>

        <div class="mb-2">
          <label class="form-label">القاعة (اختياري)</label>
          <select class="form-select" name="hallId" [(ngModel)]="form.hallId">
            <option value="">-- بدون قاعة محددة --</option>
            @for (h of halls; track h._id) {
              <option [value]="h._id">{{ h.name }}</option>
            }
          </select>
        </div>
      </form>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" (click)="modalOpen = false">إلغاء</button>
        <button type="submit" form="slotForm" class="btn btn-primary px-4" [disabled]="saving">
          @if (saving) {
            <span class="spinner-border spinner-border-sm ms-1"></span>
          }
          {{ editingId ? 'حفظ التعديل' : 'إضافة للجدول' }}
        </button>
      </div>
    </app-modal>
  `
})
export class ScheduleComponent implements OnInit {
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  readonly days: DayMeta[] = [
    { key: 'Saturday', label: 'السبت' },
    { key: 'Sunday', label: 'الأحد' },
    { key: 'Monday', label: 'الاثنين' },
    { key: 'Tuesday', label: 'الثلاثاء' },
    { key: 'Wednesday', label: 'الأربعاء' },
    { key: 'Thursday', label: 'الخميس' },
    { key: 'Friday', label: 'الجمعة' }
  ];

  viewMode: 'calendar' | 'list' = 'calendar';
  slots: ScheduleSlot[] = [];
  groups: Group[] = [];
  halls: Hall[] = [];
  teachers: Employee[] = [];

  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;

  filterDay = '';
  filterHallId = '';
  filterTeacherId = '';

  form = {
    groupId: '',
    day: 'Saturday' as DayOfWeek,
    time: '16:00',
    hallId: ''
  };

  readonly listColumns: DataTableColumn[] = [
    { key: 'dayLabel', label: 'اليوم', sortable: true },
    { key: 'time', label: 'الوقت', sortable: true },
    { key: 'groupName', label: 'المجموعة', sortable: true },
    { key: 'teacherName', label: 'المدرس', sortable: true },
    { key: 'subjectName', label: 'المادة', sortable: true },
    { key: 'hallName', label: 'القاعة', sortable: true }
  ];

  get listRows() {
    return this.slots.map((s) => ({
      _id: s._id,
      _raw: s,
      dayLabel: this.days.find((d) => d.key === s.day)?.label || s.day,
      time: s.time,
      groupName: this.getGroupName(s),
      teacherName: this.getTeacherName(s) || '—',
      subjectName: this.getSubjectName(s) || '—',
      hallName: this.getHallName(s) || '—'
    }));
  }

  ngOnInit(): void {
    this.teachersService.lookupGroups().subscribe({ next: (res) => (this.groups = res.data || []) });
    this.teachersService.lookupHalls().subscribe({ next: (res) => (this.halls = res.data || []) });
    this.teachersService.lookupTeachers().subscribe({ next: (res) => (this.teachers = res.data || []) });
    this.loadSlots();
  }

  loadSlots(): void {
    this.loading = true;
    this.teachersService
      .getScheduleSlots({
        limit: 'all',
        day: this.filterDay || undefined,
        hallId: this.filterHallId || undefined,
        teacherId: this.filterTeacherId || undefined
      })
      .subscribe({
        next: (res) => {
          this.slots = res.data || [];
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.alert.error(err?.error?.message || 'تعذر تحميل الجدول');
        }
      });
  }

  slotsForDay(day: DayOfWeek): ScheduleSlot[] {
    return this.slots.filter((s) => s.day === day);
  }

  getGroupName(slot: ScheduleSlot): string {
    return typeof slot.groupId === 'object' ? slot.groupId?.name || '—' : '—';
  }

  getTeacherName(slot: ScheduleSlot): string {
    if (typeof slot.groupId !== 'object' || !slot.groupId) return '';
    const t = slot.groupId.teacherId;
    return typeof t === 'object' ? t?.name || '' : '';
  }

  getSubjectName(slot: ScheduleSlot): string {
    if (typeof slot.groupId !== 'object' || !slot.groupId) return '';
    const sub = slot.groupId.subjectId;
    return typeof sub === 'object' ? sub?.name || '' : '';
  }

  getHallName(slot: ScheduleSlot): string {
    return typeof slot.hallId === 'object' && slot.hallId ? slot.hallId.name : '';
  }

  clearFilters(): void {
    this.filterDay = '';
    this.filterHallId = '';
    this.filterTeacherId = '';
    this.loadSlots();
  }

  openCreate(): void {
    this.editingId = null;
    this.form = { groupId: '', day: 'Saturday', time: '16:00', hallId: '' };
    this.modalOpen = true;
  }

  openEdit(slot: ScheduleSlot): void {
    this.editingId = slot._id || null;
    this.form = {
      groupId: typeof slot.groupId === 'object' ? slot.groupId?._id || '' : slot.groupId || '',
      day: slot.day,
      time: slot.time,
      hallId: typeof slot.hallId === 'object' && slot.hallId ? slot.hallId._id : String(slot.hallId || '')
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.groupId || !this.form.day || !this.form.time) {
      this.alert.error('يرجى اختيار المجموعة واليوم والوقت');
      return;
    }
    this.saving = true;
    const payload = {
      groupId: this.form.groupId,
      day: this.form.day,
      time: this.form.time,
      hallId: this.form.hallId || null
    };
    const req$ = this.editingId
      ? this.teachersService.updateScheduleSlot(this.editingId, payload)
      : this.teachersService.createScheduleSlot(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم حفظ الموعد بنجاح');
        this.loadSlots();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الموعد');
      }
    });
  }

  async remove(slot: ScheduleSlot): Promise<void> {
    if (!slot._id) return;
    if (!(await this.alert.confirmDelete('هذا الموعد من الجدول'))) return;
    this.teachersService.deleteScheduleSlot(slot._id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف');
        this.loadSlots();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الموعد')
    });
  }

  printSchedule(): void {
    window.print();
  }
}
