import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subscription, catchError, map, of, timeout } from 'rxjs';

export type CheckState = 'checking' | 'ok' | 'error';

export const STATUS_TIMEOUT_MS = 5000;

@Injectable()
export class StatusService {
  private readonly http = inject(HttpClient);
  private readonly backendState = signal<CheckState>('checking');
  private readonly databaseState = signal<CheckState>('checking');
  private subscriptions = new Subscription();

  readonly backend = this.backendState.asReadonly();
  readonly database = this.databaseState.asReadonly();
  readonly isChecking = computed(
    () => this.backend() === 'checking' || this.database() === 'checking',
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscriptions.unsubscribe());
  }

  refresh(): void {
    // Cancelling the previous round keeps a late answer from overwriting newer state.
    this.subscriptions.unsubscribe();
    this.subscriptions = new Subscription();
    this.backendState.set('checking');
    this.databaseState.set('checking');
    this.subscriptions.add(this.check('/api/health').subscribe((s) => this.backendState.set(s)));
    this.subscriptions.add(this.check('/api/ready').subscribe((s) => this.databaseState.set(s)));
  }

  private check(url: string): Observable<CheckState> {
    return this.http.get(url).pipe(
      timeout(STATUS_TIMEOUT_MS),
      map((): CheckState => 'ok'),
      catchError(() => of<CheckState>('error')),
    );
  }
}
