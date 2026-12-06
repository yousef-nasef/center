import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ApiResponse,
  Book,
  BookDelivery,
  DataTableQuery,
  Section,
  Stage,
  Subject
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AcademicService {
  private readonly http = inject(HttpClient);

  // Stages
  getStages(query?: Partial<DataTableQuery>): Observable<ApiResponse<Stage[]>> {
    return this.http.get<ApiResponse<Stage[]>>('/api/academic/stages', { params: this.buildParams(query) });
  }
  createStage(name: string): Observable<ApiResponse<Stage>> {
    return this.http.post<ApiResponse<Stage>>('/api/academic/stages', { name });
  }
  updateStage(id: string, name: string): Observable<ApiResponse<Stage>> {
    return this.http.put<ApiResponse<Stage>>(`/api/academic/stages/${id}`, { name });
  }
  deleteStage(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/academic/stages/${id}`);
  }

  // Sections
  getSections(query?: Partial<DataTableQuery> & { stageId?: string }): Observable<ApiResponse<Section[]>> {
    let params = this.buildParams(query);
    if (query?.stageId) params = params.set('stageId', query.stageId);
    return this.http.get<ApiResponse<Section[]>>('/api/academic/sections', { params });
  }
  createSection(payload: { name: string; stageId: string }): Observable<ApiResponse<Section>> {
    return this.http.post<ApiResponse<Section>>('/api/academic/sections', payload);
  }
  updateSection(id: string, payload: { name: string; stageId: string }): Observable<ApiResponse<Section>> {
    return this.http.put<ApiResponse<Section>>(`/api/academic/sections/${id}`, payload);
  }
  deleteSection(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/academic/sections/${id}`);
  }

  // Cascading Lookup
  lookupStages(): Observable<ApiResponse<Stage[]>> {
    return this.http.get<ApiResponse<Stage[]>>('/api/lookups/stages');
  }
  lookupSectionsByStage(stageId?: string): Observable<ApiResponse<Section[]>> {
    let params = new HttpParams();
    if (stageId) params = params.set('stageId', stageId);
    return this.http.get<ApiResponse<Section[]>>('/api/lookups/sections', { params });
  }
  lookupSubjects(): Observable<ApiResponse<Subject[]>> {
    return this.http.get<ApiResponse<Subject[]>>('/api/lookups/subjects');
  }

  // Subjects
  getSubjects(query?: Partial<DataTableQuery>): Observable<ApiResponse<Subject[]>> {
    return this.http.get<ApiResponse<Subject[]>>('/api/academic/subjects', { params: this.buildParams(query) });
  }
  createSubject(name: string): Observable<ApiResponse<Subject>> {
    return this.http.post<ApiResponse<Subject>>('/api/academic/subjects', { name });
  }
  updateSubject(id: string, name: string): Observable<ApiResponse<Subject>> {
    return this.http.put<ApiResponse<Subject>>(`/api/academic/subjects/${id}`, { name });
  }
  deleteSubject(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/academic/subjects/${id}`);
  }

  // Books
  getBooks(query?: Partial<DataTableQuery>): Observable<ApiResponse<Book[]>> {
    return this.http.get<ApiResponse<Book[]>>('/api/academic/books', { params: this.buildParams(query) });
  }
  createBook(payload: { name: string; salePrice: number; qtyReceived: number }): Observable<ApiResponse<Book>> {
    return this.http.post<ApiResponse<Book>>('/api/academic/books', payload);
  }
  updateBook(
    id: string,
    payload: { name: string; salePrice: number; qtyReceived: number }
  ): Observable<ApiResponse<Book>> {
    return this.http.put<ApiResponse<Book>>(`/api/academic/books/${id}`, payload);
  }
  deleteBook(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/academic/books/${id}`);
  }

  // Book Deliveries
  getBookDeliveryLookups(): Observable<
    ApiResponse<{
      books: Book[];
      students: Array<{ _id: string; name: string; barcode?: string; phone?: string }>;
      safes: Array<{ _id: string; name: string; balance: number }>;
    }>
  > {
    return this.http.get<ApiResponse<any>>('/api/academic/book-deliveries/lookups');
  }

  getBookDeliveries(query?: Partial<DataTableQuery>): Observable<ApiResponse<BookDelivery[]>> {
    return this.http.get<ApiResponse<BookDelivery[]>>('/api/academic/book-deliveries', {
      params: this.buildParams(query)
    });
  }

  createBookDelivery(payload: {
    studentId: string;
    bookId: string;
    price: number;
    paid: number;
    cashId: string;
    notes?: string;
  }): Observable<ApiResponse<BookDelivery>> {
    return this.http.post<ApiResponse<BookDelivery>>('/api/academic/book-deliveries', payload);
  }

  deleteBookDelivery(id: string): Observable<ApiResponse<{ id: string }>> {
    return this.http.delete<ApiResponse<{ id: string }>>(`/api/academic/book-deliveries/${id}`);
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
