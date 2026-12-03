import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AuthService } from '../../core/auth/auth.service';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { ApplicationDrawerStore } from './data/application-drawer.store';
import { ApplicationsStore } from './data/applications.store';
import { ApplicationSummary } from './data/applications.types';
import { ApplicationDrawer } from './drawer/application-drawer';
import { ApplicationList } from './list/application-list';
import { ListToolbar } from './list/list-toolbar';

type DeleteTarget = { id: string; company: string; position: string };

// The shell of the home screen: top bar, view tabs, toolbar, the current view and the
// dialogs. The list is only one view over ApplicationsStore, so a board can sit beside it.
@Component({
  selector: 'app-applications-page',
  imports: [TranslocoDirective, ListToolbar, ApplicationList, ApplicationDrawer, ConfirmDialog],
  providers: [ApplicationsStore, ApplicationDrawerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './applications-page.html',
})
export class ApplicationsPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly store = inject(ApplicationsStore);
  protected readonly drawer = inject(ApplicationDrawerStore);

  protected readonly username = computed(() => this.auth.user()?.username ?? '');
  protected readonly skeletonRows = [1, 2, 3, 4, 5];
  protected readonly deleteTarget = signal<DeleteTarget | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteFailed = signal(false);

  constructor() {
    // A change made in the drawer (save, history, files) refreshes the list behind it.
    effect(() => {
      if (this.drawer.changes() > 0) untracked(() => this.store.reload());
    });
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => void this.router.navigateByUrl('/login'));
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
