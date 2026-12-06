import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../core/services/admin.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { AuthUser, DataTableColumn, RoleInfo } from '../../../core/models/api.models';

@Component({
  selector: 'app-users-management',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>إدارة المستخدمين</h2>
        <p>إضافة وتعديل حسابات مستخدمي النظام وتعيين الأدوار والصلاحيات وتفعيل/إيقاف الحسابات</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm no-print" (click)="openAdd()">
        <i class="bi bi-person-plus ms-1"></i>
        إضافة مستخدم
      </button>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loading"
      [serverSide]="false"
      [actionsTemplate]="actionsTpl"
      searchPlaceholder="ابحث بالاسم أو اسم المستخدم..."
      emptyMessage="لا يوجد مستخدمون"
    ></app-data-table>

    <ng-template #actionsTpl let-row>
      <div class="d-flex gap-1 justify-content-center">
        <button
          type="button"
          class="btn btn-sm"
          [ngClass]="row._raw.active ? 'btn-outline-warning' : 'btn-outline-success'"
          (click)="toggleActive(row._raw)"
          [title]="row._raw.active ? 'إيقاف الحساب' : 'تفعيل الحساب'"
        >
          <i class="bi" [ngClass]="row._raw.active ? 'bi-pause-circle' : 'bi-play-circle'"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-primary" (click)="openEdit(row._raw)" title="تعديل">
          <i class="bi bi-pencil"></i>
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(row._raw)" title="حذف">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    </ng-template>

    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل بيانات المستخدم' : 'إضافة مستخدم جديد'"
      icon="bi-person-gear text-primary"
      (close)="modalOpen = false"
    >
      <div class="row g-3">
        <div class="col-md-6">
          <label class="form-label">الاسم الكامل <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" />
        </div>
        <div class="col-md-6">
          <label class="form-label">اسم المستخدم <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.username" dir="ltr" />
        </div>
        <div class="col-md-6">
          <label class="form-label">
            كلمة المرور
            @if (!editingId) {
              <span class="text-danger">*</span>
            } @else {
              <span class="small text-muted">(اتركها فارغة للإبقاء عليها)</span>
            }
          </label>
          <input type="password" class="form-control" [(ngModel)]="form.password" dir="ltr" />
        </div>
        <div class="col-md-6">
          <label class="form-label">الدور الوظيفي <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="form.roleId">
            <option value="">-- اختر الدور --</option>
            @for (r of roles; track r._id || r.id) {
              <option [value]="r._id || r.id">{{ r.name }}</option>
            }
          </select>
        </div>
        <div class="col-12">
          <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="userActiveSwitch" [(ngModel)]="form.active" />
            <label class="form-check-label" for="userActiveSwitch">حساب نشط</label>
          </div>
        </div>
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : (editingId ? 'حفظ التعديلات' : 'إضافة المستخدم') }}
        </button>
      </div>
    </app-modal>
  `
})
export class UsersManagementComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'name', label: 'الاسم', sortable: true },
    { key: 'username', label: 'اسم المستخدم', sortable: true },
    { key: 'roleName', label: 'الدور', type: 'badge' },
    { key: 'branchName', label: 'الفرع' },
    { key: 'statusLabel', label: 'الحالة', type: 'badge' }
  ];

  users: AuthUser[] = [];
  roles: RoleInfo[] = [];
  tableRows: any[] = [];
  loading = false;
  saving = false;
  modalOpen = false;
  editingId: string | null = null;

  form = { name: '', username: '', password: '', roleId: '', active: true };

  ngOnInit(): void {
    this.adminService.getRoles().subscribe({ next: (r) => (this.roles = r.data || []) });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.adminService.getUsers().subscribe({
      next: (res) => {
        this.users = res.data || [];
        this.tableRows = this.users.map((u) => ({
          ...u,
          roleName: u.role?.name || '—',
          branchName: u.branch?.name || '—',
          statusLabel: u.active ? 'نشط' : 'موقوف',
          _raw: u
        }));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'تعذر تحميل المستخدمين');
      }
    });
  }

  openAdd(): void {
    this.editingId = null;
    const firstRole = this.roles[0];
    this.form = {
      name: '',
      username: '',
      password: '',
      roleId: firstRole?._id || firstRole?.id || '',
      active: true
    };
    this.modalOpen = true;
  }

  openEdit(u: AuthUser): void {
    this.editingId = u._id || u.id;
    this.form = {
      name: u.name,
      username: u.username,
      password: '',
      roleId: u.roleId || '',
      active: Boolean(u.active)
    };
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim() || !this.form.username.trim() || !this.form.roleId) {
      this.alert.error('يرجى استكمال الحقول المطلوبة');
      return;
    }
    if (!this.editingId && !this.form.password.trim()) {
      this.alert.error('كلمة المرور مطلوبة للمستخدم الجديد');
      return;
    }

    this.saving = true;
    const req$ = this.editingId
      ? this.adminService.updateUser(this.editingId, this.form)
      : this.adminService.createUser(this.form);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم الحفظ بنجاح');
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ بيانات المستخدم');
      }
    });
  }

  toggleActive(u: AuthUser): void {
    const id = u._id || u.id;
    this.adminService.updateUser(id, { active: !u.active }).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم تحديث حالة الحساب');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر تحديث حالة الحساب')
    });
  }

  async remove(u: AuthUser): Promise<void> {
    const id = u._id || u.id;
    const ok = await this.alert.confirmDelete(`المستخدم "${u.name}"`);
    if (!ok) return;
    this.adminService.deleteUser(id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم الحذف بنجاح');
        this.load();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف المستخدم')
    });
  }
}
