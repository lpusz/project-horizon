import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';
import { ApplicationsApi } from './applications.api';
import {
  ApplicationFilters,
  ApplicationStatus,
  ApplicationSummary,
  AppliedPeriod,
  Engagement,
  ListParams,
  SortField,
  SortOrder,
} from './applications.types';

export type ListState = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 250;
const EMPTY_FILTERS: ApplicationFilters = {
  status: [],
  engagement: [],
  appliedPeriod: 'all',
};

type Loaded =
  | { ok: true; items: ApplicationSummary[]; q: string; params: ListParams }
  | { ok: false; params: ListParams };

// Owns the list, its search and sort. It knows nothing about how the list is drawn, so a
// board view can use the same store.
@Injectable()
export class ApplicationsStore {
  private readonly api = inject(ApplicationsApi);

  private readonly queryText = signal('');
  private readonly sortState = signal<{ field: SortField; order: SortOrder }>({
    field: 'appliedOn',
    order: 'desc',
  });
  private readonly filterState = signal<ApplicationFilters>(EMPTY_FILTERS);
  private readonly itemList = signal<ApplicationSummary[]>([]);
  private readonly listState = signal<ListState>('loading');
  private readonly loadedQuery = signal('');
  private readonly loadedHasFilters = signal(false);
  private loadedParams: ListParams | null = null;
  private readonly refreshingState = signal(false);
  private readonly refreshFailedState = signal(false);

  private readonly typing = new Subject<void>();
  private readonly requests = new Subject<ListParams>();

  readonly query = this.queryText.asReadonly();
  readonly sort = this.sortState.asReadonly();
  readonly filters = this.filterState.asReadonly();
  readonly activeFilterCount = computed(() => {
    const f = this.filterState();
    return f.status.length + f.engagement.length + (f.appliedPeriod !== 'all' ? 1 : 0);
  });
  readonly items = this.itemList.asReadonly();
  readonly state = this.listState.asReadonly();
  readonly refreshing = this.refreshingState.asReadonly();
  readonly refreshFailed = this.refreshFailedState.asReadonly();

  // Judged by the phrase and filters the shown list was loaded with, not pending input.
  readonly isEmpty = computed(
    () =>
      this.listState() === 'ready' &&
      this.itemList().length === 0 &&
      !this.loadedQuery().trim() &&
      !this.loadedHasFilters(),
  );
  readonly hasNoResults = computed(
    () =>
      this.listState() === 'ready' &&
      this.itemList().length === 0 &&
      (!!this.loadedQuery().trim() || this.loadedHasFilters()),
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.requests
      .pipe(
        // A newer request cancels the one in flight, so a slow answer never overwrites a newer one.
        switchMap((params) => this.load(params)),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((result) => {
        // switchMap drops superseded requests, so any result that arrives is the latest one.
        this.refreshingState.set(false);
        if (!result.ok) {
          // Rows stay only when the failed request asked for what is already shown (a plain
          // refresh); a changed search or sort would leave rows that do not match the toolbar.
          const keepRows =
            this.listState() === 'ready' &&
            this.itemList().length > 0 &&
            this.sameParams(result.params, this.loadedParams);
          if (keepRows) this.refreshFailedState.set(true);
          else this.listState.set('error');
          return;
        }
        this.refreshFailedState.set(false);
        this.itemList.set(result.items);
        this.loadedQuery.set(result.q);
        this.loadedHasFilters.set(
          result.params.status.length > 0 ||
            result.params.engagement.length > 0 ||
            result.params.appliedPeriod !== 'all',
        );
        this.loadedParams = result.params;
        this.listState.set('ready');
      });
    this.typing
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), takeUntilDestroyed(destroyRef))
      .subscribe(() => this.reload());
    this.reload();
  }

  setQuery(query: string): void {
    this.queryText.set(query);
    this.typing.next();
  }

  clearQuery(): void {
    this.queryText.set('');
    this.reload();
  }

  setSort(field: SortField): void {
    this.sortState.update((current) => ({ ...current, field }));
    this.reload();
  }

  toggleOrder(): void {
    this.sortState.update((current) => ({
      ...current,
      order: current.order === 'asc' ? 'desc' : 'asc',
    }));
    this.reload();
  }

  toggleStatusFilter(status: ApplicationStatus): void {
    this.filterState.update((current) => ({
      ...current,
      status: current.status.includes(status)
        ? current.status.filter((s) => s !== status)
        : [...current.status, status],
    }));
    this.reload();
  }

  toggleEngagementFilter(engagement: Engagement): void {
    this.filterState.update((current) => ({
      ...current,
      engagement: current.engagement.includes(engagement)
        ? current.engagement.filter((e) => e !== engagement)
        : [...current.engagement, engagement],
    }));
    this.reload();
  }

  setAppliedPeriod(appliedPeriod: AppliedPeriod): void {
    this.filterState.update((current) => ({ ...current, appliedPeriod }));
    this.reload();
  }

  clearFilters(): void {
    this.filterState.set(EMPTY_FILTERS);
    this.reload();
  }

  resetSearchAndFilters(): void {
    this.queryText.set('');
    this.filterState.set(EMPTY_FILTERS);
    this.reload();
  }

  dismissRefreshError(): void {
    this.refreshFailedState.set(false);
  }

  reload(): void {
    this.refreshFailedState.set(false);
    // Keep showing the current rows while refreshing; only a first load or a retry shows loading.
    if (this.listState() === 'error') this.listState.set('loading');
    const filters = this.filterState();
    this.requests.next({
      q: this.queryText(),
      sort: this.sortState().field,
      order: this.sortState().order,
      status: filters.status,
      engagement: filters.engagement,
      appliedPeriod: filters.appliedPeriod,
    });
  }

  refresh(): void {
    if (this.refreshingState()) return;
    this.refreshingState.set(true);
    this.reload();
  }

  remove(id: string): Observable<void> {
    return this.api.remove(id).pipe(
      tap(() => {
        // Dropped locally so a failed reload cannot leave the deleted row on screen.
        this.itemList.update((items) => items.filter((item) => item.id !== id));
        this.reload();
      }),
    );
  }

  private load(params: ListParams) {
    return this.api.list(params).pipe(
      map((items): Loaded => ({ ok: true, items, q: params.q, params })),
      catchError(() => of<Loaded>({ ok: false, params })),
    );
  }

  private sameParams(a: ListParams, b: ListParams | null): boolean {
    return (
      !!b &&
      a.q === b.q &&
      a.sort === b.sort &&
      a.order === b.order &&
      a.appliedPeriod === b.appliedPeriod &&
      a.status.length === b.status.length &&
      a.status.every((s, i) => s === b.status[i]) &&
      a.engagement.length === b.engagement.length &&
      a.engagement.every((e, i) => e === b.engagement[i])
    );
  }
}
