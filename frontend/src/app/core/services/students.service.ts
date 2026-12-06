import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse, DataTableQuery } from '../models/api.models';

export interface StudentRecord {
  _id?: string;
  name: string;
  barcode?: string;
  stageId: { _id: string; name: string } | string;
  sectionId: { _id: string; name: string } | string;
  groupIds: Array<{ _id: string; name: string; cost?: number; payMode?: string } | string>;
  phone1: string;
  phone2?: string;
  school?: string;
  address?: string;
  payType: 'full' | 'partial' | 'exempt';
  paidPart?: number;
  accountStatus: 'active' | 'inactive';
  notes?: string;
  createdAt?: string;
}

export interface AttendanceRollItem {
  studentId: string;
  name: string;
  barcode: string;
  phone1: string;
  payType: string;
  present: boolean;
  time: string;
  attendanceId: string | null;
}

export interface AttendanceRollResponse {
  group: any;
  sessionDate: string;
  summary: {
    totalStudents: number;
    presentCount: number;
    absentCount: number;
  };
  roll: AttendanceRollItem[];
}

@Injectable({ providedIn: 'root' })
export class StudentsService {
  private readonly http = inject(HttpClient);

  getStudents(
    query?: Partial<DataTableQuery> & {
      stageId?: string;
      sectionId?: string;
      groupId?: string;
      payType?: string;
      accountStatus?: string;
    }
  ): Observable<ApiResponse<StudentRecord[]>> {
    let params = new HttpParams();
    if (query?.search) params = params.set('search', query.search);
    if (query?.page) params = params.set('page', String(query.page));
    if (query?.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query?.sortBy) params = params.set('sortBy', query.sortBy);
    if (query?.sortDir) params = params.set('sortDir', query.sortDir);
    if (query?.stageId) params = params.set('stageId', query.stageId);
    if (query?.sectionId) params = params.set('sectionId', query.sectionId);
    if (query?.groupId) params = params.set('groupId', query.groupId);
    if (query?.payType) params = params.set('payType', query.payType);
    if (query?.accountStatus) params = params.set('accountStatus', query.accountStatus);
    return this.http.get<ApiResponse<StudentRecord[]>>('/api/students', { params });
  }

  getStudent(id: string): Observable<ApiResponse<StudentRecord>> {
    return this.http.get<ApiResponse<StudentRecord>>(`/api/students/${id}`);
  }

  createStudent(payload: Record<string, any>): Observable<ApiResponse<StudentRecord>> {
    return this.http.post<ApiResponse<StudentRecord>>('/api/students', payload);
  }

  updateStudent(id: string, payload: Record<string, any>): Observable<ApiResponse<StudentRecord>> {
    return this.http.put<ApiResponse<StudentRecord>>(`/api/students/${id}`, payload);
  }

  deleteStudent(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/students/${id}`);
  }

  updateStudentGroups(id: string, groupIds: string[]): Observable<ApiResponse<StudentRecord>> {
    return this.http.post<ApiResponse<StudentRecord>>(`/api/students/${id}/groups`, { groupIds });
  }

  importStudentsExcel(formData: FormData): Observable<
    ApiResponse<{
      importedCount: number;
      skippedCount: number;
      errors: Array<{ row: number; name: string; reason: string }>;
    }>
  > {
    return this.http.post<ApiResponse<any>>('/api/students/import', formData);
  }

  // Attendance
  getAttendanceRoll(groupId: string, sessionDate: string): Observable<ApiResponse<AttendanceRollResponse>> {
    const params = new HttpParams().set('groupId', groupId).set('sessionDate', sessionDate);
    return this.http.get<ApiResponse<AttendanceRollResponse>>('/api/attendance/roll', { params });
  }

  scanAttendance(payload: {
    barcode?: string;
    studentId?: string;
    groupId: string;
    sessionDate: string;
  }): Observable<ApiResponse<{ student: any; attendance: any; alreadyScanned: boolean }>> {
    return this.http.post<ApiResponse<any>>('/api/attendance/scan', payload);
  }
}
