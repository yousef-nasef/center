import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = '/api';

  // Dashboard
  getDashboardSummary(): Observable<any> {
    return this.http.get(`${this.base}/dashboard/summary`);
  }

  // Center, Rooms, Safes
  getCenterProfile(): Observable<any> {
    return this.http.get(`${this.base}/center/profile`);
  }
  updateCenterProfile(payload: any): Observable<any> {
    return this.http.put(`${this.base}/center/profile`, payload);
  }
  getRooms(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/center/rooms`);
  }
  createRoom(payload: any): Observable<any> {
    return this.http.post(`${this.base}/center/rooms`, payload);
  }
  deleteRoom(id: string): Observable<any> {
    return this.http.delete(`${this.base}/center/rooms/${id}`);
  }
  getSafes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/center/safes`);
  }
  createSafe(payload: any): Observable<any> {
    return this.http.post(`${this.base}/center/safes`, payload);
  }
  deleteSafe(id: string): Observable<any> {
    return this.http.delete(`${this.base}/center/safes/${id}`);
  }

  // Academic: Stages, Grades, Subjects
  getStages(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/academic/stages`);
  }
  createStage(payload: any): Observable<any> {
    return this.http.post(`${this.base}/academic/stages`, payload);
  }
  deleteStage(id: string): Observable<any> {
    return this.http.delete(`${this.base}/academic/stages/${id}`);
  }
  getGrades(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/academic/grades`);
  }
  createGrade(payload: any): Observable<any> {
    return this.http.post(`${this.base}/academic/grades`, payload);
  }
  deleteGrade(id: string): Observable<any> {
    return this.http.delete(`${this.base}/academic/grades/${id}`);
  }
  getSubjects(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/academic/subjects`);
  }
  createSubject(payload: any): Observable<any> {
    return this.http.post(`${this.base}/academic/subjects`, payload);
  }
  deleteSubject(id: string): Observable<any> {
    return this.http.delete(`${this.base}/academic/subjects/${id}`);
  }

  // Operations: Teachers & Groups
  getTeachers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/operations/teachers`);
  }
  createTeacher(payload: any): Observable<any> {
    return this.http.post(`${this.base}/operations/teachers`, payload);
  }
  deleteTeacher(id: string): Observable<any> {
    return this.http.delete(`${this.base}/operations/teachers/${id}`);
  }
  getGroups(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/operations/groups`);
  }
  createGroup(payload: any): Observable<any> {
    return this.http.post(`${this.base}/operations/groups`, payload);
  }
  deleteGroup(id: string): Observable<any> {
    return this.http.delete(`${this.base}/operations/groups/${id}`);
  }

  // Students
  getStudents(q = ''): Observable<any[]> {
    const query = q ? `?q=${encodeURIComponent(q)}` : '';
    return this.http.get<any[]>(`${this.base}/students${query}`);
  }
  createStudent(payload: any): Observable<any> {
    return this.http.post(`${this.base}/students`, payload);
  }
  deleteStudent(id: string): Observable<any> {
    return this.http.delete(`${this.base}/students/${id}`);
  }

  // Attendance
  getAttendance(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/attendance`);
  }
  scanAttendance(payload: any): Observable<any> {
    return this.http.post(`${this.base}/attendance/scan`, payload);
  }

  // Transactions
  getTransactions(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/transactions`);
  }
  createTransaction(payload: any): Observable<any> {
    return this.http.post(`${this.base}/transactions`, payload);
  }
}
