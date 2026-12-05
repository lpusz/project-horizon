import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { AuthService } from '../../core/auth/auth.service';
import { DocumentsApi } from '../documents/data/documents.api';
import { StatisticsApi } from '../statistics/data/statistics.api';
import { TimelineApi } from '../timeline/data/timeline.api';
import { ApplicationDrawerStore } from './data/application-drawer.store';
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

const fullDetails = {
  id: '1',
  company: 'Acme Corp',
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
  status: 'in_progress',
  engagement: 'high',
  positionCategory: null,
  salary: null,
  employmentTypes: [],
  workModes: [],
  jobUrl: null,
  jobDescription: '',
  notes: '',
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-01-05T10:00:00.000Z',
  history: [],
  links: [],
  files: [],
};

describe('ApplicationsPage', () => {
  const user = signal<{ username: string } | null>({ username: 'alice' });
  const auth = { logout: vi.fn(), user };
  const api = { list: vi.fn(), remove: vi.fn(), get: vi.fn() };
  const statsApi = { get: vi.fn() };
  const timelineApi = { get: vi.fn() };
  const documentsApi = { list: vi.fn(), fileUrl: vi.fn() };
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
    statsApi.get.mockReset().mockReturnValue(
      of({
        currentState: {
          total: 0,
          byStatus: [],
          activity: { last7Days: 0, last30Days: 0, noResponseOver14Days: 0 },
          byPositionCategory: {
            manager: { count: 0, percentage: 0 },
            employee: { count: 0, percentage: 0 },
            unspecified: { count: 0, percentage: 0 },
          },
        },
        effectiveness: {
          reachedProcess: { count: 0, percentage: 0 },
          rejected: { count: 0, percentage: 0 },
          noResponse: { count: 0, percentage: 0 },
          byEngagement: [],
        },
      }),
    );
    timelineApi.get.mockReset().mockReturnValue(of({ items: [], totalApplications: 0 }));
    documentsApi.list.mockReset().mockReturnValue(of({ items: [], totalCount: 0 }));
    documentsApi.fileUrl
      .mockReset()
      .mockImplementation(
        (appId: string, fileId: string, inline: boolean) =>
          `/api/applications/${appId}/files/${fileId}${inline ? '?disposition=inline' : ''}`,
      );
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
        { provide: StatisticsApi, useValue: statsApi },
        { provide: TimelineApi, useValue: timelineApi },
        { provide: DocumentsApi, useValue: documentsApi },
      ],
    }).compileComponents();
  });

  it('shows tabs in order [Statystyki, Lista, Oś czasu, Dokumenty] with Lista active by default, and switches views cleanly', async () => {
    await render();
    const tabs = Array.from(host.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];
    expect(tabs).toHaveLength(4);
    expect(tabs[0]?.textContent).toContain('Statystyki');
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('false');
    expect(tabs[1]?.textContent).toContain('Lista');
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
    expect(tabs[2]?.textContent).toContain('Oś czasu');
    expect(tabs[2]?.getAttribute('aria-selected')).toBe('false');
    expect(tabs[3]?.textContent).toContain('Dokumenty');
    expect(tabs[3]?.getAttribute('aria-selected')).toBe('false');
    expect(text()).toContain('Nie masz jeszcze żadnych aplikacji');
    expect(button('Dodaj pierwszą aplikację')).toBeTruthy();

    // Switch to Statystyki
    tabs[0]?.click();
    await fixture.whenStable();
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false');
    expect(statsApi.get).toHaveBeenCalledOnce();
    expect(text()).toContain('Brak danych do wyświetlenia statystyk');

    // Switch to Oś czasu
    tabs[2]?.click();
    await fixture.whenStable();
    expect(tabs[2]?.getAttribute('aria-selected')).toBe('true');
    expect(timelineApi.get).toHaveBeenCalledOnce();
    expect(text()).toContain('Brak aplikacji na osi czasu');

    // Switch to Dokumenty
    tabs[3]?.click();
    await fixture.whenStable();
    expect(tabs[3]?.getAttribute('aria-selected')).toBe('true');
    expect(documentsApi.list).toHaveBeenCalledOnce();
    expect(text()).toContain('Nie masz jeszcze żadnych dokumentów');

    // Switch back to Lista
    tabs[1]?.click();
    await fixture.whenStable();
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('true');
    expect(text()).toContain('Nie masz jeszcze żadnych aplikacji');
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

  it('clears the search from the toolbar clear button and Escape key', async () => {
    api.list.mockReturnValue(of([row('1', 'Acme Corp', 'Backend Developer')]));
    await render();
    const input = host.querySelector('input[type="search"]') as HTMLInputElement;
    const clearButton = () =>
      host.querySelector('button[aria-label="Wyczyść wyszukiwanie"]') as HTMLButtonElement | null;

    expect(clearButton()).toBeNull();

    input.value = 'Acme';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(clearButton()).toBeTruthy();

    clearButton()?.click();
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(clearButton()).toBeNull();
    expect(api.list).toHaveBeenLastCalledWith({
      q: '',
      sort: 'appliedOn',
      order: 'desc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });

    input.value = 'Beta';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(clearButton()).toBeTruthy();

    api.list.mockClear();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(clearButton()).toBeNull();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenCalledWith({
      q: '',
      sort: 'appliedOn',
      order: 'desc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });

    api.list.mockClear();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    await fixture.whenStable();
    expect(api.list).not.toHaveBeenCalled();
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

  describe('refreshing', () => {
    const refreshButton = () =>
      host.querySelector('button[aria-label="Odśwież listę"]') as HTMLButtonElement;

    beforeEach(() => {
      api.list.mockReturnValue(of([row('1', 'Acme Corp', 'Backend Developer')]));
    });

    it('places the refresh button immediately after the search input in the left toolbar group', async () => {
      await render();
      const searchLabel = host
        .querySelector('app-list-toolbar input[type="search"]')
        ?.closest('label');
      const leftGroup = searchLabel?.parentElement;
      expect(leftGroup).toBeTruthy();
      expect(searchLabel?.nextElementSibling).toBe(refreshButton());

      const toolbarChildren = Array.from(
        host.querySelector('app-list-toolbar > div')?.children ?? [],
      );
      expect(toolbarChildren).toHaveLength(2);
      expect(toolbarChildren[0]).toBe(leftGroup);
      const rightGroup = toolbarChildren[1];
      expect(rightGroup?.querySelector('select')).toBeTruthy();
      expect(rightGroup?.textContent).toContain('Dodaj aplikację');
      expect(rightGroup?.contains(refreshButton())).toBe(false);
    });

    it('the refresh button reloads, spins and is disabled while refreshing', async () => {
      await render();
      expect(refreshButton().title).toBe('Odśwież listę');
      const pending = new Subject<ApplicationSummary[]>();
      api.list.mockReturnValue(pending);
      api.list.mockClear();
      refreshButton().click();
      await fixture.whenStable();
      expect(api.list).toHaveBeenCalledTimes(1);
      expect(refreshButton().disabled).toBe(true);
      expect(refreshButton().querySelector('svg')?.classList).toContain('animate-spin');
      expect(host.querySelector('.skeleton')).toBeNull();
      expect(text()).toContain('Backend Developer');

      pending.next([row('2', 'Globex', 'Data Engineer')]);
      pending.complete();
      await fixture.whenStable();
      expect(refreshButton().disabled).toBe(false);
      expect(text()).toContain('Data Engineer');
    });

    it('a failed refresh keeps the rows and shows a warning', async () => {
      await render();
      api.list.mockReturnValue(throwError(() => new Error('down')));
      refreshButton().click();
      await fixture.whenStable();
      expect(text()).toContain('Nie udało się odświeżyć listy. Spróbuj ponownie.');
      expect(text()).toContain('Backend Developer');
      expect(host.querySelector('.skeleton')).toBeNull();
      expect(refreshButton().disabled).toBe(false);
    });

    it('the warning can be dismissed', async () => {
      await render();
      api.list.mockReturnValue(throwError(() => new Error('down')));
      refreshButton().click();
      await fixture.whenStable();
      host.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
      await fixture.whenStable();
      expect(text()).not.toContain('Nie udało się odświeżyć listy.');
      expect(text()).toContain('Backend Developer');
    });

    it('refreshes the open drawer details in view mode', async () => {
      api.get.mockReturnValue(of(fullDetails));
      await render();
      const drawer = fixture.debugElement.injector.get(ApplicationDrawerStore);
      drawer.openView('1');
      await fixture.whenStable();
      api.get.mockClear();
      refreshButton().click();
      await fixture.whenStable();
      expect(api.get).toHaveBeenCalledWith('1');
    });

    it('with the drawer in edit mode keeps the typed value', async () => {
      api.get.mockReturnValue(of(fullDetails));
      await render();
      const drawer = fixture.debugElement.injector.get(ApplicationDrawerStore);
      drawer.openEdit('1');
      await fixture.whenStable();
      const company = host.querySelector('#company') as HTMLInputElement;
      company.value = 'Typed Inc';
      company.dispatchEvent(new Event('input'));
      api.get.mockClear();

      refreshButton().click();
      await fixture.whenStable();

      expect(api.get).not.toHaveBeenCalled();
      expect(drawer.mode()).toBe('edit');
      expect((host.querySelector('#company') as HTMLInputElement).value).toBe('Typed Inc');
    });
  });
});
