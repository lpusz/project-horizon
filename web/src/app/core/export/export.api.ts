import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export type DownloadedBackup = {
  blob: Blob;
  fileName: string;
};

const pad2 = (value: number): string => String(value).padStart(2, '0');

export function fallbackBackupFileName(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = pad2(now.getUTCMonth() + 1);
  const day = pad2(now.getUTCDate());
  const hours = pad2(now.getUTCHours());
  const minutes = pad2(now.getUTCMinutes());
  return `horizon-backup-${year}-${month}-${day}-${hours}${minutes}.zip`;
}

export function parseFileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const rfc5987 = /filename\*=UTF-8''([^;\s]+)/i.exec(header);
  if (rfc5987?.[1]) {
    try {
      return decodeURIComponent(rfc5987[1]);
    } catch {
      return null;
    }
  }
  const plain = /filename="([^"]+)"/i.exec(header);
  return plain?.[1] ?? null;
}

@Injectable({ providedIn: 'root' })
export class ExportApi {
  private readonly http = inject(HttpClient);

  downloadBackup(): Observable<DownloadedBackup> {
    return this.http
      .get('/api/export', { responseType: 'blob', observe: 'response' })
      .pipe(
        map((response: HttpResponse<Blob>) => {
          const blob = response.body ?? new Blob([], { type: 'application/zip' });
          const fileName =
            parseFileNameFromDisposition(response.headers.get('content-disposition')) ??
            fallbackBackupFileName();
          return { blob, fileName };
        }),
      );
  }

  saveBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
