import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { AppHeader } from './app-header';

describe('AppHeader', () => {
  const user = signal<{ username: string } | null>({ username: 'alice' });
  const auth = { logout: vi.fn(), user };
  let fixture: ComponentFixture<AppHeader>;
  let host: HTMLElement;

  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  const render = async () => {
    fixture = TestBed.createComponent(AppHeader);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    user.set({ username: 'alice' });
    auth.logout.mockReset().mockReturnValue(of(undefined));
    await TestBed.configureTestingModule({
      imports: [
        AppHeader,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    }).compileComponents();
  });

  it('shows the username and a link to /settings/api-keys', async () => {
    await render();
    const name = host.querySelector('[aria-label="Zalogowano jako alice"]');
    expect(name?.textContent?.trim()).toBe('alice');
    expect(name?.parentElement).toBe(button('Wyloguj').parentElement);
    const link = host.querySelector('a[href="/settings/api-keys"]');
    expect(link?.textContent?.trim()).toBe('Klucze API');
  });

  it('shows no name when there is no user', async () => {
    user.set(null);
    await render();
    expect(host.querySelector('[aria-label^="Zalogowano jako"]')).toBeNull();
    expect(button('Wyloguj')).toBeTruthy();
  });

  it('logout navigates to /login', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await render();
    button('Wyloguj').click();
    await fixture.whenStable();
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
