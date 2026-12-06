import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse, AuthUser, RoleInfo } from '../models/api.models';

export interface PermissionItem {
  key: string;
  label: string;
  module: string;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);

  // Users
  getUsers(search = ''): Observable<ApiResponse<AuthUser[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (search) params = params.set('search', search);
    return this.http.get<ApiResponse<AuthUser[]>>('/api/users', { params });
  }

  createUser(payload: {
    name: string;
    username: string;
    password: string;
    roleId: string;
    active: boolean;
  }): Observable<ApiResponse<AuthUser>> {
    return this.http.post<ApiResponse<AuthUser>>('/api/users', payload);
  }

  updateUser(id: string, payload: Record<string, any>): Observable<ApiResponse<AuthUser>> {
    return this.http.put<ApiResponse<AuthUser>>(`/api/users/${id}`, payload);
  }

  deleteUser(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/users/${id}`);
  }

  // Roles & Permissions
  getPermissions(): Observable<ApiResponse<PermissionItem[]>> {
    return this.http.get<ApiResponse<PermissionItem[]>>('/api/roles/permissions');
  }

  getRoles(): Observable<ApiResponse<RoleInfo[]>> {
    const params = new HttpParams().set('limit', 'all');
    return this.http.get<ApiResponse<RoleInfo[]>>('/api/roles', { params });
  }

  createRole(payload: { name: string; description?: string; permissions: string[] }): Observable<ApiResponse<RoleInfo>> {
    return this.http.post<ApiResponse<RoleInfo>>('/api/roles', payload);
  }

  updateRole(id: string, payload: { name?: string; description?: string; permissions: string[] }): Observable<ApiResponse<RoleInfo>> {
    return this.http.put<ApiResponse<RoleInfo>>(`/api/roles/${id}`, payload);
  }

  deleteRole(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/roles/${id}`);
  }

  // Backup & Restore
  exportBackup(): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>('/api/admin/backup/export');
  }

  restoreBackup(snapshot: any): Observable<ApiResponse<{ restoredCollections: Record<string, number>; totalRestored: number }>> {
    return this.http.post<ApiResponse<any>>('/api/admin/backup/restore', snapshot);
  }
}
