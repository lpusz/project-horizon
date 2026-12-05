import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoDirective } from '@jsverse/transloco';
import { Subscription } from 'rxjs';
import { SortOrder } from '../applications/data/applications.types';
import { FilterMenu } from '../../shared/ui/filter-menu';
import { SortControl, SortOption } from '../../shared/ui/sort-control';
import { DocumentsApi } from './data/documents.api';
import { DocumentSortField, DocumentTypeFilter, UserDocument } from './data/documents.types';
import { DocumentCard } from './ui/document-card';

type ViewState = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 250;
const DOCUMENT_SORT_FIELDS: readonly DocumentSortField[] = ['uploadedAt', 'appliedOn'];

// Standalone, self-contained documents grid view: fetches its own data and can move
// to a dedicated route or sidebar without coupling to ApplicationsPage or ApplicationsStore.
@Component({
  selector: 'app-documents-view',
  imports: [TranslocoDirective, DocumentCard, SortControl, FilterMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './documents-view.html',
})
export class DocumentsView {
  private readonly api = inject(DocumentsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly refreshTrigger = input(0);
  readonly openApplication = output<string>();
  readonly switchToList = output<void>();

  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly typeFilters: readonly DocumentTypeFilter[] = ['pdf', 'image', 'document'];

  protected readonly state = signal<ViewState>('loading');
  protected readonly items = signal<UserDocument[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly searchInput = signal('');
  protected readonly appliedQuery = signal('');
  protected readonly selectedTypes = signal<DocumentTypeFilter[]>([]);
  protected readonly sortField = signal<DocumentSortField>('uploadedAt');
  protected readonly sortOrder = signal<SortOrder>('desc');

  protected readonly activeFilterCount = computed(() => this.selectedTypes().length);
  protected readonly isEmpty = computed(() => this.state() === 'ready' && this.totalCount() === 0);
  protected readonly hasNoResults = computed(
    () => this.state() === 'ready' && this.totalCount() > 0 && this.items().length === 0,
  );

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private activeRequest: Subscription | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.activeRequest?.unsubscribe();
    });

    effect(() => {
      this.refreshTrigger();
      const q = this.appliedQuery();
      const types = this.selectedTypes();
      const sort = this.sortField();
      const order = this.sortOrder();
      untracked(() => this.load(q, types, sort, order));
    });
  }

  reload(): void {
    this.load(this.appliedQuery(), this.selectedTypes(), this.sortField(), this.sortOrder());
  }

  protected sortOptions(translate: (key: string) => string): SortOption[] {
    return DOCUMENT_SORT_FIELDS.map((field) => ({
      value: field,
      label: translate(`documents.sort.${field}`),
    }));
  }

  protected onSearchInput(value: string): void {
    this.searchInput.set(value);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.appliedQuery.set(value);
    }, SEARCH_DEBOUNCE_MS);
  }

  protected clearSearch(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.searchInput.set('');
    this.appliedQuery.set('');
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.searchInput()) {
      event.preventDefault();
      this.clearSearch();
    }
  }

  protected toggleTypeFilter(type: DocumentTypeFilter): void {
    this.selectedTypes.update((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
    );
  }

  protected clearTypeFilters(): void {
    this.selectedTypes.set([]);
  }

  protected setSortField(value: string): void {
    if (value === 'uploadedAt' || value === 'appliedOn') {
      this.sortField.set(value);
    }
  }

  protected toggleSortOrder(): void {
    this.sortOrder.update((order) => (order === 'desc' ? 'asc' : 'desc'));
  }

  protected resetFilters(): void {
    this.clearSearch();
    this.clearTypeFilters();
  }

  private load(
    q: string,
    types: readonly DocumentTypeFilter[],
    sort: DocumentSortField,
    order: SortOrder,
  ): void {
    this.activeRequest?.unsubscribe();
    this.state.set('loading');
    this.activeRequest = this.api
      .list({
        q: q.trim() || undefined,
        types,
        sort,
        order,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.totalCount.set(response.totalCount);
          this.state.set('ready');
        },
        error: () => {
          this.state.set('error');
        },
      });
  }
}
