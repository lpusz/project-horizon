import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApplicationsApi } from './applications.api';

describe('ApplicationsApi', () => {
  let api: ApplicationsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApplicationsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists with search, sort and order and unwraps items', () => {
    const items: unknown[] = [];
    api
      .list({
        q: ' acme ',
        sort: 'company',
        order: 'asc',
        status: ['offer', 'in_progress'],
        engagement: ['high'],
        appliedPeriod: 'last_7d',
      })
      .subscribe((rows) => items.push(...rows));
    const req = http.expectOne((r) => r.url === '/api/applications');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('q')).toBe('acme');
    expect(req.request.params.get('sort')).toBe('company');
    expect(req.request.params.get('order')).toBe('asc');
    expect(req.request.params.getAll('status')).toEqual(['offer', 'in_progress']);
    expect(req.request.params.getAll('engagement')).toEqual(['high']);
    expect(req.request.params.get('appliedPeriod')).toBe('last_7d');
    req.flush({ items: [{ id: '1' }] });
    expect(items).toEqual([{ id: '1' }]);
  });

  it('omits q when the phrase is blank', () => {
    api
      .list({
        q: '  ',
        sort: 'appliedOn',
        order: 'desc',
        status: [],
        engagement: [],
        appliedPeriod: 'all',
      })
      .subscribe();
    const req = http.expectOne((r) => r.url === '/api/applications');
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('engagement')).toBe(false);
    expect(req.request.params.has('appliedPeriod')).toBe(false);
    req.flush({ items: [] });
  });

  it('uploads a file as multipart form data in the file field', () => {
    const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    api.uploadFile('app-1', file).subscribe();
    const req = http.expectOne('/api/applications/app-1/files');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('file')).toBeInstanceOf(File);
    req.flush({});
  });

  it('builds download urls', () => {
    expect(api.fileUrl('a', 'f')).toBe('/api/applications/a/files/f');
  });
});
