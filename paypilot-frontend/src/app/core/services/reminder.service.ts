import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { ReminderSetting } from '../models/bill.model';

@Injectable({ providedIn: 'root' })
export class ReminderService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:8080/api/reminders';

  private readonly remindersSignal = signal<ReminderSetting[]>([]);
  readonly reminders = this.remindersSignal.asReadonly();

  loadReminders(): Observable<ReminderSetting[]> {
    return this.http.get<ReminderSetting[]>(this.apiUrl).pipe(
      tap(data => this.remindersSignal.set(data))
    );
  }

  saveReminder(payload: any): Observable<ReminderSetting> {
    return this.http.post<ReminderSetting>(this.apiUrl, payload).pipe(
      tap(saved => {
        this.remindersSignal.update(list => {
          const idx = list.findIndex(r => r.id === saved.id || r.bill?.id === saved.bill?.id);
          if (idx >= 0) {
            const copy = [...list];
            copy[idx] = saved;
            return copy;
          }
          return [saved, ...list];
        });
      })
    );
  }
}
