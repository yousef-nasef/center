import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-finance',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-stack">
      <div class="page-header">
        <div>
          <h2>التشغيل والتقفيل اليومي</h2>
          <p>الخطوة 5: تسجيل الإيرادات والمصروفات والتحويلات بين الخزائن (معاملات MongoDB ذرية).</p>
        </div>
      </div>

      @if (feedback()) {
        <div class="alert" [class.alert-success]="!isError()" [class.alert-error]="isError()">
          {{ feedback() }}
        </div>
      }

      <div class="card">
        <h3 style="margin-top: 0">حركة مالية جديدة</h3>
        <form class="form-grid" (ngSubmit)="submitTx()">
          <div class="field">
            <label>نوع الحركة</label>
            <select [(ngModel)]="form.type" name="type">
              <option value="income">إيراد / تحصيل</option>
              <option value="expense">مصروف / صرف</option>
              <option value="transfer">تحويل بين خزائن</option>
            </select>
          </div>
          <div class="field">
            <label>التصنيف</label>
            <select [(ngModel)]="form.category" name="category">
              <option value="session_fee">رسوم حصة</option>
              <option value="registration">رسوم تسجيل</option>
              <option value="teacher_payout">مستحقات مدرس</option>
              <option value="rent">إيجار</option>
              <option value="utilities">مرافق</option>
              <option value="other">أخرى</option>
            </select>
          </div>
          <div class="field">
            <label>الخزينة</label>
            <select [(ngModel)]="form.safe" name="safe" required>
              <option value="">اختر الخزينة</option>
              @for (s of safes(); track s._id) {
                <option [value]="s._id">{{ s.name }} ({{ s.balance }} ج.م)</option>
              }
            </select>
          </div>
          @if (form.type === 'transfer') {
            <div class="field">
              <label>إلى خزينة</label>
              <select [(ngModel)]="form.targetSafe" name="targetSafe" required>
                <option value="">اختر الخزينة المحول إليها</option>
                @for (s of safes(); track s._id) {
                  <option [value]="s._id">{{ s.name }}</option>
                }
              </select>
            </div>
          }
          <div class="field">
            <label>المبلغ (ج.م)</label>
            <input type="number" [(ngModel)]="form.amount" name="amount" min="1" required />
          </div>
          <div class="field">
            <label>البيان</label>
            <input [(ngModel)]="form.description" name="description" placeholder="وصف الحركة" />
          </div>
          <button class="btn btn-primary" type="submit">تنفيذ الحركة</button>
        </form>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">سجل الحركات المالية</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>النوع</th><th>التصنيف</th><th>الخزينة</th><th>المبلغ</th><th>البيان</th><th>التاريخ</th></tr>
            </thead>
            <tbody>
              @for (tx of transactions(); track tx._id) {
                <tr>
                  <td>
                    <span
                      class="badge"
                      [class.badge-success]="tx.type === 'income'"
                      [class.badge-danger]="tx.type === 'expense'"
                      [class.badge-primary]="tx.type === 'transfer'"
                    >
                      {{ tx.type === 'income' ? 'إيراد' : tx.type === 'expense' ? 'مصروف' : 'تحويل' }}
                    </span>
                  </td>
                  <td>{{ tx.category }}</td>
                  <td>{{ tx.safe?.name }}</td>
                  <td><strong>{{ tx.amount | number: '1.0-2' }} ج.م</strong></td>
                  <td>{{ tx.description || '-' }}</td>
                  <td>{{ tx.transactionDate | date: 'short' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class FinanceComponent implements OnInit {
  private api = inject(ApiService);
  safes = signal<any[]>([]);
  transactions = signal<any[]>([]);
  feedback = signal('');
  isError = signal(false);

  form = {
    type: 'income',
    category: 'session_fee',
    safe: '',
    targetSafe: '',
    amount: 0,
    description: ''
  };

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.api.getSafes().subscribe((d) => this.safes.set(d));
    this.api.getTransactions().subscribe((d) => this.transactions.set(d));
  }

  submitTx() {
    if (!this.form.safe || !this.form.amount) return;
    this.api.createTransaction(this.form).subscribe({
      next: () => {
        this.isError.set(false);
        this.feedback.set('تم تنفيذ الحركة المالية وتحديث رصيد الخزينة بنجاح');
        this.form.amount = 0;
        this.form.description = '';
        this.loadAll();
      },
      error: (err) => {
        this.isError.set(true);
        this.feedback.set(err.error?.message || 'تعذر تنفيذ الحركة المالية');
      }
    });
  }
}
