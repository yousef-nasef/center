import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';

export type SupplierType = 'devices' | 'software' | 'printing' | 'maintenance' | 'financing' | 'other';

export interface SupplierRecord {
  _id?: string;
  name: string;
  phone: string;
  address?: string;
  type: SupplierType;
  notes?: string;
  assetCount?: number;
  totalPurchases?: number;
  remainingDebt?: number;
  createdAt?: string;
}

export interface AssetRecord {
  _id?: string;
  name: string;
  category: string;
  supplierId?: { _id: string; name: string; phone?: string; type?: string } | string | null;
  purchaseDate: string;
  totalCost: number;
  paymentType: 'cash' | 'installments';
  downPayment: number;
  count: number;
  firstDate?: string | null;
  cashId?: { _id: string; name: string } | string | null;
  notes?: string;
  paidAmount?: number;
  remainingAmount?: number;
  dueCount?: number;
  paidCount?: number;
  createdAt?: string;
}

export interface AssetStats {
  totalAssets: number;
  totalCost: number;
  totalPaid: number;
  dueAmount: number;
  dueCount: number;
  paidInstallmentsAmount: number;
  paidInstallmentsCount: number;
  installmentAssetsCount: number;
  suppliersCount: number;
}

export interface AssetInstallmentRecord {
  _id: string;
  assetId: { _id: string; name: string; category?: string; totalCost?: number } | string;
  supplierId?: { _id: string; name: string; phone?: string } | string | null;
  installmentNumber: number;
  dueDate: string;
  amount: number;
  status: 'due' | 'paid';
  paidDate?: string | null;
  cashId?: { _id: string; name: string } | string | null;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class AssetsService {
  private readonly http = inject(HttpClient);

  // Suppliers
  getSuppliers(filters?: { search?: string; type?: string }): Observable<ApiResponse<SupplierRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.type && filters.type !== 'all') params = params.set('type', filters.type);
    return this.http.get<ApiResponse<SupplierRecord[]>>('/api/assets/suppliers', { params });
  }

  createSupplier(payload: Partial<SupplierRecord>): Observable<ApiResponse<SupplierRecord>> {
    return this.http.post<ApiResponse<SupplierRecord>>('/api/assets/suppliers', payload);
  }

  updateSupplier(id: string, payload: Partial<SupplierRecord>): Observable<ApiResponse<SupplierRecord>> {
    return this.http.put<ApiResponse<SupplierRecord>>(`/api/assets/suppliers/${id}`, payload);
  }

  deleteSupplier(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/assets/suppliers/${id}`);
  }

  // Stats
  getStats(): Observable<ApiResponse<AssetStats>> {
    return this.http.get<ApiResponse<AssetStats>>('/api/assets/stats');
  }

  // Assets
  getAssets(filters?: { search?: string; paymentType?: string; supplierId?: string }): Observable<ApiResponse<AssetRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.paymentType && filters.paymentType !== 'all') params = params.set('paymentType', filters.paymentType);
    if (filters?.supplierId) params = params.set('supplierId', filters.supplierId);
    return this.http.get<ApiResponse<AssetRecord[]>>('/api/assets', { params });
  }

  createAsset(payload: Record<string, any>): Observable<ApiResponse<AssetRecord>> {
    return this.http.post<ApiResponse<AssetRecord>>('/api/assets', payload);
  }

  updateAsset(id: string, payload: Record<string, any>): Observable<ApiResponse<AssetRecord>> {
    return this.http.put<ApiResponse<AssetRecord>>(`/api/assets/${id}`, payload);
  }

  deleteAsset(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/assets/${id}`);
  }

  // Installments
  getInstallments(filters?: {
    status?: 'all' | 'due' | 'paid';
    supplierId?: string;
    assetId?: string;
    search?: string;
  }): Observable<ApiResponse<AssetInstallmentRecord[]>> {
    let params = new HttpParams().set('limit', 'all');
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.supplierId) params = params.set('supplierId', filters.supplierId);
    if (filters?.assetId) params = params.set('assetId', filters.assetId);
    if (filters?.search) params = params.set('search', filters.search);
    return this.http.get<ApiResponse<AssetInstallmentRecord[]>>('/api/assets/installments', { params });
  }

  payInstallment(
    id: string,
    payload: { cashId: string; paidDate?: string; notes?: string }
  ): Observable<ApiResponse<AssetInstallmentRecord>> {
    return this.http.post<ApiResponse<AssetInstallmentRecord>>(`/api/assets/installments/${id}/pay`, payload);
  }
}
