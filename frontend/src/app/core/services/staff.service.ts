import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';

export interface StaffEmployeeRecord {
  _id?: string;
  name: string;
  phone: string;
  ssn?: string;
  address?: string;
  jobId: { _id: string; name: string } | string;
  isTeacher: boolean;
  payType: 'percentage' | 'fixed';
  salary: number;
  teacherPercent: number;
  centerPercent: number;
  isActive: boolean;
  createdAt?: string;
}

export interface StaffAttendanceRecord {
  _id?: string;
  employeeId: { _id: string; name: string; phone?: string; jobId?: { _id: string; name: string } } | string;
  date: string;
  checkInTime: string;
  checkOutTime: string;
  notes?: string;
  createdAt?: string;
}

export interface SalarySheetRow {
  employee: StaffEmployeeRecord;
  month: number;
  year: number;
  baseSalary: number;
  deductions: number;
  bonus: number;
  netPaid: number;
  status: 'paid' | 'unpaid';
  payment: {
    _id: string;
    payDate: string;
    baseSalary: number;
    deductions: number;
    bonus: number;
    netPaid: number;
    cashId?: { _id: string; name: string } | string;
    notes?: string;
  } | null;
}

@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly http = inject(HttpClient);

  // Employees
  getEmployees(filters?: {
    search?: string;
    isTeacher?: string;
    isActive?: string;
    jobId?: string;
  }): Observable<ApiResponse<StaffEmployeeRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.isTeacher && filters.isTeacher !== 'all') params = params.set('isTeacher', filters.isTeacher);
    if (filters?.isActive && filters.isActive !== 'all') params = params.set('isActive', filters.isActive);
    if (filters?.jobId) params = params.set('jobId', filters.jobId);
    return this.http.get<ApiResponse<StaffEmployeeRecord[]>>('/api/staff/employees', { params });
  }

  createEmployee(payload: Record<string, any>): Observable<ApiResponse<StaffEmployeeRecord>> {
    return this.http.post<ApiResponse<StaffEmployeeRecord>>('/api/staff/employees', payload);
  }

  updateEmployee(id: string, payload: Record<string, any>): Observable<ApiResponse<StaffEmployeeRecord>> {
    return this.http.put<ApiResponse<StaffEmployeeRecord>>(`/api/staff/employees/${id}`, payload);
  }

  deleteEmployee(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/staff/employees/${id}`);
  }

  // Attendance
  getAttendance(filters?: {
    employeeId?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }): Observable<ApiResponse<StaffAttendanceRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.employeeId) params = params.set('employeeId', filters.employeeId);
    if (filters?.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) params = params.set('dateTo', filters.dateTo);
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiResponse<StaffAttendanceRecord[]>>('/api/staff/attendance', { params });
  }

  createAttendance(payload: Record<string, any>): Observable<ApiResponse<StaffAttendanceRecord>> {
    return this.http.post<ApiResponse<StaffAttendanceRecord>>('/api/staff/attendance', payload);
  }

  updateAttendance(id: string, payload: Record<string, any>): Observable<ApiResponse<StaffAttendanceRecord>> {
    return this.http.put<ApiResponse<StaffAttendanceRecord>>(`/api/staff/attendance/${id}`, payload);
  }

  deleteAttendance(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/staff/attendance/${id}`);
  }

  // Salaries
  getSalaries(month: number, year: number, search = ''): Observable<ApiResponse<SalarySheetRow[]>> {
    let params = new HttpParams().set('month', String(month)).set('year', String(year));
    if (search) params = params.set('search', search);
    return this.http.get<ApiResponse<SalarySheetRow[]>>('/api/staff/salaries', { params });
  }

  paySalary(payload: {
    employeeId: string;
    month: number;
    year: number;
    payDate?: string;
    baseSalary: number;
    deductions: number;
    bonus: number;
    cashId: string;
    notes?: string;
  }): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/staff/salaries/pay', payload);
  }
}
