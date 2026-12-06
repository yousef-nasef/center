import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminService } from '../../../core/services/admin.service';
import { AlertService } from '../../../core/services/alert.service';

@Component({
  selector: 'app-backup-restore',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>النسخ الاحتياطي واستعادة البيانات</h2>
        <p>تصدير نسخة احتياطية كاملة لبيانات الفرع بصيغة JSON أو استعادة نسخة سابقة بأمان</p>
      </div>
    </div>

    <div class="row g-4">
      <!-- Export Backup -->
      <div class="col-lg-6">
        <div class="cl-card p-4 h-100">
          <div class="d-flex align-items-center gap-3 mb-3">
            <div class="rounded-3 bg-primary-subtle text-primary p-3 fs-3">
              <i class="bi bi-cloud-download"></i>
            </div>
            <div>
              <h5 class="fw-bold mb-1">تصدير نسخة احتياطية (JSON)</h5>
              <div class="small text-muted">
                يشمل جميع جداول الفرع: الطلاب، المجموعات، الحضور، المالية، الأصول، الموظفين، والامتحانات.
              </div>
            </div>
          </div>

          <button type="button" class="btn btn-primary" [disabled]="exporting" (click)="exportSnapshot()">
            <i class="bi bi-download ms-1"></i>
            {{ exporting ? 'جاري التصدير...' : 'تنزيل النسخة الاحتياطية الآن' }}
          </button>

          @if (lastExportSummary) {
            <div class="alert alert-success mt-3 mb-0 small">
              تم التصدير بنجاح — إجمالي السجلات: <strong>{{ lastExportSummary.totalRecords }}</strong>
              ({{ lastExportSummary.exportedAt | date:'short' }})
            </div>
          }
        </div>
      </div>

      <!-- Restore Backup -->
      <div class="col-lg-6">
        <div class="cl-card p-4 h-100">
          <div class="d-flex align-items-center gap-3 mb-3">
            <div class="rounded-3 bg-warning-subtle text-warning p-3 fs-3">
              <i class="bi bi-cloud-upload"></i>
            </div>
            <div>
              <h5 class="fw-bold mb-1">استعادة نسخة احتياطية</h5>
              <div class="small text-muted">
                اختر ملف JSON مصدّر مسبقاً من CenterLogeen لاستعادة وتحديث السجلات داخل الفرع الحالي.
              </div>
            </div>
          </div>

          <div class="mb-3">
            <input
              type="file"
              accept=".json,application/json"
              class="form-control"
              (change)="onFileSelected($event)"
            />
          </div>

          @if (parsedSnapshot) {
            <div class="alert alert-light border small mb-3">
              <div><strong>الملف جاهز للاستعادة:</strong> {{ selectedFileName }}</div>
              <div>تاريخ التصدير: {{ parsedSnapshot.exportedAt | date:'short' }}</div>
              <div>عدد الجداول: {{ collectionCount }} | إجمالي السجلات: {{ parsedSnapshot.totalRecords || 0 }}</div>
            </div>
          }

          <button
            type="button"
            class="btn btn-warning"
            [disabled]="!parsedSnapshot || restoring"
            (click)="restoreSnapshot()"
          >
            <i class="bi bi-arrow-counterclockwise ms-1"></i>
            {{ restoring ? 'جاري الاستعادة...' : 'استعادة البيانات الآن' }}
          </button>

          @if (restoreResult) {
            <div class="alert alert-success mt-3 mb-0 small">
              تمت الاستعادة بنجاح — إجمالي السجلات المستعادة: <strong>{{ restoreResult.totalRestored }}</strong>
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class BackupRestoreComponent {
  private readonly adminService = inject(AdminService);
  private readonly alert = inject(AlertService);

  exporting = false;
  restoring = false;
  lastExportSummary: { totalRecords: number; exportedAt: string } | null = null;

  selectedFileName = '';
  parsedSnapshot: any = null;
  collectionCount = 0;
  restoreResult: { totalRestored: number } | null = null;

  exportSnapshot(): void {
    this.exporting = true;
    this.adminService.exportBackup().subscribe({
      next: (res) => {
        this.exporting = false;
        const snapshot = res.data;
        this.lastExportSummary = {
          totalRecords: snapshot.totalRecords || 0,
          exportedAt: snapshot.exportedAt
        };
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `centerlogeen-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.alert.toastSuccess(res.message || 'تم تنزيل النسخة الاحتياطية');
      },
      error: (err) => {
        this.exporting = false;
        this.alert.error(err?.error?.message || 'تعذر تصدير النسخة الاحتياطية');
      }
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.selectedFileName = file.name;
    this.restoreResult = null;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result || '{}'));
        if (!json.collections || typeof json.collections !== 'object') {
          this.parsedSnapshot = null;
          this.alert.error('ملف النسخة الاحتياطية غير صالح');
          return;
        }
        this.parsedSnapshot = json;
        this.collectionCount = Object.keys(json.collections).length;
      } catch {
        this.parsedSnapshot = null;
        this.alert.error('تعذر قراءة ملف JSON');
      }
    };
    reader.readAsText(file);
  }

  restoreSnapshot(): void {
    if (!this.parsedSnapshot) return;
    this.restoring = true;
    this.adminService.restoreBackup(this.parsedSnapshot).subscribe({
      next: (res) => {
        this.restoring = false;
        this.restoreResult = res.data;
        this.alert.success(res.message || 'تمت استعادة البيانات بنجاح');
      },
      error: (err) => {
        this.restoring = false;
        this.alert.error(err?.error?.message || 'تعذر استعادة النسخة الاحتياطية');
      }
    });
  }
}
