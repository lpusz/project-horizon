import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { ApiKeysApi } from './data/api-keys.api';
import { ApiKeySummary } from './data/api-keys.types';
import { ApiKeysPage } from './api-keys-page';

const key = (id: string, name: string, lastUsedAt: string | null = null): ApiKeySummary => ({
  id,
  name,
  prefix: 'hrz_ab12',
  createdAt: '2026-01-05T10:00:00.000Z',
  lastUsedAt,
});

const FULL_KEY = 'hrz_ab12SECRETSECRETSECRET';

describe('ApiKeysPage', () => {
  const api = { list: vi.fn(), create: vi.fn(), revoke: vi.fn() };
  const writeText = vi.fn();
  let fixture: ComponentFixture<ApiKeysPage>;
  let host: HTMLElement;

  const text = () => host.textContent ?? '';
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  const render = async () => {
    fixture = TestBed.createComponent(ApiKeysPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  const generate = async (name = 'laptop') => {
    button('Wygeneruj nowy klucz').click();
    await fixture.whenStable();
    const input = host.querySelector('input') as HTMLInputElement;
    input.value = name;
    input.dispatchEvent(new Event('input'));
    button('Generuj').click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    api.list.mockReset().mockReturnValue(of([]));
    api.create.mockReset().mockReturnValue(of({ key: FULL_KEY, apiKey: key('1', 'laptop') }));
    api.revoke.mockReset().mockReturnValue(of(undefined));
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await TestBed.configureTestingModule({
      imports: [
        ApiKeysPage,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn(), user: signal(null) } },
        { provide: ApiKeysApi, useValue: api },
      ],
    }).compileComponents();
  });

  it('shows the empty state when there are no keys', async () => {
    await render();
    expect(text()).toContain('Nie masz jeszcze kluczy API');
  });

  it('lists keys with the masked prefix and "Nigdy" for an unused key', async () => {
    api.list.mockReturnValue(of([key('1', 'laptop'), key('2', 'ci', '2026-02-01T10:00:00.000Z')]));
    await render();
    expect(text()).toContain('laptop');
    expect(text()).toContain('hrz_ab12…');
    expect(text()).toContain('Nigdy');
    expect(host.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('shows an error and retries', async () => {
    api.list.mockReturnValueOnce(throwError(() => new Error('x')));
    await render();
    expect(host.querySelector('[role="alert"]')).toBeTruthy();
    api.list.mockReturnValue(of([key('1', 'laptop')]));
    button('Spróbuj ponownie').click();
    await fixture.whenStable();
    expect(text()).toContain('laptop');
  });

  it('generating a key shows the full key once with Kopiuj klucz; copying writes it to the clipboard and shows Skopiowano', async () => {
    await render();
    await generate();
    expect(api.create).toHaveBeenCalledWith('laptop');
    const field = host.querySelector('input[readonly]') as HTMLInputElement;
    expect(field.value).toBe(FULL_KEY);
    button('Kopiuj klucz').click();
    await fixture.whenStable();
    expect(writeText).toHaveBeenCalledWith(FULL_KEY);
    expect(text()).toContain('Skopiowano');
    expect(text()).toContain('<YOUR_API_KEY>');
    expect(text()).toContain(`${location.origin}/api/mcp`);
  });

  it('after Gotowe the full key is no longer in the DOM and the list shows only the prefix', async () => {
    await render();
    await generate();
    api.list.mockReturnValue(of([key('1', 'laptop')]));
    button('Gotowe').click();
    await fixture.whenStable();
    const html = host.innerHTML;
    expect(html).not.toContain(FULL_KEY);
    expect(text()).toContain('hrz_ab12…');
    expect(host.querySelector('input[readonly]')).toBeNull();
  });

  it('shows the limit message on 409', async () => {
    api.create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    await render();
    await generate();
    expect(text()).toContain('Osiągnięto limit 20 kluczy');
  });

  it('requires a name', async () => {
    await render();
    button('Wygeneruj nowy klucz').click();
    await fixture.whenStable();
    button('Generuj').click();
    await fixture.whenStable();
    expect(text()).toContain('Pole jest wymagane');
    expect(api.create).not.toHaveBeenCalled();
  });

  it('Unieważnij opens the confirm dialog naming the key; cancelling keeps it; confirming calls revoke and removes the row', async () => {
    api.list.mockReturnValue(of([key('1', 'laptop'), key('2', 'ci')]));
    await render();
    button('Unieważnij').click();
    await fixture.whenStable();
    expect(text()).toContain('Unieważnić klucz?');
    expect(text()).toContain('„laptop”');
    button('Anuluj').click();
    await fixture.whenStable();
    expect(host.querySelectorAll('tbody tr').length).toBe(2);
    expect(api.revoke).not.toHaveBeenCalled();

    button('Unieważnij').click();
    await fixture.whenStable();
    const confirm = Array.from(host.querySelectorAll('.modal button')).find(
      (b) => b.textContent?.trim() === 'Unieważnij',
    ) as HTMLButtonElement;
    confirm.click();
    await fixture.whenStable();
    expect(api.revoke).toHaveBeenCalledWith('1');
    expect(host.querySelectorAll('tbody tr').length).toBe(1);
    expect(text()).not.toContain('laptop');
  });

  it('shows an error in the dialog when revoking fails', async () => {
    api.list.mockReturnValue(of([key('1', 'laptop')]));
    api.revoke.mockReturnValue(throwError(() => new Error('x')));
    await render();
    button('Unieważnij').click();
    await fixture.whenStable();
    (host.querySelector('.modal .btn-error') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(text()).toContain('Nie udało się unieważnić klucza');
    expect(host.querySelectorAll('tbody tr').length).toBe(1);
  });

  describe('copy failure', () => {
    const tryCopy = async () => {
      await render();
      await generate();
      button('Kopiuj klucz').click();
      await fixture.whenStable();
    };
    const expectManualHint = () => {
      expect(text()).toContain('skopiuj go ręcznie');
      expect(text()).not.toContain('Skopiowano');
      const field = host.querySelector('input[readonly]') as HTMLInputElement;
      expect(field.selectionStart).toBe(0);
      expect(field.selectionEnd).toBe(FULL_KEY.length);
    };

    it('shows a manual-copy hint and selects the key when clipboard is missing', async () => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
      await tryCopy();
      expectManualHint();
    });

    it('shows a manual-copy hint and selects the key when writeText rejects', async () => {
      writeText.mockRejectedValue(new Error('denied'));
      await tryCopy();
      expectManualHint();
    });
  });

  describe('cancelling while generating', () => {
    it('ignores Escape, backdrop and Anuluj until the key arrives, then shows the secret', async () => {
      const pending = new Subject<{ key: string; apiKey: ApiKeySummary }>();
      api.create.mockReturnValue(pending);
      await render();
      await generate();
      const dialog = () => host.querySelector('.modal');
      dialog()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      (host.querySelector('.modal-backdrop') as HTMLElement).click();
      button('Anuluj').click();
      await fixture.whenStable();
      expect(dialog()).toBeTruthy();
      pending.next({ key: FULL_KEY, apiKey: key('1', 'laptop') });
      pending.complete();
      await fixture.whenStable();
      expect(dialog()).toBeNull();
      expect((host.querySelector('input[readonly]') as HTMLInputElement).value).toBe(FULL_KEY);
    });
  });
});
