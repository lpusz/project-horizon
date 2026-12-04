import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  ApplicationDetails,
  ApplicationFile,
  ApplicationInput,
  ApplicationLink,
  ApplicationSummary,
  HistoryEntry,
  HistoryInput,
  LinkInput,
  ListParams,
} from './applications.types';

const BASE = '/api/applications';

@Injectable({ providedIn: 'root' })
export class ApplicationsApi {
  private readonly http = inject(HttpClient);

  list({ q, sort, order, status, engagement, appliedPeriod }: ListParams): Observable<ApplicationSummary[]> {
    let params = new HttpParams().set('sort', sort).set('order', order);
    if (q.trim()) params = params.set('q', q.trim());
    for (const s of status) params = params.append('status', s);
    for (const e of engagement) params = params.append('engagement', e);
    if (appliedPeriod !== 'all') params = params.set('appliedPeriod', appliedPeriod);
    return this.http
      .get<{ items: ApplicationSummary[] }>(BASE, { params })
      .pipe(map((body) => body.items));
  }

  get(id: string): Observable<ApplicationDetails> {
    return this.http.get<ApplicationDetails>(`${BASE}/${id}`);
  }

  create(input: ApplicationInput): Observable<ApplicationDetails> {
    return this.http.post<ApplicationDetails>(BASE, input);
  }

  update(id: string, patch: Partial<ApplicationInput>): Observable<ApplicationDetails> {
    return this.http.patch<ApplicationDetails>(`${BASE}/${id}`, patch);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${id}`);
  }

  addHistory(applicationId: string, input: HistoryInput): Observable<HistoryEntry> {
    return this.http.post<HistoryEntry>(`${BASE}/${applicationId}/history`, input);
  }

  updateHistory(
    applicationId: string,
    entryId: string,
    patch: Partial<HistoryInput>,
  ): Observable<HistoryEntry> {
    return this.http.patch<HistoryEntry>(`${BASE}/${applicationId}/history/${entryId}`, patch);
  }

  removeHistory(applicationId: string, entryId: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${applicationId}/history/${entryId}`);
  }

  addLink(applicationId: string, input: LinkInput): Observable<ApplicationLink> {
    return this.http.post<ApplicationLink>(`${BASE}/${applicationId}/links`, input);
  }

  updateLink(
    applicationId: string,
    linkId: string,
    patch: Partial<LinkInput>,
  ): Observable<ApplicationLink> {
    return this.http.patch<ApplicationLink>(`${BASE}/${applicationId}/links/${linkId}`, patch);
  }

  removeLink(applicationId: string, linkId: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${applicationId}/links/${linkId}`);
  }

  uploadFile(applicationId: string, file: File): Observable<ApplicationFile> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<ApplicationFile>(`${BASE}/${applicationId}/files`, form);
  }

  removeFile(applicationId: string, fileId: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${applicationId}/files/${fileId}`);
  }

  fileUrl(
    applicationId: string,
    fileId: string,
    disposition: 'attachment' | 'inline' = 'attachment',
  ): string {
    const base = `${BASE}/${applicationId}/files/${fileId}`;
    return disposition === 'inline' ? `${base}?disposition=inline` : base;
  }
}
