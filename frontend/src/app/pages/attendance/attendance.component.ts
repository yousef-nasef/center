import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>تسجيل الحضور والغياب بالباركود</h2>
          <p>امسح باركود الطالب أو أدخله يدوياً لتسجيل حضوره في المجموعة فوراً.</p>
        </div>
      </div>

      @if (feedback()) {
        <div class="alert" [class.alert-success]="!isError()" [class.alert-error]="isError()">
          {{ feedback() }}
        </div>
      }

      <div class="card">
        <form class="form-grid" (ngSubmit)="scan()">
          <div class="field">
            <label>المجموعة</label>
            <select [(ngModel)]="form.groupId" name="groupId" required>
              <option value="">اختر المجموعة</option>
              @for (g of groups(); track g._id) {
                <option [value]="g._id">{{ g.name }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label>باركود الطالب</label>
            <input [(ngModel)]="form.barcode" name="barcode" placeholder="STD-100001" required />
          </div>
          <div class="field">
            <label>الحالة</label>
            <select [(ngModel)]="form.status" name="status">
              <option value="present">حاضر</option>
              <option value="late">متأخر</option>
              <option value="excused">بعذر</option>
            </select>
          </div>
          <div class="field">
            <label>المبلغ المحصل (ج.م)</label>
            <input type="number" [(ngModel)]="form.feePaid" name="feePaid" min="0" />
          </div>
          <button class="btn btn-primary" type="submit">تسجيل الحضور</button>
        </form>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">أحدث سجلات الحضور</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>الطالب</th><th>الباركود</th><th>المجموعة</th><th>الحالة</th><th>المدفوع</th><th>التاريخ</th></tr>
            </thead>
            <tbody>
              @for (r of records(); track r._id) {
                <tr>
                  <td>{{ r.student?.name }}</td>
                  <td><span class="badge badge-primary">{{ r.student?.barcode || r.scannedBarcode }}</span></td>
                  <td>{{ r.group?.name }}</td>
                  <td><span class="badge badge-success">{{ r.status }}</span></td>
                  <td>{{ r.feePaid }} ج.م</td>
                  <td>{{ r.date | date: 'short' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class AttendanceComponent implements OnInit {
  private api = inject(ApiService);
  groups = signal<any[]>([]);
  records = signal<any[]>([]);
  feedback = signal('');
  isError = signal(false);

  form = { groupId: '', barcode: '', status: 'present', feePaid: 0 };

  ngOnInit() {
    this.api.getGroups().subscribe((d) => this.groups.set(d));
    this.loadRecords();
  }

  loadRecords() {
    this.api.getAttendance().subscribe((d) => this.records.set(d));
  }

  scan() {
    if (!this.form.groupId || !this.form.barcode) return;
    this.api.scanAttendance(this.form).subscribe({
      next: (res) => {
        this.isError.set(false);
        this.feedback.set(`تم تسجيل حضور الطالب: ${res.student?.name}`);
        this.form.barcode = '';
        this.loadRecords();
      },
      error: (err) => {
        this.isError.set(true);
        this.feedback.set(err.error?.message || 'تعذر تسجيل الحضور');
      }
    });
  }
}
