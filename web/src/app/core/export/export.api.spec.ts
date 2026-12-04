import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ExportApi,
  fallbackBackupFileName,
  parseFileNameFromDisposition,
} from './export.api';

describe('ExportApi', () => {
  let api: ExportApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ExportApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('parses RFC 5987 and quoted Content-Disposition filenames', () => {
    expect(
      parseFileNameFromDisposition(
        `attachment; filename="fallback.zip"; filename*=UTF-8''horizon-backup-2026-04-09-0705.zip`,
      ),
    ).toBe('horizon-backup-2026-04-09-0705.zip');
    expect(parseFileNameFromDisposition('attachment; filename="backup.zip"')).toBe('backup.zip');
    expect(parseFileNameFromDisposition(null)).toBeNull();
  });

  it('formats UTC fallback filenames', () => {
    expect(fallbackBackupFileName(new Date('2026-04-09T07:05:00.000Z'))).toBe(
      'horizon-backup-2026-04-09-0705.zip',
    );
  });

  it('downloads the ZIP blob and extracts filename from Content-Disposition', () => {
    const zipBlob = new Blob(['PK'], { type: 'application/zip' });
    let result: { blob: Blob; fileName: string } | undefined;

    api.downloadBackup().subscribe((res) => (result = res));

    const req = http.expectOne('/api/export');
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    req.flush(zipBlob, {
      headers: {
        'content-disposition': 'attachment; filename="horizon-backup-2026-12-04-1430.zip"',
      },
    });

    expect(result?.fileName).toBe('horizon-backup-2026-12-04-1430.zip');
    expect(result?.blob).toBe(zipBlob);
  });
});
