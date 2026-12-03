import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { ScheduledPayment } from '../models/bill.model';

@Injectable({ providedIn: 'root' })
export class ScheduledPaymentService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/schedules';

  private readonly schedulesSignal = signal<ScheduledPayment[]>([]);
  readonly schedules = this.schedulesSignal.asReadonly();
  readonly activeCount = computed(() => this.schedulesSignal().filter(s => s.status === 'SCHEDULED').length);

  loadSchedules(): Observable<ScheduledPayment[]> {
    return this.http.get<ScheduledPayment[]>(this.apiUrl).pipe(
      tap(data => this.schedulesSignal.set(data))
    );
  }

  createSchedule(payload: Partial<ScheduledPayment> & { billId: number }): Observable<ScheduledPayment> {
    return this.http.post<ScheduledPayment>(this.apiUrl, payload).pipe(
      tap(created => this.schedulesSignal.update(list => [...list, created]))
    );
  }

  modifySchedule(id: number, payload: { scheduledDate: string; paymentMode?: string }): Observable<ScheduledPayment> {
    return this.http.put<ScheduledPayment>(`${this.apiUrl}/${id}`, payload).pipe(
      tap(updated => this.schedulesSignal.update(list => list.map(item => item.id === id ? updated : item)))
    );
  }

  runDueSchedules(): Observable<{ executedCount: number }> {
    return this.http.post<{ executedCount: number }>(`${this.apiUrl}/run-due`, {});
  }

  cancelSchedule(id: number): Observable<ScheduledPayment> {
    return this.http.patch<ScheduledPayment>(`${this.apiUrl}/${id}/cancel`, {}).pipe(
      tap(cancelled => this.schedulesSignal.update(list => list.map(item => item.id === id ? cancelled : item)))
    );
  }
}
