import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';

export interface WaSessionInfo {
  _id?: string;
  status: 'disconnected' | 'qr' | 'connected';
  phoneNumber: string;
  qrDataUrl: string;
  lastConnectedAt?: string | null;
  mode?: 'baileys' | 'simulation';
  baileysAvailable?: boolean;
}

export interface WaMessageLog {
  _id: string;
  studentId?: { _id: string; name: string; barcode?: string } | null;
  groupId?: { _id: string; name: string } | null;
  recipientPhone: string;
  templateType: 'attendance' | 'absence' | 'exam' | 'fees' | 'custom';
  body: string;
  status: 'queued' | 'sent' | 'failed';
  error?: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class WhatsappService {
  private readonly http = inject(HttpClient);

  getSession(): Observable<ApiResponse<WaSessionInfo>> {
    return this.http.get<ApiResponse<WaSessionInfo>>('/api/whatsapp/session');
  }

  connectSession(payload?: { phoneNumber?: string; confirmQr?: boolean }): Observable<ApiResponse<WaSessionInfo>> {
    return this.http.post<ApiResponse<WaSessionInfo>>('/api/whatsapp/session/connect', payload || {});
  }

  disconnectSession(): Observable<ApiResponse<WaSessionInfo>> {
    return this.http.post<ApiResponse<WaSessionInfo>>('/api/whatsapp/session/disconnect', {});
  }

  sendTest(phone: string, message: string): Observable<ApiResponse<WaMessageLog>> {
    return this.http.post<ApiResponse<WaMessageLog>>('/api/whatsapp/test', { phone, message });
  }

  sendBulk(payload: {
    groupId?: string;
    examId?: string;
    phoneField: 'phone2' | 'phone1';
    templateType: 'attendance' | 'absence' | 'exam' | 'fees' | 'custom';
    templateBody: string;
    delayMs?: number;
    date?: string;
  }): Observable<ApiResponse<{ total: number; sentCount: number; failedCount: number; logs: WaMessageLog[] }>> {
    return this.http.post<ApiResponse<any>>('/api/whatsapp/send-bulk', payload);
  }

  getLogs(filters?: { status?: string; templateType?: string; search?: string }): Observable<ApiResponse<WaMessageLog[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.status && filters.status !== 'all') params = params.set('status', filters.status);
    if (filters?.templateType && filters.templateType !== 'all') params = params.set('templateType', filters.templateType);
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiResponse<WaMessageLog[]>>('/api/whatsapp/logs', { params });
  }
}
