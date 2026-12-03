import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, firstValueFrom, map, of, tap } from 'rxjs';
import { AuthUser } from './auth.types';

interface UserResponse {
  user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly current = signal<AuthUser | null>(null);

  readonly user = this.current.asReadonly();
  readonly isAuthenticated = computed(() => this.current() !== null);

  // Runs before the first navigation, so the guards can decide synchronously.
  async loadSession(): Promise<void> {
    try {
      const { user } = await firstValueFrom(this.http.get<UserResponse>('/api/auth/me'));
      this.current.set(user);
    } catch {
      this.current.set(null);
    }
  }

  login(username: string, password: string): Observable<AuthUser> {
    return this.http.post<UserResponse>('/api/auth/login', { username, password }).pipe(
      map((response) => response.user),
      tap((user) => this.current.set(user)),
    );
  }

  // Never fails: whatever the server says, this browser is signed out afterwards.
  logout(): Observable<void> {
    return this.http.post<void>('/api/auth/logout', {}).pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
      tap(() => this.clear()),
    );
  }

  clear(): void {
    this.current.set(null);
  }
}
