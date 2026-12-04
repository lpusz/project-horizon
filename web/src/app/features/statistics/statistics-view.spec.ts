import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { StatisticsApi } from './data/statistics.api';
import { ApplicationStats } from './data/statistics.types';
import { StatisticsView } from './statistics-view';

const EMPTY_STATS: ApplicationStats = {
  currentState: {
    total: 0,
    byStatus: [
      { status: 'no_response', count: 0, percentage: 0 },
      { status: 'in_progress', count: 0, percentage: 0 },
      { status: 'offer', count: 0, percentage: 0 },
      { status: 'rejected', count: 0, percentage: 0 },
      { status: 'closed', count: 0, percentage: 0 },
    ],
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
    byEngagement: [
      { engagement: 'high', total: 0, reachedProcessCount: 0, conversionRate: 0 },
      { engagement: 'medium', total: 0, reachedProcessCount: 0, conversionRate: 0 },
      { engagement: 'low', total: 0, reachedProcessCount: 0, conversionRate: 0 },
    ],
  },
};

const SAMPLE_STATS: ApplicationStats = {
  currentState: {
    total: 10,
    byStatus: [
      { status: 'no_response', count: 3, percentage: 30 },
      { status: 'in_progress', count: 2, percentage: 20 },
      { status: 'offer', count: 1, percentage: 10 },
      { status: 'rejected', count: 3, percentage: 30 },
      { status: 'closed', count: 1, percentage: 10 },
    ],
    activity: { last7Days: 2, last30Days: 6, noResponseOver14Days: 1 },
    byPositionCategory: {
      manager: { count: 4, percentage: 40 },
      employee: { count: 5, percentage: 50 },
      unspecified: { count: 1, percentage: 10 },
    },
  },
  effectiveness: {
    reachedProcess: { count: 5, percentage: 50 },
    rejected: { count: 3, percentage: 30 },
    noResponse: { count: 3, percentage: 30 },
    byEngagement: [
      { engagement: 'high', total: 4, reachedProcessCount: 3, conversionRate: 75 },
      { engagement: 'medium', total: 4, reachedProcessCount: 2, conversionRate: 50 },
      { engagement: 'low', total: 2, reachedProcessCount: 0, conversionRate: 0 },
    ],
  },
};

describe('StatisticsView', () => {
  const api = { get: vi.fn() };
  let fixture: ComponentFixture<StatisticsView>;
  let host: HTMLElement;

  const text = () => host.textContent ?? '';
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  const render = async () => {
    fixture = TestBed.createComponent(StatisticsView);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    api.get.mockReset().mockReturnValue(of(SAMPLE_STATS));
    await TestBed.configureTestingModule({
      imports: [
        StatisticsView,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [{ provide: StatisticsApi, useValue: api }],
    }).compileComponents();
  });

  it('shows a loading skeleton while statistics are being fetched', async () => {
    const pending = new Subject<ApplicationStats>();
    api.get.mockReturnValue(pending);
    await render();

    expect(host.querySelector('[aria-busy="true"]')).toBeTruthy();
    expect(text()).toContain('Ładowanie statystyk');

    pending.next(SAMPLE_STATS);
    pending.complete();
    await fixture.whenStable();
    expect(host.querySelector('[aria-busy="true"]')).toBeNull();
    expect(text()).toContain('Aktualny stan (As-Is)');
  });

  it('renders both segments with counts, percentages, and engagement conversion', async () => {
    await render();

    expect(text()).toContain('Aktualny stan (As-Is)');
    expect(text()).toContain('Skuteczność procesów');
    expect(text()).toContain('Wszystkie aplikacje');
    expect(text()).toContain('Brak odpowiedzi > 14 dni');
    expect(text()).toContain('Manager');
    expect(text()).toContain('Pracownik');
    expect(text()).toContain('Nieokreślone');
    expect(text()).toContain('Dotarło do procesu');
    expect(text()).toContain('5 z 10 aplikacji');
    expect(text()).toContain('75%');
    expect(text()).toContain('Wysokie');
    expect(text()).toContain('Średnie');
    expect(text()).toContain('Niskie');
  });

  it('shows an empty state when the user has zero applications and emits actions', async () => {
    api.get.mockReturnValue(of(EMPTY_STATS));
    await render();

    expect(text()).toContain('Brak danych do wyświetlenia statystyk');
    const addSpy = vi.fn();
    const listSpy = vi.fn();
    fixture.componentInstance.addApplication.subscribe(addSpy);
    fixture.componentInstance.switchToList.subscribe(listSpy);

    button('Dodaj pierwszą aplikację').click();
    button('Przejdź do listy').click();
    expect(addSpy).toHaveBeenCalledOnce();
    expect(listSpy).toHaveBeenCalledOnce();
  });

  it('shows an error state and retries when clicking Spróbuj ponownie', async () => {
    api.get.mockReturnValueOnce(throwError(() => new Error('Network error')));
    await render();

    expect(host.querySelector('[role="alert"]')).toBeTruthy();
    expect(text()).toContain('Nie udało się pobrać statystyk');

    api.get.mockReturnValueOnce(of(SAMPLE_STATS));
    button('Spróbuj ponownie').click();
    await fixture.whenStable();

    expect(text()).toContain('Aktualny stan (As-Is)');
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
