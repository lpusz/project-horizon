import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { ExportApi } from '../../core/export/export.api';
import { AppHeader } from './app-header';

@Component({ template: '' })
class DummyRoute {}

describe('AppHeader', () => {
  const user = signal<{ username: string } | null>({ username: 'alice' });
  const auth = { logout: vi.fn(), user };
  let fixture: ComponentFixture<AppHeader>;
  let host: HTMLElement;

  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  const menuTrigger = () =>
    host.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement | null;

  const menu = () => host.querySelector('[role="menu"]') as HTMLElement | null;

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
      providers: [
        provideRouter([
          { path: '', component: DummyRoute },
          { path: 'settings/api-keys', component: DummyRoute },
          { path: 'other', component: DummyRoute },
        ]),
        { provide: AuthService, useValue: auth },
        {
          provide: ExportApi,
          useValue: { downloadBackup: vi.fn(), saveBlob: vi.fn() },
        },
      ],
    }).compileComponents();
  });

  it('shows brand, user menu trigger, and logout without standalone API Keys link', async () => {
    await render();
    const homeLink = host.querySelector('a[href="/"]');
    const logo = homeLink?.querySelector('img[src="horizon-logo.png"]');
    expect(logo).toBeTruthy();
    expect(logo?.getAttribute('aria-hidden')).toBe('true');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(homeLink?.textContent?.trim()).toBe('Horizon');

    const trigger = menuTrigger();
    expect(trigger).toBeTruthy();
    expect(trigger?.textContent?.trim()).toBe('alice');
    expect(trigger?.getAttribute('aria-label')).toBe('Menu użytkownika alice');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(menu()).toBeNull();
    expect(host.querySelector('a[href="/settings/api-keys"]')).toBeNull();
    expect(button('Wyloguj')).toBeTruthy();
  });

  it('shows no user menu trigger when there is no user', async () => {
    user.set(null);
    await render();
    expect(menuTrigger()).toBeNull();
    expect(button('Wyloguj')).toBeTruthy();
  });

  it('opens dropdown on trigger click and navigates & closes when API Keys is clicked', async () => {
    const router = TestBed.inject(Router);
    await render();

    menuTrigger()!.click();
    await fixture.whenStable();

    expect(menuTrigger()?.getAttribute('aria-expanded')).toBe('true');
    const dropdown = menu();
    expect(dropdown).toBeTruthy();

    const apiKeysItem = dropdown?.querySelector(
      'a[role="menuitem"][href="/settings/api-keys"]',
    ) as HTMLAnchorElement | null;
    expect(apiKeysItem?.textContent?.trim()).toBe('Klucze API');

    apiKeysItem!.click();
    await fixture.whenStable();

    expect(router.url).toBe('/settings/api-keys');
    expect(menu()).toBeNull();
    expect(menuTrigger()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes dropdown when clicking outside the menu', async () => {
    await render();
    menuTrigger()!.click();
    await fixture.whenStable();
    expect(menu()).toBeTruthy();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await fixture.whenStable();

    expect(menu()).toBeNull();
    expect(menuTrigger()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes dropdown on Escape and returns focus to the trigger', async () => {
    await render();
    const trigger = menuTrigger()!;
    trigger.click();
    await fixture.whenStable();
    expect(menu()).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(menu()).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('closes dropdown on route navigation', async () => {
    const router = TestBed.inject(Router);
    await render();
    menuTrigger()!.click();
    await fixture.whenStable();
    expect(menu()).toBeTruthy();

    await router.navigateByUrl('/other');
    await fixture.whenStable();

    expect(menu()).toBeNull();
  });

  it('highlights API Keys item when currently on /settings/api-keys', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/settings/api-keys');
    await render();

    menuTrigger()!.click();
    await fixture.whenStable();

    const apiKeysItem = menu()?.querySelector('a[role="menuitem"][href="/settings/api-keys"]');
    expect(apiKeysItem?.classList.contains('bg-base-200')).toBe(true);
  });

  it('shows Eksportuj dane directly below Klucze API and opens the export dialog', async () => {
    await render();
    const trigger = menuTrigger()!;
    trigger.click();
    await fixture.whenStable();

    const items = Array.from(menu()?.querySelectorAll('[role="menuitem"]') ?? []).map((el) =>
      el.textContent?.trim(),
    );
    expect(items).toEqual(['Klucze API', 'Eksportuj dane']);

    const exportBtn = menu()?.querySelector(
      'button[role="menuitem"]',
    ) as HTMLButtonElement | null;
    exportBtn!.click();
    await fixture.whenStable();

    expect(menu()).toBeNull();
    expect(host.querySelector('app-export-data-dialog')).toBeTruthy();

    button('Anuluj').click();
    await fixture.whenStable();

    expect(host.querySelector('app-export-data-dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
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
