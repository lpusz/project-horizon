import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { AuthUser } from './auth.types';

const user: AuthUser = {
  id: 'u1',
  username: 'testuser',
  email: 'test@example.com',
  settings: { locale: 'pl', theme: 'light' },
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loadSession sets the user on 200', async () => {
    const done = service.loadSession();
    http.expectOne('/api/auth/me').flush({ user });
    await done;
    expect(service.user()).toEqual(user);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('loadSession leaves the user empty on 401', async () => {
    const done = service.loadSession();
    http.expectOne('/api/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    await done;
    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('login posts the credentials and stores the returned user', () => {
    let result: AuthUser | undefined;
    service.login('testuser', 'test-password-123').subscribe((u: AuthUser) => (result = u));
    const req = http.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'testuser', password: 'test-password-123' });
    req.flush({ user });
    expect(result).toEqual(user);
    expect(service.user()).toEqual(user);
  });

  it('login keeps the user empty and rethrows on 401', () => {
    let status: number | undefined;
    service
      .login('testuser', 'wrong')
      .subscribe({ error: (e: { status: number }) => (status = e.status) });
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(service.user()).toBeNull();
  });

  const signIn = () => {
    service.login('testuser', 'test-password-123').subscribe();
    http.expectOne('/api/auth/login').flush({ user });
  };

  it('logout clears the user', () => {
    signIn();
    service.logout().subscribe();
    const req = http.expectOne('/api/auth/logout');
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(service.user()).toBeNull();
  });

  it('logout clears the user even when the request fails', () => {
    signIn();
    let completed = false;
    service.logout().subscribe({ complete: () => (completed = true) });
    http.expectOne('/api/auth/logout').flush({}, { status: 500, statusText: 'Server Error' });
    expect(service.user()).toBeNull();
    expect(completed).toBe(true);
  });
});
