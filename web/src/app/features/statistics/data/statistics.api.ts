import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApplicationStats } from './statistics.types';

@Injectable({ providedIn: 'root' })
export class StatisticsApi {
  private readonly http = inject(HttpClient);

  get(): Observable<ApplicationStats> {
    return this.http.get<ApplicationStats>('/api/applications/stats');
  }
}
