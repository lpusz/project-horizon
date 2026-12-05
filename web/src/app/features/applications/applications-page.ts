import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppHeader } from '../../shared/ui/app-header';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { ApplicationDrawerStore } from './data/application-drawer.store';
import { ApplicationsStore } from './data/applications.store';
import { ApplicationSummary } from './data/applications.types';
import { ApplicationDrawer } from './drawer/application-drawer';
import { ApplicationList } from './list/application-list';
import { ListToolbar } from './list/list-toolbar';
import { DocumentsView } from '../documents/documents-view';
import { StatisticsView } from '../statistics/statistics-view';
import { TimelineView } from '../timeline/timeline-view';

type DeleteTarget = { id: string; company: string; position: string };
type ActiveView = 'statistics' | 'list' | 'timeline' | 'documents';

// The shell of the home screen: top bar, view tabs, toolbar, the current view and the
// dialogs. The list is only one view over ApplicationsStore, so a board can sit beside it.
@Component({
  selector: 'app-applications-page',
  imports: [
    TranslocoDirective,
    AppHeader,
    ListToolbar,
    ApplicationList,
    StatisticsView,
    TimelineView,
    DocumentsView,
    ApplicationDrawer,
    ConfirmDialog,
  ],
  providers: [ApplicationsStore, ApplicationDrawerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './applications-page.html',
})
export class ApplicationsPage {
  protected readonly store = inject(ApplicationsStore);
  protected readonly drawer = inject(ApplicationDrawerStore);

  protected readonly skeletonRows = [1, 2, 3, 4, 5];
  protected readonly activeView = signal<ActiveView>('list');
  protected readonly deleteTarget = signal<DeleteTarget | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteFailed = signal(false);
  private readonly deleteCount = signal(0);
  protected readonly viewRefreshTrigger = computed(
    () => this.drawer.changes() + this.deleteCount(),
  );

  constructor() {
    // A change made in the drawer (save, history, files) refreshes the list behind it.
    effect(() => {
      if (this.drawer.changes() > 0) untracked(() => this.store.reload());
    });
  }

  protected selectView(view: ActiveView): void {
    this.activeView.set(view);
  }

  protected refresh(): void {
    this.store.refresh();
    this.drawer.refresh();
  }

  protected askDelete(target: ApplicationSummary | DeleteTarget): void {
    this.deleteFailed.set(false);
    this.deleteTarget.set({ id: target.id, company: target.company, position: target.position });
  }

  protected cancelDelete(): void {
    if (!this.deleting()) this.deleteTarget.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleting.set(true);
    this.store.remove(target.id).subscribe({
      next: () => {
        if (this.drawer.details()?.id === target.id) this.drawer.close();
        this.deleteCount.update((n) => n + 1);
        this.deleting.set(false);
        this.deleteTarget.set(null);
      },
      error: () => {
        this.deleting.set(false);
        this.deleteFailed.set(true);
      },
    });
  }
}
