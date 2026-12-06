import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  CompanyData,
  DashboardSummary,
  DataTableQuery,
  Hall,
  HallBooking,
  HallBookingPrintPayload
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class SetupService {
  private readonly http = inject(HttpClient);

  getDashboardSummary(): Observable<ApiResponse<DashboardSummary>> {
    return this.http.get<ApiResponse<DashboardSummary>>('/api/dashboard/summary');
  }

  // Company Data
  getCompany(): Observable<ApiResponse<CompanyData>> {
    return this.http.get<ApiResponse<CompanyData>>('/api/setup/company');
  }

  saveCompany(formData: FormData): Observable<ApiResponse<CompanyData>> {
    return this.http.put<ApiResponse<CompanyData>>('/api/setup/company', formData);
  }

  // Halls
  getHalls(query?: Partial<DataTableQuery>): Observable<ApiResponse<Hall[]>> {
    const params = this.buildQueryParams(query);
    return this.http.get<ApiResponse<Hall[]>>('/api/setup/halls', { params });
  }

  createHall(payload: Partial<Hall>): Observable<ApiResponse<Hall>> {
    return this.http.post<ApiResponse<Hall>>('/api/setup/halls', payload);
  }

  updateHall(id: string, payload: Partial<Hall>): Observable<ApiResponse<Hall>> {
    return this.http.put<ApiResponse<Hall>>(`/api/setup/halls/${id}`, payload);
  }

  deleteHall(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/setup/halls/${id}`);
  }

  // Hall Bookings
  getHallBookingLookups(): Observable<
    ApiResponse<{
      halls: Hall[];
      teachers: Array<{ _id: string; name: string }>;
      groups: Array<{ _id: string; name: string; teacherId?: string }>;
    }>
  > {
    return this.http.get<ApiResponse<any>>('/api/setup/hall-bookings/lookups');
  }

  getHallBookings(
    query?: Partial<DataTableQuery> & { hallId?: string; fromDate?: string; toDate?: string }
  ): Observable<ApiResponse<HallBooking[]>> {
    let params = this.buildQueryParams(query);
    if (query?.hallId) params = params.set('hallId', query.hallId);
    if (query?.fromDate) params = params.set('fromDate', query.fromDate);
    if (query?.toDate) params = params.set('toDate', query.toDate);
    return this.http.get<ApiResponse<HallBooking[]>>('/api/setup/hall-bookings', { params });
  }

  getHallBookingsPrint(filters?: {
    hallId?: string;
    fromDate?: string;
    toDate?: string;
  }): Observable<ApiResponse<HallBookingPrintPayload>> {
    let params = new HttpParams();
    if (filters?.hallId) params = params.set('hallId', filters.hallId);
    if (filters?.fromDate) params = params.set('fromDate', filters.fromDate);
    if (filters?.toDate) params = params.set('toDate', filters.toDate);
    return this.http.get<ApiResponse<HallBookingPrintPayload>>('/api/setup/hall-bookings/print', {
      params
    });
  }

  createHallBooking(payload: Record<string, any>): Observable<ApiResponse<HallBooking>> {
    return this.http.post<ApiResponse<HallBooking>>('/api/setup/hall-bookings', payload);
  }

  updateHallBooking(id: string, payload: Record<string, any>): Observable<ApiResponse<HallBooking>> {
    return this.http.put<ApiResponse<HallBooking>>(`/api/setup/hall-bookings/${id}`, payload);
  }

  deleteHallBooking(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/setup/hall-bookings/${id}`);
  }

  private buildQueryParams(query?: Partial<DataTableQuery>): HttpParams {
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
