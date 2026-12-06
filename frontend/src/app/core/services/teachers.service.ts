import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  DataTableQuery,
  Employee,
  Group,
  Hall,
  Job,
  ScheduleSlot,
  TeacherDuesResponse,
  TeacherStats
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class TeachersService {
  private readonly http = inject(HttpClient);

  // Jobs
  getJobs(query?: Partial<DataTableQuery>): Observable<ApiResponse<Job[]>> {
    return this.http.get<ApiResponse<Job[]>>('/api/jobs', { params: this.buildParams(query) });
  }
  lookupJobs(): Observable<ApiResponse<Job[]>> {
    return this.http.get<ApiResponse<Job[]>>('/api/lookups/jobs');
  }
  createJob(name: string): Observable<ApiResponse<Job>> {
    return this.http.post<ApiResponse<Job>>('/api/jobs', { name });
  }
  updateJob(id: string, name: string): Observable<ApiResponse<Job>> {
    return this.http.put<ApiResponse<Job>>(`/api/jobs/${id}`, { name });
  }
  deleteJob(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/jobs/${id}`);
  }

  // Teachers / Employees
  getTeacherStats(): Observable<ApiResponse<TeacherStats>> {
    return this.http.get<ApiResponse<TeacherStats>>('/api/teachers/stats');
  }
  lookupTeachers(): Observable<ApiResponse<Employee[]>> {
    return this.http.get<ApiResponse<Employee[]>>('/api/lookups/teachers');
  }
  getTeachers(
    query?: Partial<DataTableQuery> & { payType?: string; all?: boolean }
  ): Observable<ApiResponse<Employee[]>> {
    let params = this.buildParams(query);
    if (query?.payType) params = params.set('payType', query.payType);
    if (query?.all) params = params.set('all', 'true');
    return this.http.get<ApiResponse<Employee[]>>('/api/teachers', { params });
  }
  createTeacher(payload: Partial<Employee>): Observable<ApiResponse<Employee>> {
    return this.http.post<ApiResponse<Employee>>('/api/teachers', payload);
  }
  updateTeacher(id: string, payload: Partial<Employee>): Observable<ApiResponse<Employee>> {
    return this.http.put<ApiResponse<Employee>>(`/api/teachers/${id}`, payload);
  }
  deleteTeacher(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/teachers/${id}`);
  }

  getTeacherDues(
    teacherId: string,
    dateFrom?: string,
    dateTo?: string
  ): Observable<ApiResponse<TeacherDuesResponse>> {
    let params = new HttpParams();
    if (dateFrom) params = params.set('dateFrom', dateFrom);
    if (dateTo) params = params.set('dateTo', dateTo);
    return this.http.get<ApiResponse<TeacherDuesResponse>>(`/api/teachers/${teacherId}/dues`, {
      params
    });
  }

  // Groups
  lookupGroups(teacherId?: string): Observable<ApiResponse<Group[]>> {
    let params = new HttpParams();
    if (teacherId) params = params.set('teacherId', teacherId);
    return this.http.get<ApiResponse<Group[]>>('/api/lookups/groups', { params });
  }
  lookupHalls(): Observable<ApiResponse<Hall[]>> {
    return this.http.get<ApiResponse<Hall[]>>('/api/lookups/halls');
  }
  getGroups(
    query?: Partial<DataTableQuery> & {
      stageId?: string;
      sectionId?: string;
      subjectId?: string;
      teacherId?: string;
      payMode?: string;
    }
  ): Observable<ApiResponse<Group[]>> {
    let params = this.buildParams(query);
    if (query?.stageId) params = params.set('stageId', query.stageId);
    if (query?.sectionId) params = params.set('sectionId', query.sectionId);
    if (query?.subjectId) params = params.set('subjectId', query.subjectId);
    if (query?.teacherId) params = params.set('teacherId', query.teacherId);
    if (query?.payMode) params = params.set('payMode', query.payMode);
    return this.http.get<ApiResponse<Group[]>>('/api/groups', { params });
  }
  createGroup(payload: Record<string, any>): Observable<ApiResponse<Group>> {
    return this.http.post<ApiResponse<Group>>('/api/groups', payload);
  }
  updateGroup(id: string, payload: Record<string, any>): Observable<ApiResponse<Group>> {
    return this.http.put<ApiResponse<Group>>(`/api/groups/${id}`, payload);
  }
  deleteGroup(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/groups/${id}`);
  }

  // Schedule Slots
  getScheduleSlots(
    query?: Partial<DataTableQuery> & {
      day?: string;
      hallId?: string;
      teacherId?: string;
      groupId?: string;
    }
  ): Observable<ApiResponse<ScheduleSlot[]>> {
    let params = this.buildParams(query);
    if (query?.day) params = params.set('day', query.day);
    if (query?.hallId) params = params.set('hallId', query.hallId);
    if (query?.teacherId) params = params.set('teacherId', query.teacherId);
    if (query?.groupId) params = params.set('groupId', query.groupId);
    return this.http.get<ApiResponse<ScheduleSlot[]>>('/api/schedule-slots', { params });
  }
  createScheduleSlot(payload: Record<string, any>): Observable<ApiResponse<ScheduleSlot>> {
    return this.http.post<ApiResponse<ScheduleSlot>>('/api/schedule-slots', payload);
  }
  updateScheduleSlot(id: string, payload: Record<string, any>): Observable<ApiResponse<ScheduleSlot>> {
    return this.http.put<ApiResponse<ScheduleSlot>>(`/api/schedule-slots/${id}`, payload);
  }
  deleteScheduleSlot(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/schedule-slots/${id}`);
  }

  private buildParams(query?: Partial<DataTableQuery>): HttpParams {
    let params = new HttpParams();
    if (!query) return params;
    if (query.search) params = params.set('search', query.search);
    if (query.page) params = params.set('page', String(query.page));
    if (query.limit !== undefined) params = params.set('limit', String(query.limit));
    if (query.sortBy) params = params.set('sortBy', query.sortBy);
    if (query.sortDir) params = params.set('sortDir', query.sortDir);
    return params;
  }
}
