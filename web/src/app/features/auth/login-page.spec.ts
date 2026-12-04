import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  const auth = { login: vi.fn() };
  let fixture: ComponentFixture<LoginPage>;
  let host: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const input = (id: string) => host.querySelector(`#${id}`) as HTMLInputElement;
  const button = () => host.querySelector('button[type="submit"]') as HTMLButtonElement;
  const alert = () => host.querySelector('[role="alert"]');
  const fill = (username: string, password: string) => {
    input('username').value = username;
    input('username').dispatchEvent(new Event('input'));
    input('password').value = password;
    input('password').dispatchEvent(new Event('input'));
  };
  const submit = async () => {
    button().click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    auth.login.mockReset();
    await TestBed.configureTestingModule({
      imports: [
        LoginPage,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('shows the centered logo and heading without subtitle, registration or password reset links', () => {
    const logo = host.querySelector('img[src="horizon-logo.png"]');
    expect(logo).toBeTruthy();
    expect(logo?.getAttribute('aria-hidden')).toBe('true');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(host.querySelector('h1')?.textContent).toContain('Horizon');
    expect(host.textContent).not.toContain('Zaloguj się, aby kontynuować');
    expect(host.querySelector('label[for="username"]')?.textContent).toContain('Login');
    expect(host.querySelector('label[for="password"]')?.textContent).toContain('Hasło');
    expect(button().textContent).toContain('Zaloguj się');
    expect(host.querySelector('a')).toBeNull();
  });

  it('does not call login for empty fields and shows Pole jest wymagane twice', async () => {
    await submit();
    expect(auth.login).not.toHaveBeenCalled();
    expect(host.textContent?.match(/Pole jest wymagane/g)).toHaveLength(2);
    expect(input('username').getAttribute('aria-invalid')).toBe('true');
  });

  it('does not call login for a whitespace-only username', async () => {
    fill('   ', 'secret');
    await submit();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('sends the trimmed username and navigates to / after success', async () => {
    auth.login.mockReturnValue(of({}));
    fill(' testuser ', 'test-password-123');
    await submit();
    expect(auth.login).toHaveBeenCalledWith('testuser', 'test-password-123');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows Nieprawidłowy login lub hasło on 401 and re-enables the button', async () => {
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    fill('testuser', 'wrong');
    await submit();
    expect(alert()?.textContent).toContain('Nieprawidłowy login lub hasło');
    expect(alert()?.getAttribute('aria-live')).toBe('polite');
    expect(button().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows the throttling message on 429', async () => {
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 429 })));
    fill('testuser', 'x');
    await submit();
    expect(alert()?.textContent).toContain('Zbyt wiele prób logowania');
  });

  it('shows the connection message on a network error', async () => {
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fill('testuser', 'x');
    await submit();
    expect(alert()?.textContent).toContain('Nie udało się połączyć z serwerem');
  });

  it('disables the button and ignores a second submit while the request runs', async () => {
    const pending = new Subject<unknown>();
    auth.login.mockReturnValue(pending);
    fill('testuser', 'x');
    await submit();
    expect(button().disabled).toBe(true);
    expect(host.querySelector('.loading-spinner')).not.toBeNull();
    button().form?.requestSubmit();
    await fixture.whenStable();
    expect(auth.login).toHaveBeenCalledTimes(1);
  });
});
