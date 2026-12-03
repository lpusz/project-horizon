import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { ApplicationsApi } from './data/applications.api';
import { ApplicationSummary } from './data/applications.types';
import { ApplicationsPage } from './applications-page';

const row = (id: string, company: string, position: string): ApplicationSummary => ({
  id,
  company,
  position,
  appliedOn: '2026-01-05',
  status: 'in_progress',
  engagement: 'high',
  updatedAt: '2026-01-05T10:00:00.000Z',
});

describe('ApplicationsPage', () => {
  const user = signal<{ username: string } | null>({ username: 'alice' });
  const auth = { logout: vi.fn(), user };
  const api = { list: vi.fn(), remove: vi.fn(), get: vi.fn() };
  let fixture: ComponentFixture<ApplicationsPage>;
  let host: HTMLElement;

  const text = () => host.textContent ?? '';
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  const render = async () => {
    fixture = TestBed.createComponent(ApplicationsPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    user.set({ username: 'alice' });
    auth.logout.mockReset().mockReturnValue(of(undefined));
    api.list.mockReset().mockReturnValue(of([]));
    api.remove.mockReset().mockReturnValue(of(undefined));
    api.get.mockReset();
    await TestBed.configureTestingModule({
      imports: [
        ApplicationsPage,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: ApplicationsApi, useValue: api },
      ],
    }).compileComponents();
  });

  it('shows the Lista tab and an empty state that offers the first application', async () => {
    await render();
    const tab = host.querySelector('[role="tab"]');
    expect(tab?.textContent).toContain('Lista');
    expect(tab?.getAttribute('aria-selected')).toBe('true');
    expect(text()).toContain('Nie masz jeszcze żadnych aplikacji');
    expect(button('Dodaj pierwszą aplikację')).toBeTruthy();
  });

  it('shows the applications with their status, engagement and relative date', async () => {
    api.list.mockReturnValue(of([row('1', 'Acme Corp', 'Backend Developer')]));
    await render();
    expect(text()).toContain('Backend Developer');
    expect(text()).toContain('Acme Corp');
    expect(text()).toContain('W procesie');
    expect(text()).toContain('Wysokie');
    expect(text()).toContain('05.01.2026');
    expect(text()).toMatch(/dni temu/);
  });

  it('shows a message for a search without results and clears the search', async () => {
    await render();
    api.list.mockReturnValue(of([]));
    const input = host.querySelector('input[type="search"]') as HTMLInputElement;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    // The store debounces typing; its own spec covers the timing with fake timers.
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();
    expect(text()).toContain('Brak aplikacji pasujących do podanej frazy');

    button('Wyczyść wyszukiwanie').click();
    await fixture.whenStable();
    expect(text()).toContain('Nie masz jeszcze żadnych aplikacji');
  });

  it('shows an error and retries', async () => {
    api.list.mockReturnValueOnce(
      new (await import('rxjs')).Observable((subscriber) => subscriber.error(new Error('down'))),
    );
    await render();
    expect(text()).toContain('Nie udało się pobrać aplikacji');
    api.list.mockReturnValue(of([row('1', 'Acme Corp', 'Backend Developer')]));
    button('Spróbuj ponownie').click();
    await fixture.whenStable();
    expect(text()).toContain('Backend Developer');
  });

  describe('deleting', () => {
    beforeEach(async () => {
      api.list.mockReturnValue(of([row('1', 'Acme Corp', 'Backend Developer')]));
      await render();
    });

    it('asks first, naming the position and company, and Anuluj keeps the application', async () => {
      button('Usuń').click();
      await fixture.whenStable();
      const dialog = host.querySelector('[role="alertdialog"]');
      expect(dialog?.textContent).toContain('Usunąć aplikację?');
      expect(dialog?.textContent).toContain('Backend Developer');
      expect(dialog?.textContent).toContain('Acme Corp');

      (dialog?.querySelector('button') as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(host.querySelector('[role="alertdialog"]')).toBeNull();
      expect(api.remove).not.toHaveBeenCalled();
      expect(text()).toContain('Backend Developer');
    });

    it('Usuń in the dialog removes the application and reloads the list', async () => {
      button('Usuń').click();
      await fixture.whenStable();
      api.list.mockReturnValue(of([]));
      const confirm = Array.from(host.querySelectorAll('[role="alertdialog"] button')).find(
        (b) => b.textContent?.trim() === 'Usuń',
      ) as HTMLButtonElement;
      confirm.click();
      await fixture.whenStable();
      expect(api.remove).toHaveBeenCalledWith('1');
      expect(host.querySelector('[role="alertdialog"]')).toBeNull();
      expect(text()).toContain('Nie masz jeszcze żadnych aplikacji');
    });

    it('keeps the dialog open and says so when deleting fails', async () => {
      api.remove.mockReturnValue(
        new (await import('rxjs')).Observable((s) => s.error(new Error('500'))),
      );
      button('Usuń').click();
      await fixture.whenStable();
      const confirm = Array.from(host.querySelectorAll('[role="alertdialog"] button')).find(
        (b) => b.textContent?.trim() === 'Usuń',
      ) as HTMLButtonElement;
      confirm.click();
      await fixture.whenStable();
      expect(host.querySelector('[role="alertdialog"]')?.textContent).toContain(
        'Nie udało się usunąć aplikacji.',
      );
    });
  });

  it('shows the signed-in username next to Wyloguj', async () => {
    await render();
    const name = host.querySelector('[aria-label="Zalogowano jako alice"]');
    expect(name?.textContent?.trim()).toBe('alice');
    expect(name?.parentElement).toBe(button('Wyloguj').parentElement);
  });

  it('shows no name when there is no user', async () => {
    user.set(null);
    await render();
    expect(host.querySelector('[aria-label^="Zalogowano jako"]')).toBeNull();
    expect(button('Wyloguj')).toBeTruthy();
  });

  it('Wyloguj logs out and navigates to /login', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await render();
    button('Wyloguj').click();
    await fixture.whenStable();
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
