import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiKeysApi } from './api-keys.api';

describe('ApiKeysApi', () => {
  let api: ApiKeysApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiKeysApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list unwraps items', () => {
    const out: unknown[] = [];
    api.list().subscribe((rows) => out.push(...rows));
    const req = http.expectOne('/api/api-keys');
    expect(req.request.method).toBe('GET');
    req.flush({ items: [{ id: 'a' }] });
    expect(out).toEqual([{ id: 'a' }]);
  });

  it('create posts {name}', () => {
    const out: unknown[] = [];
    api.create('laptop').subscribe((created) => out.push(created));
    const req = http.expectOne('/api/api-keys');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'laptop' });
    req.flush({ key: 'hrz_x', apiKey: { id: 'a' } });
    expect(out).toEqual([{ key: 'hrz_x', apiKey: { id: 'a' } }]);
  });

  it('revoke sends DELETE', () => {
    api.revoke('abc').subscribe();
    const req = http.expectOne('/api/api-keys/abc');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
