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
import { ApplicationStatus } from '../applications/data/applications.types';
import { EngagementBadge } from '../applications/ui/engagement-badge';
import { StatusBadge } from '../applications/ui/status-badge';
import { StatisticsApi } from './data/statistics.api';
import { ApplicationStats } from './data/statistics.types';

type ViewState = 'loading' | 'ready' | 'error';

const STATUS_BAR_TONES: Record<ApplicationStatus, string> = {
  no_response: 'bg-warning',
  in_progress: 'bg-success',
  offer: 'bg-info',
  rejected: 'bg-error',
  closed: 'bg-neutral',
};

// Standalone, self-contained statistics view: fetches its own data and can be moved
// to a dedicated route or sidebar without coupling to ApplicationsPage or ApplicationsStore.
@Component({
  selector: 'app-statistics-view',
  imports: [TranslocoDirective, StatusBadge, EngagementBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './statistics-view.html',
})
export class StatisticsView {
  private readonly api = inject(StatisticsApi);
  private readonly destroyRef = inject(DestroyRef);

  // Optional counter incremented by a host when applications mutate while this view is open.
  readonly refreshTrigger = input(0);
  readonly addApplication = output<void>();
  readonly switchToList = output<void>();

  protected readonly state = signal<ViewState>('loading');
  protected readonly stats = signal<ApplicationStats | null>(null);
  protected readonly isEmpty = computed(() => (this.stats()?.currentState.total ?? 0) === 0);

  constructor() {
    effect(() => {
      this.refreshTrigger();
      untracked(() => this.load());
    });
  }

  reload(): void {
    this.load();
  }

  protected statusBarTone(status: ApplicationStatus): string {
    return STATUS_BAR_TONES[status];
  }

  protected formatPercent(value: number): string {
    return `${value.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}%`;
  }

  private load(): void {
    this.state.set('loading');
    this.api
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.stats.set(data);
          this.state.set('ready');
        },
        error: () => {
          this.state.set('error');
        },
      });
  }
}
