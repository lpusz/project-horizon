import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import pl from '../../../../public/i18n/pl.json';
import { StatusPage } from './status-page';
import { CheckState, StatusService } from './status.service';

function createFake() {
  const backend = signal<CheckState>('checking');
  const database = signal<CheckState>('checking');
  return {
    backend,
    database,
    isChecking: computed(() => backend() === 'checking' || database() === 'checking'),
    refresh: vi.fn(),
  };
}

describe('StatusPage', () => {
  let fake: ReturnType<typeof createFake>;
  let fixture: ComponentFixture<StatusPage>;
  let host: HTMLElement;

  const row = (name: string) =>
    Array.from(host.querySelector(`[data-testid="${name}"]`)?.children ?? [])
      .map((child) => child.textContent?.trim())
      .join(' ');
  const button = () => host.querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    fake = createFake();
    await TestBed.configureTestingModule({
      imports: [
        StatusPage,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
    })
      .overrideComponent(StatusPage, {
        set: { providers: [{ provide: StatusService, useValue: fake }] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(StatusPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('calls refresh() once on init', () => {
    expect(fake.refresh).toHaveBeenCalledTimes(1);
  });

  it('shows the app title and Frontend as Działa immediately', () => {
    expect(host.querySelector('h1')?.textContent).toContain('Horizon – Personal Career CRM');
    expect(row('frontend')).toBe('Frontend Działa');
  });

  it('shows Sprawdzanie... and a disabled refresh button while checking', () => {
    expect(row('backend')).toBe('Backend Sprawdzanie...');
    expect(row('database')).toBe('Baza danych Sprawdzanie...');
    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Odśwież status');
  });

  it('shows Działa or Błąd połączenia per service and enables the button', async () => {
    fake.backend.set('ok');
    fake.database.set('error');
    await fixture.whenStable();

    expect(row('backend')).toBe('Backend Działa');
    expect(row('database')).toBe('Baza danych Błąd połączenia');
    expect(button().disabled).toBe(false);
  });

  it('calls refresh() when "Odśwież status" is clicked', async () => {
    fake.backend.set('ok');
    fake.database.set('ok');
    await fixture.whenStable();

    button().click();

    expect(fake.refresh).toHaveBeenCalledTimes(2);
  });
});
