import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiKeySummary, CreatedApiKey } from './api-keys.types';

const BASE = '/api/api-keys';

@Injectable({ providedIn: 'root' })
export class ApiKeysApi {
  private readonly http = inject(HttpClient);

  list(): Observable<ApiKeySummary[]> {
    return this.http.get<{ items: ApiKeySummary[] }>(BASE).pipe(map((body) => body.items));
  }

  create(name: string): Observable<CreatedApiKey> {
    return this.http.post<CreatedApiKey>(BASE, { name });
  }

  revoke(id: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${id}`);
  }
}
