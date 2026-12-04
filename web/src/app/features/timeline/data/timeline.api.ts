import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { TimelineQueryParams, TimelineResponse } from './timeline.types';

@Injectable({ providedIn: 'root' })
export class TimelineApi {
  private readonly http = inject(HttpClient);

  get(query: TimelineQueryParams = {}): Observable<TimelineResponse> {
    let params = new HttpParams();
    if (query.includeFinished) {
      params = params.set('includeFinished', 'true');
    }
    for (const status of query.status ?? []) {
      params = params.append('status', status);
    }
    for (const engagement of query.engagement ?? []) {
      params = params.append('engagement', engagement);
    }
    return this.http.get<TimelineResponse>('/api/applications/timeline', { params });
  }
}
