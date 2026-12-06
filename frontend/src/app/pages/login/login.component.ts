import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AlertService } from '../../core/services/alert.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-wrapper d-flex align-items-center justify-content-center min-vh-100 p-3">
      <div class="cl-card p-4 p-md-5 w-100" style="max-width: 440px">
        <div class="text-center mb-4">
          <div class="brand-badge mx-auto mb-3">
            <i class="bi bi-mortarboard-fill fs-2"></i>
          </div>
          <h1 class="h4 fw-bold mb-1">CenterLogeen</h1>
          <p class="text-muted small mb-0">نظام إدارة السنتر التعليمي — تسجيل الدخول</p>
        </div>

        <form (ngSubmit)="submit()" #loginForm="ngForm" novalidate>
          <div class="mb-3">
            <label class="form-label">اسم المستخدم</label>
            <div class="input-group">
              <span class="input-group-text bg-light"><i class="bi bi-person"></i></span>
              <input
                type="text"
                class="form-control"
                name="username"
                [(ngModel)]="username"
                required
                placeholder="مثال: admin"
                autocomplete="username"
              />
            </div>
          </div>

          <div class="mb-4">
            <label class="form-label">كلمة المرور</label>
            <div class="input-group">
              <span class="input-group-text bg-light"><i class="bi bi-lock"></i></span>
              <input
                [type]="showPassword ? 'text' : 'password'"
                class="form-control"
                name="password"
                [(ngModel)]="password"
                required
                placeholder="••••••"
                autocomplete="current-password"
              />
              <button
                type="button"
                class="btn btn-outline-secondary"
                (click)="showPassword = !showPassword"
                tabindex="-1"
              >
                <i class="bi" [ngClass]="showPassword ? 'bi-eye-slash' : 'bi-eye'"></i>
              </button>
            </div>
          </div>

          <button
            type="submit"
            class="btn btn-primary w-100 py-2 fw-bold"
            [disabled]="loading || loginForm.invalid"
          >
            @if (loading) {
              <span class="spinner-border spinner-border-sm ms-2"></span>
              جاري التحقق...
            } @else {
              <i class="bi bi-box-arrow-in-left ms-1"></i>
              دخول للنظام
            }
          </button>
        </form>

        <div class="mt-4 pt-3 border-top text-center small text-muted">
          الحساب الافتراضي بعد التهيئة: <code>admin</code> / <code>123456</code>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .login-wrapper {
        background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
      }
      .brand-badge {
        width: 64px;
        height: 64px;
        border-radius: 18px;
        background: #eff6ff;
        color: #2563eb;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    `
  ]
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  username = '';
  password = '';
  showPassword = false;
  loading = false;

  submit(): void {
    if (!this.username.trim() || !this.password) return;
    this.loading = true;

    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.loading = false;
        this.alert.toastSuccess('أهلاً بك في نظام CenterLogeen');
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading = false;
        this.alert.error(err?.error?.message || 'فشل تسجيل الدخول، تأكد من البيانات');
      }
    });
  }
}
