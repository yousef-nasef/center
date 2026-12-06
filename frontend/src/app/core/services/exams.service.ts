import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';

export interface ExamRecord {
  _id?: string;
  name: string;
  sectionId: { _id: string; name: string; stageId?: { _id: string; name: string } } | string;
  month: number;
  maxMark: number;
  passMark: number;
  gradedCount?: number;
  passedCount?: number;
  avgMark?: number;
  createdAt?: string;
}

export interface ExamStats {
  totalExams: number;
  totalGrades: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  avgPercent: number;
}

export interface ExamGradeRow {
  studentId: string;
  studentName: string;
  barcode: string;
  phone1: string;
  gradeId: string | null;
  groupId: string | null;
  mark: number | null;
  passed: boolean | null;
  notes: string;
}

export interface StudentChartPoint {
  gradeId: string;
  examId: string;
  examName: string;
  month: number;
  sectionName: string;
  groupName: string;
  mark: number;
  maxMark: number;
  passMark: number;
  percent: number;
  passed: boolean;
  notes: string;
  date: string;
}

export interface StudentChartResponse {
  student: any;
  summary: {
    count: number;
    passedCount: number;
    failedCount: number;
    avgPercent: number;
    bestPercent: number;
  };
  points: StudentChartPoint[];
}

@Injectable({ providedIn: 'root' })
export class ExamsService {
  private readonly http = inject(HttpClient);

  getStats(): Observable<ApiResponse<ExamStats>> {
    return this.http.get<ApiResponse<ExamStats>>('/api/exams/stats');
  }

  getExams(filters?: { sectionId?: string; month?: number | string; search?: string }): Observable<ApiResponse<ExamRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.sectionId) params = params.set('sectionId', filters.sectionId);
    if (filters?.month) params = params.set('month', String(filters.month));
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiResponse<ExamRecord[]>>('/api/exams', { params });
  }

  createExam(payload: Partial<ExamRecord>): Observable<ApiResponse<ExamRecord>> {
    return this.http.post<ApiResponse<ExamRecord>>('/api/exams', payload);
  }

  createBulkExams(payload: {
    sectionId: string;
    month: number;
    exams: Array<{ name: string; maxMark: number; passMark: number }>;
  }): Observable<ApiResponse<ExamRecord[]>> {
    return this.http.post<ApiResponse<ExamRecord[]>>('/api/exams/bulk', payload);
  }

  updateExam(id: string, payload: Partial<ExamRecord>): Observable<ApiResponse<ExamRecord>> {
    return this.http.put<ApiResponse<ExamRecord>>(`/api/exams/${id}`, payload);
  }

  deleteExam(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/exams/${id}`);
  }

  getExamGrades(examId: string, groupId = ''): Observable<ApiResponse<{ exam: ExamRecord; rows: ExamGradeRow[] }>> {
    let params = new HttpParams();
    if (groupId) params = params.set('groupId', groupId);
    return this.http.get<ApiResponse<{ exam: ExamRecord; rows: ExamGradeRow[] }>>(`/api/exams/${examId}/grades`, { params });
  }

  saveBulkGrades(
    examId: string,
    payload: { groupId?: string | null; grades: Array<{ studentId: string; groupId?: string | null; mark: number | null; notes?: string }> }
  ): Observable<ApiResponse<{ savedCount: number; passedCount: number; failedCount: number }>> {
    return this.http.post<ApiResponse<any>>(`/api/exams/${examId}/grades/bulk`, payload);
  }

  getStudentChart(filters: {
    studentId: string;
    groupId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Observable<ApiResponse<StudentChartResponse>> {
    let params = new HttpParams().set('studentId', filters.studentId);
    if (filters.groupId) params = params.set('groupId', filters.groupId);
    if (filters.dateFrom) params = params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params = params.set('dateTo', filters.dateTo);
    return this.http.get<ApiResponse<StudentChartResponse>>('/api/exams/student-chart', { params });
  }
}
