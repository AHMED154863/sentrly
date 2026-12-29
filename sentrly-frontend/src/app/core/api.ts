import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ApiEnvelope,
  AttendanceRecord,
  FeeRecord,
  FinanceSummary,
  Group,
  NotificationAttempt,
  NotificationItem,
  NotificationStats,
  Paged,
  Payment,
  PublicCentre,
  Session,
  Student,
} from './models';

function toParams(query: Record<string, string | number | undefined>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params = params.set(key, String(value));
    }
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  students(query: { page?: number; limit?: number; search?: string; status?: string } = {}): Observable<Paged<Student>> {
    return this.http.get<Paged<Student>>(`${this.base}/students`, { params: toParams(query) });
  }

  createStudent(body: { studentCode: string; fullName: string }): Observable<Student & { qrToken: string }> {
    return this.http
      .post<ApiEnvelope<Student & { qrToken: string }>>(`${this.base}/students`, body)
      .pipe(map((response) => response.data));
  }

  archiveStudent(id: string): Observable<Student> {
    return this.http.delete<ApiEnvelope<Student>>(`${this.base}/students/${id}`).pipe(map((r) => r.data));
  }

  groups(): Observable<Paged<Group>> {
    return this.http.get<Paged<Group>>(`${this.base}/groups`);
  }

  createSession(groupId: string, body: { startsAt: string; endsAt: string; graceMinutes?: number }): Observable<Session> {
    return this.http
      .post<ApiEnvelope<Session>>(`${this.base}/groups/${groupId}/sessions`, body)
      .pipe(map((r) => r.data));
  }

  scan(body: {
    sessionId: string;
    qrToken: string;
    scannedAt?: string;
    idempotencyKey?: string;
    source?: 'online' | 'offline_sync';
  }): Observable<AttendanceRecord> {
    return this.http.post<ApiEnvelope<AttendanceRecord>>(`${this.base}/attendance/scan`, body).pipe(map((r) => r.data));
  }

  sessionAttendance(sessionId: string): Observable<AttendanceRecord[]> {
    return this.http
      .get<ApiEnvelope<AttendanceRecord[]>>(`${this.base}/attendance/session/${sessionId}`)
      .pipe(map((r) => r.data));
  }

  fees(query: { page?: number; limit?: number; period?: string } = {}): Observable<Paged<FeeRecord>> {
    return this.http.get<Paged<FeeRecord>>(`${this.base}/fees`, { params: toParams(query) });
  }

  payments(query: { page?: number; limit?: number } = {}): Observable<Paged<Payment>> {
    return this.http.get<Paged<Payment>>(`${this.base}/payments`, { params: toParams(query) });
  }

  createPayment(body: { feeRecordId: string; amount: number; method: string }): Observable<Payment> {
    return this.http.post<ApiEnvelope<Payment>>(`${this.base}/payments`, body).pipe(map((r) => r.data));
  }

  summary(): Observable<FinanceSummary> {
    return this.http.get<ApiEnvelope<FinanceSummary>>(`${this.base}/finance/summary`).pipe(map((r) => r.data));
  }

  notifications(query: { page?: number; limit?: number; status?: string; channel?: string } = {}): Observable<Paged<NotificationItem>> {
    return this.http.get<Paged<NotificationItem>>(`${this.base}/notifications`, { params: toParams(query) });
  }

  notification(id: string): Observable<{ notification: NotificationItem; attempts: NotificationAttempt[] }> {
    return this.http
      .get<ApiEnvelope<{ notification: NotificationItem; attempts: NotificationAttempt[] }>>(`${this.base}/notifications/${id}`)
      .pipe(map((r) => r.data));
  }

  retryNotification(id: string): Observable<NotificationItem> {
    return this.http
      .post<ApiEnvelope<NotificationItem>>(`${this.base}/notifications/${id}/retry`, {})
      .pipe(map((r) => r.data));
  }

  notificationStats(): Observable<NotificationStats> {
    return this.http.get<ApiEnvelope<NotificationStats>>(`${this.base}/notifications/stats`).pipe(map((r) => r.data));
  }

  publicCentres(query: { lat?: number; lng?: number; radius?: number; page?: number; limit?: number } = {}): Observable<Paged<PublicCentre>> {
    return this.http.get<Paged<PublicCentre>>(`${this.base}/public/centres`, { params: toParams(query) });
  }

  publicCentre(id: string): Observable<PublicCentre> {
    return this.http.get<ApiEnvelope<PublicCentre>>(`${this.base}/public/centres/${id}`).pipe(map((r) => r.data));
  }
}
