import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WhatsappService, WaSessionInfo, WaMessageLog } from '../../../core/services/whatsapp.service';
import { AlertService } from '../../../core/services/alert.service';
import { DataTableComponent } from '../../../shared/components/data-table/data-table.component';
import { DataTableColumn } from '../../../core/models/api.models';

@Component({
  selector: 'app-whatsapp-connection',
  standalone: true,
  imports: [CommonModule, FormsModule, DataTableComponent],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>ربط الواتساب وسجل الرسائل</h2>
        <p>إدارة اتصال الواتساب بالفرع، إرسال رسالة تجريبية، ومتابعة سجل الرسائل المرسلة</p>
      </div>
    </div>

    <div class="row g-3 mb-4">
      <!-- Connection & QR Pairing Card -->
      <div class="col-lg-6">
        <div class="cl-card p-4 h-100">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="fw-bold mb-0">
              <i class="bi bi-whatsapp text-success ms-2"></i>
              حالة الاتصال
            </h5>
            @if (session?.status === 'connected') {
              <span class="badge bg-success px-3 py-2">متصل</span>
            } @else if (session?.status === 'qr') {
              <span class="badge bg-warning text-dark px-3 py-2">بانتظار المسح (QR)</span>
            } @else {
              <span class="badge bg-secondary px-3 py-2">غير متصل</span>
            }
          </div>

          @if (session?.status === 'connected') {
            <div class="alert alert-success d-flex align-items-center justify-content-between">
              <div>
                <div class="fw-bold">الجلسة متصلة وجاهزة للإرسال</div>
                <div class="small">
                  الرقم المرتبط: <strong>{{ session?.phoneNumber || '—' }}</strong>
                  @if (session?.lastConnectedAt) {
                    | آخر اتصال: {{ session?.lastConnectedAt | date:'short' }}
                  }
                </div>
                <div class="small text-muted mt-1">
                  الوضع: {{ session?.mode === 'baileys' ? 'Baileys Live' : 'وضع المحاكاة الآمن (Simulation)' }}
                </div>
              </div>
              <button type="button" class="btn btn-outline-danger btn-sm" [disabled]="busy" (click)="disconnect()">
                <i class="bi bi-plug ms-1"></i>
                قطع الاتصال
              </button>
            </div>
          } @else if (session?.status === 'qr') {
            <div class="text-center py-2">
              @if (session?.qrDataUrl) {
                <img
                  [src]="session?.qrDataUrl"
                  alt="WhatsApp QR"
                  class="border rounded-3 p-2 bg-white shadow-sm mb-3"
                  style="width: 210px; height: 210px"
                />
              }
              <div class="small text-muted mb-3">
                امسح رمز QR من تطبيق واتساب على الهاتف، أو اضغط تأكيد الربط لإتمام الاتصال.
              </div>
              <div class="d-flex justify-content-center gap-2">
                <button type="button" class="btn btn-success btn-sm" [disabled]="busy" (click)="confirmQrConnection()">
                  <i class="bi bi-check2-circle ms-1"></i>
                  تأكيد الربط الآن
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" [disabled]="busy" (click)="disconnect()">
                  إلغاء
                </button>
              </div>
            </div>
          } @else {
            <div class="mb-3">
              <label class="form-label small text-muted">رقم هاتف الواتساب للفرع (اختياري)</label>
              <input
                type="text"
                class="form-control"
                [(ngModel)]="phoneInput"
                placeholder="01xxxxxxxxx"
                maxlength="11"
              />
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-success" [disabled]="busy" (click)="startQrPairing()">
                <i class="bi bi-qr-code ms-1"></i>
                توليد رمز QR للربط
              </button>
              <button type="button" class="btn btn-outline-success" [disabled]="busy" (click)="confirmQrConnection()">
                ربط سريع
              </button>
            </div>
          }
        </div>
      </div>

      <!-- Test Send Card -->
      <div class="col-lg-6">
        <div class="cl-card p-4 h-100">
          <h5 class="fw-bold mb-3">
            <i class="bi bi-send-check text-primary ms-2"></i>
            إرسال رسالة تجريبية
          </h5>
          <div class="mb-3">
            <label class="form-label small">رقم المستلم <span class="text-danger">*</span></label>
            <input type="text" class="form-control" [(ngModel)]="testForm.phone" placeholder="01xxxxxxxxx" />
          </div>
          <div class="mb-3">
            <label class="form-label small">نص الرسالة <span class="text-danger">*</span></label>
            <textarea
              class="form-control"
              rows="3"
              [(ngModel)]="testForm.message"
              placeholder="رسالة تجريبية من نظام CenterLogeen..."
            ></textarea>
          </div>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="sendingTest || session?.status !== 'connected'"
            (click)="sendTestMessage()"
          >
            <i class="bi bi-send ms-1"></i>
            {{ sendingTest ? 'جاري الإرسال...' : 'إرسال تجريبي' }}
          </button>
          @if (session?.status !== 'connected') {
            <span class="small text-muted me-2">يجب ربط الجلسة أولاً</span>
          }
        </div>
      </div>
    </div>

    <!-- Message Logs -->
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
      <h5 class="fw-bold mb-0">سجل الرسائل ({{ logs.length }})</h5>
      <div class="d-flex gap-2">
        <select class="form-select form-select-sm" style="width: 140px" [(ngModel)]="statusFilter" (ngModelChange)="loadLogs()">
          <option value="all">كل الحالات</option>
          <option value="sent">تم الإرسال</option>
          <option value="failed">فشل</option>
          <option value="queued">قيد الانتظار</option>
        </select>
        <select class="form-select form-select-sm" style="width: 150px" [(ngModel)]="typeFilter" (ngModelChange)="loadLogs()">
          <option value="all">كل القوالب</option>
          <option value="attendance">حضور</option>
          <option value="absence">غياب</option>
          <option value="exam">درجات امتحان</option>
          <option value="fees">مصروفات</option>
          <option value="custom">مخصص</option>
        </select>
      </div>
    </div>

    <app-data-table
      [columns]="columns"
      [data]="tableRows"
      [loading]="loadingLogs"
      [serverSide]="false"
      searchPlaceholder="ابحث برقم الهاتف أو اسم الطالب أو نص الرسالة..."
      emptyMessage="لا توجد رسائل مسجلة بعد"
    ></app-data-table>
  `
})
export class WhatsappConnectionComponent implements OnInit {
  private readonly waService = inject(WhatsappService);
  private readonly alert = inject(AlertService);

  readonly columns: DataTableColumn[] = [
    { key: 'createdAt', label: 'التاريخ', type: 'date', sortable: true },
    { key: 'studentName', label: 'الطالب' },
    { key: 'groupName', label: 'المجموعة' },
    { key: 'recipientPhone', label: 'رقم المستلم' },
    { key: 'templateLabel', label: 'القالب', type: 'badge' },
    { key: 'body', label: 'نص الرسالة' },
    { key: 'statusLabel', label: 'الحالة', type: 'badge' }
  ];

  session: WaSessionInfo | null = null;
  phoneInput = '';
  busy = false;

  testForm = {
    phone: '',
    message: 'مرحباً! هذه رسالة تجريبية من نظام إدارة السنتر CenterLogeen.'
  };
  sendingTest = false;

  logs: WaMessageLog[] = [];
  tableRows: any[] = [];
  loadingLogs = false;
  statusFilter = 'all';
  typeFilter = 'all';

  ngOnInit(): void {
    this.loadSession();
    this.loadLogs();
  }

  loadSession(): void {
    this.waService.getSession().subscribe({
      next: (r) => {
        this.session = r.data;
        if (r.data?.phoneNumber) this.phoneInput = r.data.phoneNumber;
      }
    });
  }

  startQrPairing(): void {
    this.busy = true;
    this.waService.connectSession({ phoneNumber: this.phoneInput, confirmQr: false }).subscribe({
      next: (r) => {
        this.busy = false;
        this.session = r.data;
        this.alert.toastSuccess(r.message);
      },
      error: (err) => {
        this.busy = false;
        this.alert.error(err?.error?.message || 'تعذر بدء الاتصال');
      }
    });
  }

  confirmQrConnection(): void {
    this.busy = true;
    this.waService.connectSession({ phoneNumber: this.phoneInput, confirmQr: true }).subscribe({
      next: (r) => {
        this.busy = false;
        this.session = r.data;
        this.alert.toastSuccess(r.message);
      },
      error: (err) => {
        this.busy = false;
        this.alert.error(err?.error?.message || 'تعذر تأكيد الربط');
      }
    });
  }

  disconnect(): void {
    this.busy = true;
    this.waService.disconnectSession().subscribe({
      next: (r) => {
        this.busy = false;
        this.session = r.data;
        this.alert.toastSuccess(r.message);
      },
      error: (err) => {
        this.busy = false;
        this.alert.error(err?.error?.message || 'تعذر قطع الاتصال');
      }
    });
  }

  sendTestMessage(): void {
    if (!this.testForm.phone.trim() || !this.testForm.message.trim()) {
      this.alert.error('يرجى إدخال الرقم ونص الرسالة');
      return;
    }
    this.sendingTest = true;
    this.waService.sendTest(this.testForm.phone, this.testForm.message).subscribe({
      next: (r) => {
        this.sendingTest = false;
        this.alert.toastSuccess(r.message);
        this.loadLogs();
      },
      error: (err) => {
        this.sendingTest = false;
        this.alert.error(err?.error?.message || 'تعذر إرسال الرسالة التجريبية');
      }
    });
  }

  loadLogs(): void {
    this.loadingLogs = true;
    this.waService.getLogs({ status: this.statusFilter, templateType: this.typeFilter }).subscribe({
      next: (res) => {
        this.logs = res.data || [];
        const typeLabels: Record<string, string> = {
          attendance: 'حضور',
          absence: 'غياب',
          exam: 'امتحان',
          fees: 'مصروفات',
          custom: 'مخصص'
        };
        const statusLabels: Record<string, string> = {
          sent: 'تم الإرسال',
          failed: 'فشل',
          queued: 'قيد الانتظار'
        };
        this.tableRows = this.logs.map((l) => ({
          ...l,
          studentName: l.studentId?.name || '—',
          groupName: l.groupId?.name || '—',
          templateLabel: typeLabels[l.templateType] || l.templateType,
          statusLabel: statusLabels[l.status] || l.status
        }));
        this.loadingLogs = false;
      },
      error: () => (this.loadingLogs = false)
    });
  }
}
