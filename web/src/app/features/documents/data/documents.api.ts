import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DocumentsQuery, DocumentsResponse } from './documents.types';

const BASE = '/api/applications';

@Injectable({ providedIn: 'root' })
export class DocumentsApi {
  private readonly http = inject(HttpClient);

  list({ q, types, sort, order }: DocumentsQuery): Observable<DocumentsResponse> {
    let params = new HttpParams().set('sort', sort).set('order', order);
    if (q?.trim()) params = params.set('q', q.trim());
    for (const type of types) params = params.append('type', type);
    return this.http.get<DocumentsResponse>(`${BASE}/files`, { params });
  }

  fileUrl(applicationId: string, fileId: string, inline: boolean): string {
    const base = `${BASE}/${applicationId}/files/${fileId}`;
    return inline ? `${base}?disposition=inline` : base;
  }
}
