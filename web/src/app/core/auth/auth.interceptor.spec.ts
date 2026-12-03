import { provideHttpClient, withInterceptors, HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const auth = { clear: vi.fn() };
  let http: HttpClient;
  let controller: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    auth.clear.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => controller.verify());

  it('clears the session and navigates to /login on 401 from another endpoint', () => {
    let status: number | undefined;
    http
      .get('/api/applications')
      .subscribe({ error: (e: { status: number }) => (status = e.status) });
    controller
      .expectOne('/api/applications')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.clear).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
    expect(status).toBe(401);
  });

  it('ignores 401 from the auth endpoints', () => {
    http.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.clear).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leaves other errors alone', () => {
    http.get('/api/applications').subscribe({ error: () => undefined });
    controller
      .expectOne('/api/applications')
      .flush({}, { status: 500, statusText: 'Server Error' });
    expect(auth.clear).not.toHaveBeenCalled();
  });
});
