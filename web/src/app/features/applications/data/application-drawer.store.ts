import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, map, switchMap, tap } from 'rxjs';
import { ApplicationsApi } from './applications.api';
import {
  ApplicationDetails,
  ApplicationInput,
  HistoryInput,
  LinkInput,
} from './applications.types';

export type DrawerMode = 'closed' | 'view' | 'edit' | 'create';
export type DrawerLoad = 'idle' | 'loading' | 'ready' | 'error';

// State of the side drawer: which application is open and in which mode. Mutations bump
// `changes` so the list can refresh itself without the drawer knowing about the list.
@Injectable()
export class ApplicationDrawerStore {
  private readonly api = inject(ApplicationsApi);

  private readonly modeState = signal<DrawerMode>('closed');
  private readonly detailsState = signal<ApplicationDetails | null>(null);
  private readonly loadState = signal<DrawerLoad>('idle');
  private readonly savingState = signal(false);
  private readonly changeCount = signal(0);
  private pendingId: string | null = null;
  // Bumped whenever the shown details change hands, so a slow refresh cannot overwrite newer data.
  private generation = 0;

  readonly mode = this.modeState.asReadonly();
  readonly details = this.detailsState.asReadonly();
  readonly state = this.loadState.asReadonly();
  readonly saving = this.savingState.asReadonly();
  readonly changes = this.changeCount.asReadonly();
  readonly isOpen = computed(() => this.modeState() !== 'closed');

  openView(id: string): void {
    this.open(id, 'view');
  }

  openEdit(id: string): void {
    this.open(id, 'edit');
  }

  openCreate(): void {
    this.generation++;
    this.pendingId = null;
    this.detailsState.set(null);
    this.loadState.set('ready');
    this.modeState.set('create');
  }

  startEdit(): void {
    this.generation++;
    if (this.detailsState()) this.modeState.set('edit');
  }

  cancelEdit(): void {
    this.generation++;
    if (this.detailsState()) this.modeState.set('view');
    else this.close();
  }

  close(): void {
    this.generation++;
    this.pendingId = null;
    this.modeState.set('closed');
    this.detailsState.set(null);
    this.loadState.set('idle');
  }

  // Silent: the shown details stay if the request fails. Edit and create keep the typed data.
  refresh(): void {
    const current = this.detailsState();
    if (this.modeState() !== 'view' || !current) return;
    const id = current.id;
    const started = ++this.generation;
    this.api.get(id).subscribe({
      next: (details) => {
        if (started === this.generation) this.detailsState.set(details);
      },
      error: () => undefined,
    });
  }

  retry(): void {
    if (this.pendingId) this.open(this.pendingId, this.modeState());
  }

  save(input: ApplicationInput): Observable<ApplicationDetails> {
    const current = this.detailsState();
    const request =
      this.modeState() === 'create' || !current
        ? this.api.create(input)
        : this.api.update(current.id, input);
    this.savingState.set(true);
    return request.pipe(
      tap((saved) => {
        this.generation++;
        this.detailsState.set(saved);
        this.pendingId = saved.id;
        this.loadState.set('ready');
        this.modeState.set('view');
        this.bump();
      }),
      finalize(() => this.savingState.set(false)),
    );
  }

  addHistory(input: HistoryInput): Observable<void> {
    return this.mutate((id) => this.api.addHistory(id, input));
  }

  updateHistory(entryId: string, patch: Partial<HistoryInput>): Observable<void> {
    return this.mutate((id) => this.api.updateHistory(id, entryId, patch));
  }

  removeHistory(entryId: string): Observable<void> {
    return this.mutate((id) => this.api.removeHistory(id, entryId));
  }

  addLink(input: LinkInput): Observable<void> {
    return this.mutate((id) => this.api.addLink(id, input));
  }

  updateLink(linkId: string, patch: Partial<LinkInput>): Observable<void> {
    return this.mutate((id) => this.api.updateLink(id, linkId, patch));
  }

  removeLink(linkId: string): Observable<void> {
    return this.mutate((id) => this.api.removeLink(id, linkId));
  }

  uploadFile(file: File): Observable<void> {
    return this.mutate((id) => this.api.uploadFile(id, file));
  }

  removeFile(fileId: string): Observable<void> {
    return this.mutate((id) => this.api.removeFile(id, fileId));
  }

  fileUrl(fileId: string, disposition: 'attachment' | 'inline' = 'attachment'): string {
    return this.api.fileUrl(this.detailsState()?.id ?? '', fileId, disposition);
  }

  private open(id: string, mode: DrawerMode): void {
    this.generation++;
    this.pendingId = id;
    this.modeState.set(mode);
    this.detailsState.set(null);
    this.loadState.set('loading');
    this.api.get(id).subscribe({
      next: (details) => {
        // A different application may have been opened while this one was loading.
        if (this.pendingId !== id) return;
        this.detailsState.set(details);
        this.loadState.set('ready');
      },
      error: () => {
        if (this.pendingId === id) this.loadState.set('error');
      },
    });
  }

  private mutate<T>(call: (applicationId: string) => Observable<T>): Observable<void> {
    const id = this.detailsState()?.id;
    if (!id) throw new Error('No application is open');
    return call(id).pipe(
      switchMap(() => this.api.get(id)),
      tap((details) => {
        this.generation++;
        if (this.detailsState()?.id === id) this.detailsState.set(details);
        this.bump();
      }),
      map(() => undefined),
    );
  }

  private bump(): void {
    this.changeCount.update((count) => count + 1);
  }
}
