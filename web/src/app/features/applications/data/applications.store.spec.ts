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
    expect(api.list).toHaveBeenCalledWith({
      q: '',
      sort: 'appliedOn',
      order: 'desc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });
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
    expect(api.list).toHaveBeenCalledWith({
      q: 'acm',
      sort: 'appliedOn',
      order: 'desc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });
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
    expect(api.list).toHaveBeenLastCalledWith({
      q: '',
      sort: 'company',
      order: 'desc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });
    store.toggleOrder();
    expect(api.list).toHaveBeenLastCalledWith({
      q: '',
      sort: 'company',
      order: 'asc',
      status: [],
      engagement: [],
      appliedPeriod: 'all',
    });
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

  describe('refresh', () => {
    it('keeps the current rows and state ready while loading', () => {
      create();
      const pending = new Subject<ApplicationSummary[]>();
      api.list.mockReturnValueOnce(pending);
      store.refresh();
      expect(store.refreshing()).toBe(true);
      expect(store.state()).toBe('ready');
      expect(store.items()[0]?.company).toBe('Acme Corp');
      pending.next([row('2', 'Globex')]);
      pending.complete();
      expect(store.refreshing()).toBe(false);
      expect(store.state()).toBe('ready');
      expect(store.items()[0]?.company).toBe('Globex');
    });

    it('keeps query and sort', () => {
      create();
      store.setSort('company');
      store.toggleOrder();
      store.clearQuery();
      store.setQuery('acm');
      vi.advanceTimersByTime(250);
      store.refresh();
      expect(api.list).toHaveBeenLastCalledWith({
        q: 'acm',
        sort: 'company',
        order: 'asc',
        status: [],
        engagement: [],
        appliedPeriod: 'all',
      });
      expect(store.query()).toBe('acm');
      expect(store.sort()).toEqual({ field: 'company', order: 'asc' });
    });

    it('a second click while refreshing sends no second request', () => {
      create();
      api.list.mockReturnValueOnce(new Subject<ApplicationSummary[]>());
      api.list.mockClear();
      store.refresh();
      store.refresh();
      expect(api.list).toHaveBeenCalledTimes(1);
    });

    it('refreshing returns to false after an error', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.refresh();
      expect(store.refreshing()).toBe(false);
    });

    it('refreshing clears when a newer request supersedes the refresh', () => {
      create();
      api.list.mockReturnValueOnce(new Subject<ApplicationSummary[]>());
      store.refresh();
      expect(store.refreshing()).toBe(true);
      api.list.mockReturnValueOnce(of([row('3', 'Initech')]));
      store.setSort('company');
      expect(store.refreshing()).toBe(false);
      expect(store.items()[0]?.company).toBe('Initech');
    });

    it('a refresh during an in-flight search does not stay stuck', () => {
      create();
      api.list.mockReturnValueOnce(new Subject<ApplicationSummary[]>());
      store.setSort('company');
      api.list.mockReturnValueOnce(of([row('4', 'Hooli')]));
      store.refresh();
      expect(store.refreshing()).toBe(false);
    });
  });

  describe('failed reload with rows on screen', () => {
    it('keeps items and state ready, flags refreshFailed, and refreshing clears', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.refresh();
      expect(store.state()).toBe('ready');
      expect(store.items()).toHaveLength(1);
      expect(store.refreshFailed()).toBe(true);
      expect(store.refreshing()).toBe(false);
    });

    it('a failed sort change shows the error view, not rows in the old order', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.setSort('company');
      expect(store.state()).toBe('error');
      expect(store.refreshFailed()).toBe(false);
    });

    it('a failed search shows the error view, not rows that do not match', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.setQuery('zzz');
      vi.advanceTimersByTime(250);
      expect(store.state()).toBe('error');
      expect(store.refreshFailed()).toBe(false);
    });

    it('a failed refresh of an empty list shows the error view', () => {
      api.list.mockReturnValue(of([]));
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.refresh();
      expect(store.state()).toBe('error');
    });

    it('a failed reload after a removal does not bring the deleted row back', () => {
      api.list.mockReturnValue(of([row('1', 'Acme Corp'), row('2', 'Globex')]));
      api.remove.mockReturnValue(of(undefined));
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.remove('1').subscribe();
      expect(store.items().map((item) => item.id)).toEqual(['2']);
    });

    it('a first-load failure still shows the error view', () => {
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      create();
      expect(store.state()).toBe('error');
      expect(store.refreshFailed()).toBe(false);
    });

    it('the next successful refresh clears the flag', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.refresh();
      store.refresh();
      expect(store.refreshFailed()).toBe(false);
    });

    it('can be dismissed', () => {
      create();
      api.list.mockReturnValueOnce(throwError(() => new Error('down')));
      store.refresh();
      store.dismissRefreshError();
      expect(store.refreshFailed()).toBe(false);
    });
  });
});
