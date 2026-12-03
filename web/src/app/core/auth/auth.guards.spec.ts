import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { AuthService } from './auth.service';
import { authGuard, guestGuard } from './auth.guards';

describe('route guards', () => {
  const signedIn = signal(false);
  let router: Router;

  beforeEach(() => {
    signedIn.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated: signedIn } },
      ],
    });
    router = TestBed.inject(Router);
  });

  const run = (guard: typeof authGuard) =>
    TestBed.runInInjectionContext(() => guard({} as never, {} as never));

  it('authGuard redirects a guest to /login', () => {
    const result = run(authGuard);
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('authGuard lets a signed-in user through', () => {
    signedIn.set(true);
    expect(run(authGuard)).toBe(true);
  });

  it('guestGuard lets a guest through', () => {
    expect(run(guestGuard)).toBe(true);
  });

  it('guestGuard redirects a signed-in user to /', () => {
    signedIn.set(true);
    const result = run(guestGuard);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });
});
