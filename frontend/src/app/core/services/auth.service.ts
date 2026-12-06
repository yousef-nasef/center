import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApiResponse, AuthUser, LoginResponseData } from '../models/api.models';

const TOKEN_KEY = 'centerlogeen_token';
const USER_KEY = 'centerlogeen_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly _user = signal<AuthUser | null>(this.readStoredUser());

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token()));
  readonly branchName = computed(() => this._user()?.branch?.name || 'الفرع الرئيسي');

  login(username: string, password: string): Observable<ApiResponse<LoginResponseData>> {
    return this.http
      .post<ApiResponse<LoginResponseData>>('/api/auth/login', { username, password })
      .pipe(
        tap((res) => {
          if (res.success && res.data?.token) {
            this.setSession(res.data.token, res.data.user);
          }
        })
      );
  }

  fetchMe(): Observable<ApiResponse<AuthUser>> {
    return this.http.get<ApiResponse<AuthUser>>('/api/auth/me').pipe(
      tap((res) => {
        if (res.success && res.data) {
          this._user.set(res.data);
          localStorage.setItem(USER_KEY, JSON.stringify(res.data));
        }
      })
    );
  }

  hasPermission(required?: string | string[]): boolean {
    if (!required || (Array.isArray(required) && required.length === 0)) {
      return true;
    }
    const current = this._user();
    if (!current) return false;
    if (current.role?.name === 'SuperAdmin') return true;

    const perms = current.permissions || [];
    if (perms.includes('*')) return true;

    const list = Array.isArray(required) ? required : [required];
    return list.some((p) => perms.includes(p));
  }

  logout(redirectToLogin = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._token.set(null);
    this._user.set(null);
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  private setSession(token: string, user: AuthUser): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this._token.set(token);
    this._user.set(user);
  }

  private readStoredUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
