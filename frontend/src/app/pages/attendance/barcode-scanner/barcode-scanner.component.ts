import { Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AttendanceRollItem,
  AttendanceRollResponse,
  StudentsService
} from '../../../core/services/students.service';
import { TeachersService } from '../../../core/services/teachers.service';
import { AlertService } from '../../../core/services/alert.service';
import { Group } from '../../../core/models/api.models';

@Component({
  selector: 'app-barcode-scanner',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="cl-page-header">
      <div>
        <h2>تسجيل الحضور السريع بالباركود</h2>
        <p>اختر المجموعة والتاريخ وابدأ المسح المستمر بالباركود مع تحديث فوري للكشف</p>
      </div>
    </div>

    <!-- Group & Date Selection + Continuous Barcode Scanner -->
    <div class="cl-card p-4 mb-4">
      <div class="row g-3 align-items-end">
        <div class="col-12 col-md-4">
          <label class="form-label">المجموعة <span class="text-danger">*</span></label>
          <select class="form-select" [(ngModel)]="selectedGroupId" (ngModelChange)="loadRoll()">
            <option value="">-- اختر المجموعة --</option>
            @for (g of groups; track g._id) {
              <option [value]="g._id">{{ g.name }}</option>
            }
          </select>
        </div>

        <div class="col-12 col-md-3">
          <label class="form-label">تاريخ الحصة</label>
          <input type="date" class="form-control" [(ngModel)]="sessionDate" (ngModelChange)="loadRoll()" />
        </div>

        <div class="col-12 col-md-5">
          <label class="form-label fw-bold text-primary">
            <i class="bi bi-upc-scan ms-1"></i>
            امسح الباركود هنا (أو اكتب الكود واضغط Enter)
          </label>
          <div class="input-group">
            <input
              #barcodeInput
              type="text"
              class="form-control form-control-lg border-primary"
              [(ngModel)]="barcodeText"
              [disabled]="!selectedGroupId || scanning"
              placeholder="جاهز لمسح الباركود..."
              (keyup.enter)="scanBarcode()"
            />
            <button
              type="button"
              class="btn btn-primary px-4"
              [disabled]="!selectedGroupId || !barcodeText.trim() || scanning"
              (click)="scanBarcode()"
            >
              تسجيل
            </button>
          </div>
        </div>
      </div>

      @if (lastScanMessage) {
        <div
          class="alert mt-3 mb-0 d-flex align-items-center gap-2 fw-semibold"
          [ngClass]="
            lastScanType === 'success'
              ? 'alert-success'
              : lastScanType === 'warning'
                ? 'alert-warning'
                : 'alert-danger'
          "
        >
          <i
            class="bi fs-5"
            [ngClass]="
              lastScanType === 'success'
                ? 'bi-check-circle-fill'
                : lastScanType === 'warning'
                  ? 'bi-exclamation-triangle-fill'
                  : 'bi-x-circle-fill'
            "
          ></i>
          <span>{{ lastScanMessage }}</span>
        </div>
      }
    </div>

    @if (rollData) {
      <!-- Live Summary Cards -->
      <div class="row g-3 mb-4">
        <div class="col-4">
          <div class="cl-card p-3 text-center">
            <div class="text-muted small">إجمالي طلاب المجموعة</div>
            <div class="fs-3 fw-bold text-dark">{{ rollData.summary.totalStudents }}</div>
          </div>
        </div>
        <div class="col-4">
          <div class="cl-card p-3 text-center">
            <div class="text-muted small">الحضور</div>
            <div class="fs-3 fw-bold text-success">{{ rollData.summary.presentCount }}</div>
          </div>
        </div>
        <div class="col-4">
          <div class="cl-card p-3 text-center">
            <div class="text-muted small">الغياب</div>
            <div class="fs-3 fw-bold text-danger">{{ rollData.summary.absentCount }}</div>
          </div>
        </div>
      </div>

      <!-- Live Roll Table -->
      <div class="cl-card p-3">
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>#</th>
                <th>الباركود</th>
                <th>اسم الطالب</th>
                <th>الهاتف</th>
                <th>الحالة</th>
                <th>وقت الحضور</th>
                <th class="text-center">تسجيل يدوي</th>
              </tr>
            </thead>
            <tbody>
              @for (item of rollData.roll; track item.studentId; let i = $index) {
                <tr [class.table-success]="item.present">
                  <td>{{ i + 1 }}</td>
                  <td><code>{{ item.barcode }}</code></td>
                  <td class="fw-semibold">{{ item.name }}</td>
                  <td>{{ item.phone1 }}</td>
                  <td>
                    @if (item.present) {
                      <span class="badge bg-success rounded-pill px-3">حاضر</span>
                    } @else {
                      <span class="badge bg-secondary-subtle text-secondary rounded-pill px-3">غائب</span>
                    }
                  </td>
                  <td>{{ item.time || '—' }}</td>
                  <td class="text-center">
                    <button
                      type="button"
                      class="btn btn-sm"
                      [ngClass]="item.present ? 'btn-outline-success' : 'btn-primary'"
                      [disabled]="item.present"
                      (click)="markPresentManual(item)"
                    >
                      {{ item.present ? 'تم التسجيل' : 'تحضير' }}
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="text-center text-muted py-4">لا يوجد طلاب نشطون في هذه المجموعة</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `
})
export class BarcodeScannerComponent implements OnInit {
  private readonly studentsService = inject(StudentsService);
  private readonly teachersService = inject(TeachersService);
  private readonly alert = inject(AlertService);

  @ViewChild('barcodeInput') barcodeInput?: ElementRef<HTMLInputElement>;

  groups: Group[] = [];
  selectedGroupId = '';
  sessionDate = new Date().toISOString().slice(0, 10);
  barcodeText = '';
  scanning = false;

  rollData: AttendanceRollResponse | null = null;
  lastScanMessage = '';
  lastScanType: 'success' | 'warning' | 'error' = 'success';

  ngOnInit(): void {
    this.teachersService.lookupGroups().subscribe({
      next: (r) => (this.groups = r.data || [])
    });
  }

  loadRoll(): void {
    if (!this.selectedGroupId) {
      this.rollData = null;
      return;
    }
    this.studentsService.getAttendanceRoll(this.selectedGroupId, this.sessionDate).subscribe({
      next: (res) => {
        this.rollData = res.data;
        setTimeout(() => this.barcodeInput?.nativeElement?.focus(), 50);
      },
      error: (err) => this.alert.error(err?.error?.message || 'تعذر تحميل كشف الحضور')
    });
  }

  scanBarcode(): void {
    const code = this.barcodeText.trim();
    if (!code || !this.selectedGroupId) return;

    this.scanning = true;
    this.studentsService
      .scanAttendance({
        barcode: code,
        groupId: this.selectedGroupId,
        sessionDate: this.sessionDate
      })
      .subscribe({
        next: (res) => {
          this.scanning = false;
          this.barcodeText = '';
          this.lastScanMessage = res.message;
          this.lastScanType = res.data?.alreadyScanned ? 'warning' : 'success';
          this.playBeep(res.data?.alreadyScanned ? 620 : 920);
          this.loadRoll();
        },
        error: (err) => {
          this.scanning = false;
          this.barcodeText = '';
          this.lastScanMessage = err?.error?.message || 'خطأ في مسح الباركود';
          this.lastScanType = 'error';
          this.playBeep(260);
          setTimeout(() => this.barcodeInput?.nativeElement?.focus(), 50);
        }
      });
  }

  markPresentManual(item: AttendanceRollItem): void {
    this.studentsService
      .scanAttendance({
        studentId: item.studentId,
        groupId: this.selectedGroupId,
        sessionDate: this.sessionDate
      })
      .subscribe({
        next: (res) => {
          this.lastScanMessage = res.message;
          this.lastScanType = 'success';
          this.playBeep(920);
          this.loadRoll();
        },
        error: (err) => this.alert.error(err?.error?.message || 'تعذر تسجيل الحضور')
      });
  }

  private playBeep(freq: number): void {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.12;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } catch {
      // AudioContext unavailable
    }
  }
}
