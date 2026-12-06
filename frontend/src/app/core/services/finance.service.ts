import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse, DataTableQuery } from '../models/api.models';

export interface SafeRecord {
  _id?: string;
  name: string;
  keeperName?: string;
  keeperPhone?: string;
  openingBalance: number;
  totalIn?: number;
  totalOut?: number;
  currentBalance?: number;
}

export interface FeeStatusRow {
  student: {
    _id: string;
    name: string;
    barcode: string;
    phone1: string;
    payType: 'full' | 'partial' | 'exempt';
    paidPart: number;
  };
  group: {
    _id: string;
    name: string;
    cost: number;
    payMode: 'monthly' | 'session';
    subjectName: string;
    teacherName: string;
  };
  payMode: 'monthly' | 'session';
  month: number | null;
  year: number | null;
  sessionDate: string;
  baseCost: number;
  totalDiscount: number;
  totalExtra: number;
  netDue: number;
  totalPaid: number;
  remaining: number;
  status: 'paid' | 'partial' | 'unpaid';
  lastPaymentId: string | null;
  payments: any[];
}

@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly http = inject(HttpClient);

  // Safes
  getSafes(search = ''): Observable<ApiResponse<SafeRecord[]>> {
    const params = search ? new HttpParams().set('search', search) : undefined;
    return this.http.get<ApiResponse<SafeRecord[]>>('/api/finance/safes', { params });
  }
  createSafe(payload: Partial<SafeRecord>): Observable<ApiResponse<SafeRecord>> {
    return this.http.post<ApiResponse<SafeRecord>>('/api/finance/safes', payload);
  }
  updateSafe(id: string, payload: Partial<SafeRecord>): Observable<ApiResponse<SafeRecord>> {
    return this.http.put<ApiResponse<SafeRecord>>(`/api/finance/safes/${id}`, payload);
  }
  deleteSafe(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/finance/safes/${id}`);
  }

  // Transfers
  getTransfers(query?: Partial<DataTableQuery>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/transfers', { params: this.buildParams(query) });
  }
  createTransfer(payload: {
    fromCashId: string;
    toCashId: string;
    amount: number;
    datetime?: string;
    notes?: string;
  }): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/transfers', payload);
  }

  // Course Fees
  getFeeStatus(filters: {
    studentId?: string;
    groupId?: string;
    payMode?: string;
    month?: number;
    year?: number;
    sessionDate?: string;
  }): Observable<ApiResponse<FeeStatusRow[]>> {
    let params = new HttpParams();
    if (filters.studentId) params = params.set('studentId', filters.studentId);
    if (filters.groupId) params = params.set('groupId', filters.groupId);
    if (filters.payMode) params = params.set('payMode', filters.payMode);
    if (filters.month) params = params.set('month', String(filters.month));
    if (filters.year) params = params.set('year', String(filters.year));
    if (filters.sessionDate) params = params.set('sessionDate', filters.sessionDate);
    return this.http.get<ApiResponse<FeeStatusRow[]>>('/api/finance/fees/status', { params });
  }

  payFee(payload: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/fees/pay', payload);
  }

  payMultipleFees(items: Array<Record<string, any>>): Observable<ApiResponse<any[]>> {
    return this.http.post<ApiResponse<any[]>>('/api/finance/fees/pay-multiple', { items });
  }

  getFeeReceipt(id: string): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`/api/finance/fees/receipt/${id}`);
  }

  // Installments
  getInstallments(query?: Partial<DataTableQuery>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/installments', { params: this.buildParams(query) });
  }
  createInstallment(payload: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/installments', payload);
  }
  deleteInstallment(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/finance/installments/${id}`);
  }

  // Returns
  getReturns(query?: Partial<DataTableQuery>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/returns', { params: this.buildParams(query) });
  }
  createReturn(payload: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/returns', payload);
  }
  deleteReturn(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/finance/returns/${id}`);
  }

  // Expense Types & Expenses
  getExpenseTypes(): Observable<ApiResponse<Array<{ _id: string; name: string }>>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/expense-types');
  }
  createExpenseType(name: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/expense-types', { name });
  }
  deleteExpenseType(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`/api/finance/expense-types/${id}`);
  }
  getExpenses(query?: Partial<DataTableQuery>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/expenses', { params: this.buildParams(query) });
  }
  createExpense(payload: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/expenses', payload);
  }
  deleteExpense(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`/api/finance/expenses/${id}`);
  }

  // Income Types & Incomes
  getIncomeTypes(): Observable<ApiResponse<Array<{ _id: string; name: string }>>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/income-types');
  }
  createIncomeType(name: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/income-types', { name });
  }
  deleteIncomeType(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`/api/finance/income-types/${id}`);
  }
  getIncomes(query?: Partial<DataTableQuery>): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>('/api/finance/incomes', { params: this.buildParams(query) });
  }
  createIncome(payload: Record<string, any>): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>('/api/finance/incomes', payload);
  }
  deleteIncome(id: string): Observable<ApiResponse<any>> {
    return this.http.delete<ApiResponse<any>>(`/api/finance/incomes/${id}`);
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
