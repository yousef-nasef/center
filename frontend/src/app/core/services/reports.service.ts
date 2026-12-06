import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';

export interface ReportResult {
  summary: Record<string, any>;
  rows: any[];
}

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly http = inject(HttpClient);

  runReport(reportKey: string, filters: Record<string, any> = {}): Observable<ApiResponse<ReportResult>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params = params.set(k, String(v));
      }
    }
    return this.http.get<ApiResponse<ReportResult>>(`/api/reports/${reportKey}`, { params });
  }
}
