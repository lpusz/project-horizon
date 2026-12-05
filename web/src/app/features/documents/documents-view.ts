import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoDirective } from '@jsverse/transloco';
import { Subscription } from 'rxjs';
import { DocumentsApi } from './data/documents.api';
import { DocumentSortField, DocumentTypeFilter, UserDocument } from './data/documents.types';
import { DocumentCard } from './ui/document-card';

type ViewState = 'loading' | 'ready' | 'error';

const SEARCH_DEBOUNCE_MS = 250;

// Standalone, self-contained documents grid view: fetches its own data and can move
// to a dedicated route or sidebar without coupling to ApplicationsPage or ApplicationsStore.
@Component({
  selector: 'app-documents-view',
  imports: [TranslocoDirective, DocumentCard],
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
  protected readonly typeFilters: readonly DocumentTypeFilter[] = [
    'all',
    'pdf',
    'image',
    'document',
  ];

  protected readonly state = signal<ViewState>('loading');
  protected readonly items = signal<UserDocument[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly searchInput = signal('');
  protected readonly appliedQuery = signal('');
  protected readonly typeFilter = signal<DocumentTypeFilter>('all');
  protected readonly sortField = signal<DocumentSortField>('uploadedAt');
  protected readonly filtersOpen = signal(false);

  private readonly filtersAnchor = viewChild<ElementRef<HTMLElement>>('filtersAnchor');

  protected readonly activeFilterCount = computed(() => (this.typeFilter() === 'all' ? 0 : 1));
  protected readonly isEmpty = computed(() => this.state() === 'ready' && this.totalCount() === 0);
  protected readonly hasNoResults = computed(
    () => this.state() === 'ready' && this.totalCount() > 0 && this.items().length === 0,
  );
  protected readonly hasActiveFilters = computed(
    () => this.appliedQuery().trim().length > 0 || this.typeFilter() !== 'all',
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
      const type = this.typeFilter();
      const sort = this.sortField();
      untracked(() => this.load(q, type, sort));
    });
  }

  reload(): void {
    this.load(this.appliedQuery(), this.typeFilter(), this.sortField());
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

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.filtersOpen()) return;
    const anchor = this.filtersAnchor()?.nativeElement;
    if (anchor && !anchor.contains(event.target as Node)) {
      this.filtersOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onDocumentEscape(): void {
    if (this.filtersOpen()) this.filtersOpen.set(false);
  }

  protected toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
  }

  protected setTypeFilter(type: DocumentTypeFilter): void {
    this.typeFilter.set(type);
  }

  protected setSortField(value: string): void {
    if (value === 'uploadedAt' || value === 'appliedOn') {
      this.sortField.set(value);
    }
  }

  protected resetFilters(): void {
    this.clearSearch();
    this.typeFilter.set('all');
  }

  private load(q: string, type: DocumentTypeFilter, sort: DocumentSortField): void {
    this.activeRequest?.unsubscribe();
    this.state.set('loading');
    this.activeRequest = this.api
      .list({
        q: q.trim() || undefined,
        type: type === 'all' ? undefined : type,
        sort,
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
