import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService, PermissionItem } from '../../../core/services/admin.service';
import { AlertService } from '../../../core/services/alert.service';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { RoleInfo } from '../../../core/models/api.models';

@Component({
  selector: 'app-roles-permissions',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الأدوار ومصفوفة الصلاحيات</h2>
        <p>إنشاء الأدوار الوظيفية وتحديد صلاحيات الوصول لكل وحدة في النظام</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm no-print" (click)="openAdd()">
        <i class="bi bi-shield-plus ms-1"></i>
        إضافة دور جديد
      </button>
    </div>

    <div class="row g-3">
      @for (role of roles; track role._id || role.id) {
        <div class="col-md-6 col-xl-4">
          <div class="cl-card p-3 h-100 d-flex flex-column justify-content-between">
            <div>
              <div class="d-flex justify-content-between align-items-start mb-2">
                <div>
                  <h5 class="fw-bold mb-1">
                    {{ role.name }}
                    @if (role.isSystem) {
                      <span class="badge bg-primary-subtle text-primary small ms-1">أساسي</span>
                    }
                  </h5>
                  <div class="small text-muted">{{ role.description || 'بدون وصف' }}</div>
                </div>
                <span class="badge bg-light text-dark border">
                  {{ role.permissions.includes('*') ? 'كل الصلاحيات' : (role.permissions.length + ' صلاحية') }}
                </span>
              </div>
            </div>

            <div class="d-flex gap-2 mt-3 pt-2 border-top">
              <button type="button" class="btn btn-sm btn-outline-primary flex-grow-1" (click)="openEdit(role)">
                <i class="bi bi-sliders ms-1"></i>
                تعديل الصلاحيات
              </button>
              @if (!role.isSystem) {
                <button type="button" class="btn btn-sm btn-outline-danger" (click)="remove(role)" title="حذف">
                  <i class="bi bi-trash"></i>
                </button>
              }
            </div>
          </div>
        </div>
      }
    </div>

    <app-modal
      [isOpen]="modalOpen"
      [title]="editingId ? 'تعديل الدور والصلاحيات' : 'إضافة دور جديد'"
      icon="bi-shield-lock text-primary"
      size="lg"
      (close)="modalOpen = false"
    >
      <div class="row g-3 mb-3">
        <div class="col-md-6">
          <label class="form-label">اسم الدور <span class="text-danger">*</span></label>
          <input type="text" class="form-control" [(ngModel)]="form.name" [disabled]="editingSystemRole" />
        </div>
        <div class="col-md-6">
          <label class="form-label">الوصف</label>
          <input type="text" class="form-control" [(ngModel)]="form.description" />
        </div>
      </div>

      <div class="d-flex justify-content-between align-items-center mb-2">
        <span class="fw-bold small">مصفوفة الصلاحيات حسب الوحدات</span>
        <div class="d-flex gap-2">
          <button type="button" class="btn btn-link btn-sm p-0" (click)="selectAll()">تحديد الكل</button>
          <button type="button" class="btn btn-link btn-sm p-0 text-danger" (click)="clearAll()">إلغاء الكل</button>
        </div>
      </div>

      <div class="row g-2" style="max-height: 420px; overflow-y: auto">
        @for (grp of groupedPermissions; track grp.module) {
          <div class="col-md-6">
            <div class="border rounded-3 p-2 h-100 bg-light">
              <div class="d-flex justify-content-between align-items-center mb-2 pb-1 border-bottom">
                <span class="fw-bold small text-primary">{{ grp.module }}</span>
                <button type="button" class="btn btn-link btn-sm p-0 small" (click)="toggleModule(grp.items)">
                  تبديل الكل
                </button>
              </div>
              @for (perm of grp.items; track perm.key) {
                <div class="form-check small mb-1">
                  <input
                    class="form-check-input"
                    type="checkbox"
                    [id]="'perm_' + perm.key"
                    [checked]="hasPerm(perm.key)"
                    (change)="togglePerm(perm.key)"
                  />
                  <label class="form-check-label" [for]="'perm_' + perm.key">
                    {{ perm.label }}
                  </label>
                </div>
              }
            </div>
          </div>
        }
      </div>

      <div modal-footer class="d-flex gap-2">
        <button type="button" class="btn btn-light" (click)="modalOpen = false">إلغاء</button>
        <button type="button" class="btn btn-primary" [disabled]="saving" (click)="save()">
          {{ saving ? 'جاري الحفظ...' : 'حفظ الدور والصلاحيات' }}
        </button>
      </div>
    </app-modal>
  `
})
export class RolesPermissionsComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly alert = inject(AlertService);

  roles: RoleInfo[] = [];
  permissions: PermissionItem[] = [];
  groupedPermissions: Array<{ module: string; items: PermissionItem[] }> = [];

  modalOpen = false;
  saving = false;
  editingId: string | null = null;
  editingSystemRole = false;

  form = { name: '', description: '' };
  selectedPerms = new Set<string>();

  ngOnInit(): void {
    this.adminService.getPermissions().subscribe({
      next: (r) => {
        this.permissions = r.data || [];
        const map = new Map<string, PermissionItem[]>();
        for (const p of this.permissions) {
          const list = map.get(p.module) || [];
          list.push(p);
          map.set(p.module, list);
        }
        this.groupedPermissions = Array.from(map.entries()).map(([module, items]) => ({ module, items }));
      }
    });
    this.loadRoles();
  }

  loadRoles(): void {
    this.adminService.getRoles().subscribe({
      next: (r) => (this.roles = r.data || []),
      error: (err) => this.alert.error(err?.error?.message || 'تعذر تحميل الأدوار')
    });
  }

  hasPerm(key: string): boolean {
    return this.selectedPerms.has(key);
  }

  togglePerm(key: string): void {
    if (this.selectedPerms.has(key)) this.selectedPerms.delete(key);
    else this.selectedPerms.add(key);
  }

  toggleModule(items: PermissionItem[]): void {
    const allSelected = items.every((p) => this.selectedPerms.has(p.key));
    for (const p of items) {
      if (allSelected) this.selectedPerms.delete(p.key);
      else this.selectedPerms.add(p.key);
    }
  }

  selectAll(): void {
    for (const p of this.permissions) this.selectedPerms.add(p.key);
  }

  clearAll(): void {
    this.selectedPerms.clear();
  }

  openAdd(): void {
    this.editingId = null;
    this.editingSystemRole = false;
    this.form = { name: '', description: '' };
    this.selectedPerms = new Set<string>(['dashboard.view']);
    this.modalOpen = true;
  }

  openEdit(role: RoleInfo): void {
    this.editingId = role._id || role.id;
    this.editingSystemRole = Boolean(role.isSystem);
    this.form = { name: role.name, description: role.description || '' };
    if (role.permissions.includes('*')) {
      this.selectedPerms = new Set(this.permissions.map((p) => p.key));
    } else {
      this.selectedPerms = new Set(role.permissions || []);
    }
    this.modalOpen = true;
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.alert.error('اسم الدور مطلوب');
      return;
    }
    this.saving = true;
    const payload = {
      name: this.form.name.trim(),
      description: this.form.description.trim(),
      permissions: Array.from(this.selectedPerms)
    };
    const req$ = this.editingId
      ? this.adminService.updateRole(this.editingId, payload)
      : this.adminService.createRole(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        this.modalOpen = false;
        this.alert.toastSuccess(res.message || 'تم حفظ الدور بنجاح');
        this.loadRoles();
      },
      error: (err) => {
        this.saving = false;
        this.alert.error(err?.error?.message || 'تعذر حفظ الدور');
      }
    });
  }

  async remove(role: RoleInfo): Promise<void> {
    const id = role._id || role.id;
    const ok = await this.alert.confirmDelete(`الدور "${role.name}"`);
    if (!ok) return;
    this.adminService.deleteRole(id).subscribe({
      next: (res) => {
        this.alert.toastSuccess(res.message || 'تم حذف الدور بنجاح');
        this.loadRoles();
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر حذف الدور')
    });
  }
}
