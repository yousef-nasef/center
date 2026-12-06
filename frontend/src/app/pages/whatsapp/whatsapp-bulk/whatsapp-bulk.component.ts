import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WhatsappService } from '../../../core/services/whatsapp.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { ExamsService, ExamRecord } from '../../../core/services/exams.service';
import { AlertService } from '../../../core/services/alert.service';
import { Group } from '../../../core/models/api.models';

@Component({
  selector: 'app-whatsapp-bulk',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>الإرسال الجماعي وإرسال درجات الامتحانات</h2>
        <p>إرسال رسائل واتساب مخصصة لأولياء الأمور أو الطلاب بالمجموعة أو إرسال نتائج الامتحانات تلقائياً</p>
      </div>
    </div>

    <div class="row g-3">
      <div class="col-lg-7">
        <div class="cl-card p-4">
          <div class="row g-3">
            <div class="col-md-6">
              <label class="form-label">نوع القالب <span class="text-danger">*</span></label>
              <select class="form-select" [(ngModel)]="form.templateType" (ngModelChange)="applyPresetTemplate()">
                <option value="attendance">إشعار حضور حصة</option>
                <option value="absence">إشعار غياب حصة</option>
                <option value="exam">إرسال درجات امتحان</option>
                <option value="fees">تذكير بالمصروفات</option>
                <option value="custom">رسالة مخصصة</option>
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label">الرقم المستهدف</label>
              <select class="form-select" [(ngModel)]="form.phoneField">
                <option value="phone2">هاتف ولي الأمر (phone2 - افتراضي)</option>
                <option value="phone1">هاتف الطالب (phone1)</option>
              </select>
            </div>

            <div class="col-md-6">
              <label class="form-label">
                المجموعة
                @if (form.templateType !== 'exam') {
                  <span class="text-danger">*</span>
                }
              </label>
              <select class="form-select" [(ngModel)]="form.groupId">
                <option value="">-- اختر المجموعة --</option>
                @for (g of groups; track g._id) {
                  <option [value]="g._id">{{ g.name }}</option>
                }
              </select>
            </div>

            @if (form.templateType === 'exam') {
              <div class="col-md-6">
                <label class="form-label">الامتحان <span class="text-danger">*</span></label>
                <select class="form-select" [(ngModel)]="form.examId">
                  <option value="">-- اختر الامتحان --</option>
                  @for (ex of exams; track ex._id) {
                    <option [value]="ex._id">{{ ex.name }} (شهر {{ ex.month }} | العظمى: {{ ex.maxMark }})</option>
                  }
                </select>
              </div>
            } @else {
              <div class="col-md-6">
                <label class="form-label">التاريخ</label>
                <input type="date" class="form-control" [(ngModel)]="form.date" />
              </div>
            }

            <div class="col-12">
              <label class="form-label d-flex justify-content-between align-items-center">
                <span>نص الرسالة <span class="text-danger">*</span></span>
                <span class="small text-muted">انقر على المتغير لإدراجه:</span>
              </label>
              <div class="d-flex flex-wrap gap-1 mb-2">
                @for (v of variables; track v) {
                  <button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" (click)="insertVar(v)">
                    {{ v }}
                  </button>
                }
              </div>
              <textarea class="form-control" rows="4" [(ngModel)]="form.templateBody"></textarea>
            </div>

            <div class="col-md-6">
              <label class="form-label small text-muted">الفاصل الزمني بين الرسائل (مللي ثانية)</label>
              <input type="number" class="form-control form-control-sm" [(ngModel)]="form.delayMs" min="0" max="1500" />
            </div>

            <div class="col-12">
              <button type="button" class="btn btn-success w-100" [disabled]="sending" (click)="sendBulk()">
                <i class="bi bi-whatsapp ms-1"></i>
                {{ sending ? 'جاري الإرسال التسلسلي...' : 'بدء الإرسال الجماعي' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Preview & Progress -->
      <div class="col-lg-5">
        <div class="cl-card p-4 mb-3">
          <h6 class="fw-bold mb-2">معاينة الرسالة</h6>
          <div class="p-3 rounded-3 bg-light border small lh-lg" style="white-space: pre-wrap">
            {{ previewText }}
          </div>
        </div>

        @if (sending || lastResult) {
          <div class="cl-card p-4">
            <h6 class="fw-bold mb-2">تقدم الإرسال</h6>
            <div class="progress mb-3" style="height: 22px">
              <div
                class="progress-bar progress-bar-striped"
                [class.progress-bar-animated]="sending"
                [class.bg-success]="!sending"
                [style.width.%]="progressPercent"
              >
                {{ progressPercent }}%
              </div>
            </div>
            @if (lastResult) {
              <div class="d-flex justify-content-between small">
                <span>الإجمالي: <strong>{{ lastResult.total }}</strong></span>
                <span class="text-success">تم الإرسال: <strong>{{ lastResult.sentCount }}</strong></span>
                <span class="text-danger">فشل: <strong>{{ lastResult.failedCount }}</strong></span>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `
})
export class WhatsappBulkComponent implements OnInit {
  private readonly waService = inject(WhatsappService);
  private readonly teachersService = inject(TeachersService);
  private readonly examsService = inject(ExamsService);
  private readonly alert = inject(AlertService);

  readonly variables = ['{studentName}', '{groupName}', '{date}', '{mark}', '{maxMark}', '{status}'];

  groups: Group[] = [];
  exams: ExamRecord[] = [];

  form = {
    templateType: 'attendance' as 'attendance' | 'absence' | 'exam' | 'fees' | 'custom',
    phoneField: 'phone2' as 'phone2' | 'phone1',
    groupId: '',
    examId: '',
    date: new Date().toISOString().slice(0, 10),
    templateBody: '',
    delayMs: 150
  };

  sending = false;
  progressPercent = 0;
  lastResult: { total: number; sentCount: number; failedCount: number } | null = null;
  private progressTimer: any = null;

  get previewText(): string {
    return (this.form.templateBody || '')
      .replace(/\{studentName\}/g, 'أحمد محمد')
      .replace(/\{groupName\}/g, 'الصف الثالث الثانوي - مجموعة أ')
      .replace(/\{date\}/g, this.form.date || '2026-12-06')
      .replace(/\{mark\}/g, '46')
      .replace(/\{maxMark\}/g, '50')
      .replace(/\{status\}/g, 'ناجح');
  }

  ngOnInit(): void {
    this.teachersService.lookupGroups().subscribe({ next: (r) => (this.groups = r.data || []) });
    this.examsService.getExams().subscribe({ next: (r) => (this.exams = r.data || []) });
    this.applyPresetTemplate();
  }

  applyPresetTemplate(): void {
    const presets: Record<string, string> = {
      attendance: 'ولي أمر الطالب {studentName}، نحيطكم علماً بحضور الطالب اليوم {date} في مجموعة {groupName}.',
      absence: 'ولي أمر الطالب {studentName}، نحيطكم علماً بغياب الطالب اليوم {date} عن حصة {groupName}.',
      exam: 'ولي أمر الطالب {studentName}، درجة الطالب في الامتحان هي {mark} من {maxMark} ({status}) - مجموعة {groupName}.',
      fees: 'ولي أمر الطالب {studentName}، نذكركم بموعد سداد مصروفات مجموعة {groupName}. شكراً لتعاونكم.',
      custom: 'مرحباً ولي أمر الطالب {studentName} في مجموعة {groupName}...'
    };
    this.form.templateBody = presets[this.form.templateType] || '';
  }

  insertVar(v: string): void {
    this.form.templateBody = `${this.form.templateBody || ''} ${v}`.trim();
  }

  sendBulk(): void {
    if (this.form.templateType === 'exam' && !this.form.examId) {
      this.alert.error('يرجى اختيار الامتحان');
      return;
    }
    if (this.form.templateType !== 'exam' && !this.form.groupId) {
      this.alert.error('يرجى اختيار المجموعة');
      return;
    }
    if (!this.form.templateBody.trim()) {
      this.alert.error('يرجى إدخال نص الرسالة');
      return;
    }

    this.sending = true;
    this.lastResult = null;
    this.progressPercent = 15;
    this.progressTimer = setInterval(() => {
      if (this.progressPercent < 90) this.progressPercent += 8;
    }, 300);

    this.waService.sendBulk(this.form).subscribe({
      next: (res) => {
        clearInterval(this.progressTimer);
        this.sending = false;
        this.progressPercent = 100;
        this.lastResult = res.data;
        this.alert.toastSuccess(res.message || 'تم الإرسال بنجاح');
      },
      error: (err) => {
        clearInterval(this.progressTimer);
        this.sending = false;
        this.progressPercent = 0;
        this.alert.error(err?.error?.message || 'تعذر الإرسال الجماعي');
      }
    });
  }
}
