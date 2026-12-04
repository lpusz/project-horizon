import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, map, of, switchMap, tap } from 'rxjs';
import { ApplicationsApi } from './applications.api';
import { ApplicationSummary, ListParams, SortField, SortOrder } from './applications.types';

export type ListState = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 250;

type Loaded = { ok: true; items: ApplicationSummary[]; q: string } | { ok: false };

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
  private readonly itemList = signal<ApplicationSummary[]>([]);
  private readonly listState = signal<ListState>('loading');
  private readonly loadedQuery = signal('');
  private readonly refreshingState = signal(false);
  private readonly refreshFailedState = signal(false);

  private readonly typing = new Subject<void>();
  private readonly requests = new Subject<ListParams>();

  readonly query = this.queryText.asReadonly();
  readonly sort = this.sortState.asReadonly();
  readonly items = this.itemList.asReadonly();
  readonly state = this.listState.asReadonly();
  readonly refreshing = this.refreshingState.asReadonly();
  readonly refreshFailed = this.refreshFailedState.asReadonly();

  // Judged by the phrase the shown list was loaded with, not the one being typed.
  readonly isEmpty = computed(
    () =>
      this.listState() === 'ready' && this.itemList().length === 0 && !this.loadedQuery().trim(),
  );
  readonly hasNoResults = computed(
    () =>
      this.listState() === 'ready' && this.itemList().length === 0 && !!this.loadedQuery().trim(),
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
          // Rows already on screen stay; the full error view is only for when there is nothing to show.
          if (this.listState() === 'ready') this.refreshFailedState.set(true);
          else this.listState.set('error');
          return;
        }
        this.refreshFailedState.set(false);
        this.itemList.set(result.items);
        this.loadedQuery.set(result.q);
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

  dismissRefreshError(): void {
    this.refreshFailedState.set(false);
  }

  reload(): void {
    this.refreshFailedState.set(false);
    // Keep showing the current rows while refreshing; only a first load or a retry shows loading.
    if (this.listState() === 'error') this.listState.set('loading');
    this.requests.next({
      q: this.queryText(),
      sort: this.sortState().field,
      order: this.sortState().order,
    });
  }

  refresh(): void {
    if (this.refreshingState()) return;
    this.refreshingState.set(true);
    this.reload();
  }

  remove(id: string): Observable<void> {
    return this.api.remove(id).pipe(tap(() => this.reload()));
  }

  private load(params: ListParams) {
    return this.api.list(params).pipe(
      map((items): Loaded => ({ ok: true, items, q: params.q })),
      catchError(() => of<Loaded>({ ok: false })),
    );
  }
}
