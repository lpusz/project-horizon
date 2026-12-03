import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ApplicationsApi } from './applications.api';
import { ApplicationsStore } from './applications.store';
import { ApplicationSummary } from './applications.types';

const row = (id: string, company: string): ApplicationSummary => ({
  id,
  company,
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
  status: 'no_response',
  engagement: 'medium',
  updatedAt: '2026-01-05T10:00:00.000Z',
});

describe('ApplicationsStore', () => {
  const api = {
    list: vi.fn<(...args: unknown[]) => Observable<ApplicationSummary[]>>(),
    remove: vi.fn(),
  };
  let store: ApplicationsStore;

  const create = () => {
    TestBed.configureTestingModule({
      providers: [ApplicationsStore, { provide: ApplicationsApi, useValue: api }],
    });
    store = TestBed.inject(ApplicationsStore);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    api.list.mockReset();
    api.list.mockReturnValue(of([row('1', 'Acme Corp')]));
  });

  afterEach(() => vi.useRealTimers());

  it('loads on creation, newest applications first', () => {
    create();
    expect(api.list).toHaveBeenCalledWith({ q: '', sort: 'appliedOn', order: 'desc' });
    expect(store.state()).toBe('ready');
    expect(store.items()).toHaveLength(1);
  });

  it('debounces typing into a single request', () => {
    create();
    api.list.mockClear();
    store.setQuery('a');
    store.setQuery('ac');
    store.setQuery('acm');
    vi.advanceTimersByTime(249);
    expect(api.list).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list).toHaveBeenCalledWith({ q: 'acm', sort: 'appliedOn', order: 'desc' });
  });

  it('tells an empty list from a search without matches', () => {
    api.list.mockReturnValue(of([]));
    create();
    expect(store.isEmpty()).toBe(true);
    expect(store.hasNoResults()).toBe(false);

    store.setQuery('zzz');
    vi.advanceTimersByTime(250);
    expect(store.isEmpty()).toBe(false);
    expect(store.hasNoResults()).toBe(true);

    store.clearQuery();
    expect(store.isEmpty()).toBe(true);
  });

  it('requests the new sort field and direction', () => {
    create();
    store.setSort('company');
    expect(api.list).toHaveBeenLastCalledWith({ q: '', sort: 'company', order: 'desc' });
    store.toggleOrder();
    expect(api.list).toHaveBeenLastCalledWith({ q: '', sort: 'company', order: 'asc' });
  });

  it('shows an error, then recovers on retry', () => {
    api.list.mockReturnValueOnce(throwError(() => new Error('down')));
    create();
    expect(store.state()).toBe('error');
    store.reload();
    expect(store.state()).toBe('ready');
    expect(store.items()).toHaveLength(1);
  });

  it('removes an application and reloads the list', () => {
    api.remove.mockReturnValue(of(undefined));
    create();
    api.list.mockClear();
    store.remove('1').subscribe();
    expect(api.remove).toHaveBeenCalledWith('1');
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows on screen while refreshing', () => {
    create();
    const pending = new Subject<ApplicationSummary[]>();
    api.list.mockReturnValueOnce(pending);
    store.reload();
    expect(store.state()).toBe('ready');
    expect(store.items()).toHaveLength(1);
    pending.next([row('2', 'Globex')]);
    expect(store.items()[0]?.company).toBe('Globex');
  });

  it('ignores a slow answer that a newer request replaced', () => {
    create();
    const slow = new Subject<ApplicationSummary[]>();
    api.list.mockReturnValueOnce(slow);
    store.setSort('company');
    api.list.mockReturnValueOnce(of([row('3', 'Initech')]));
    store.toggleOrder();
    slow.next([row('9', 'Stale')]);
    expect(store.items()[0]?.company).toBe('Initech');
  });
});
