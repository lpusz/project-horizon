import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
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
import { ENGAGEMENTS, Engagement } from '../applications/data/applications.types';
import { formatDate, todayIso } from '../applications/lib/dates';
import { EngagementBadge } from '../applications/ui/engagement-badge';
import { StatusBadge } from '../applications/ui/status-badge';
import { TimelineApi } from './data/timeline.api';
import {
  TimelineApplication,
  TimelinePreset,
  TimelineSortMode,
  TimelineZoom,
} from './data/timeline.types';
import {
  TimelineMilestoneGroup,
  TimelineRowModel,
  TimelineSegmentKind,
  buildTimelineAxis,
  buildTimelineRow,
  classifyNoResponsePhase,
  computeTimelineBounds,
  diffDaysIso,
} from './lib/timeline-geometry';
import { TimelineMobileCards } from './ui/timeline-mobile-cards';

type ViewState = 'loading' | 'ready' | 'error';

const SEGMENT_CLASSES: Record<TimelineSegmentKind, string> = {
  waiting: 'bg-warning/25 border-warning/50',
  follow_up: 'bg-warning/65 border-warning',
  stale: 'timeline-stale-hatch border-base-300',
  in_progress: 'bg-success/75 border-success',
  offer: 'bg-info/80 border-info',
  rejected: 'bg-error/30 border-error/45',
  closed: 'bg-neutral/25 border-neutral/40',
};

const ACTIVE_STATUSES = new Set<TimelineApplication['status']>([
  'no_response',
  'in_progress',
  'offer',
]);

function defaultZoom(): TimelineZoom {
  if (typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1024) {
    return 'week';
  }
  return 'day';
}

// Standalone, self-contained roadmap timeline view: fetches its own data and can move
// to a dedicated route or sidebar without coupling to ApplicationsPage or ApplicationsStore.
@Component({
  selector: 'app-timeline-view',
  imports: [TranslocoDirective, StatusBadge, EngagementBadge, TimelineMobileCards],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-view.html',
})
export class TimelineView {
  private readonly api = inject(TimelineApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scrollContainer = viewChild<ElementRef<HTMLElement>>('timelineScroll');
  private readonly stickyColumn = viewChild<ElementRef<HTMLElement>>('stickyCol');

  readonly refreshTrigger = input(0);
  readonly todayOverride = input<string | null>(null);
  readonly openApplication = output<string>();
  readonly addApplication = output<void>();
  readonly switchToList = output<void>();

  protected readonly engagements = ENGAGEMENTS;
  protected readonly zoomOptions: readonly TimelineZoom[] = ['day', 'week', 'month'];
  protected readonly skeletonRows = [1, 2, 3, 4, 5];
  protected readonly formatDate = formatDate;

  protected readonly state = signal<ViewState>('loading');
  protected readonly items = signal<TimelineApplication[]>([]);
  protected readonly totalApplications = signal(0);
  protected readonly includeFinished = signal(false);
  protected readonly preset = signal<TimelinePreset>('all_active');
  protected readonly engagement = signal<Engagement | 'all'>('all');
  protected readonly searchQuery = signal('');
  protected readonly sortMode = signal<TimelineSortMode>('appliedOn');
  protected readonly zoom = signal<TimelineZoom>(defaultZoom());

  protected readonly inspectedRow = signal<TimelineRowModel | null>(null);
  protected readonly inspectedMilestone = signal<{
    row: TimelineRowModel;
    group: TimelineMilestoneGroup;
  } | null>(null);

  protected readonly today = computed(() => this.todayOverride() ?? todayIso());

  protected readonly todayShort = computed(() => {
    const [, month, day] = this.today().split('-');
    return `${day}.${month}`;
  });

  protected readonly presetCounts = computed(() => {
    const now = this.today();
    let allActive = 0;
    let followUp = 0;
    let stale = 0;
    let inProgress = 0;

    for (const app of this.items()) {
      if (!ACTIVE_STATUSES.has(app.status)) continue;
      allActive += 1;
      if (app.status === 'in_progress' || app.status === 'offer') {
        inProgress += 1;
      } else if (app.status === 'no_response') {
        const phase = classifyNoResponsePhase(diffDaysIso(app.appliedOn, now));
        if (phase === 'follow_up') followUp += 1;
        else if (phase === 'stale') stale += 1;
      }
    }

    return {
      all_active: allActive,
      follow_up: followUp,
      stale,
      in_progress: inProgress,
    };
  });

  protected readonly filteredItems = computed(() => {
    const now = this.today();
    const activePreset = this.preset();
    const selectedEngagement = this.engagement();
    const query = this.searchQuery().trim().toLowerCase();

    return this.items().filter((app) => {
      if (selectedEngagement !== 'all' && app.engagement !== selectedEngagement) {
        return false;
      }
      if (
        query &&
        !app.company.toLowerCase().includes(query) &&
        !app.position.toLowerCase().includes(query)
      ) {
        return false;
      }
      if (activePreset === 'all_active') return true;
      if (activePreset === 'in_progress') {
        return app.status === 'in_progress' || app.status === 'offer';
      }
      if (app.status !== 'no_response') return false;
      const phase = classifyNoResponsePhase(diffDaysIso(app.appliedOn, now));
      return activePreset === 'follow_up' ? phase === 'follow_up' : phase === 'stale';
    });
  });

  protected readonly bounds = computed(() =>
    computeTimelineBounds(this.filteredItems(), this.today()),
  );

  protected readonly axis = computed(() =>
    buildTimelineAxis(this.bounds().startIso, this.bounds().endIso, this.today(), this.zoom()),
  );

  protected readonly rows = computed(() => {
    const start = this.bounds().startIso;
    const now = this.today();
    const currentZoom = this.zoom();
    const mode = this.sortMode();

    const built = this.filteredItems().map((app) => buildTimelineRow(app, start, now, currentZoom));

    return built.sort((a, b) => {
      if (mode === 'urgency' && a.urgencyRank !== b.urgencyRank) {
        return a.urgencyRank - b.urgencyRank;
      }
      return b.app.appliedOn.localeCompare(a.app.appliedOn);
    });
  });

  protected readonly isEmpty = computed(
    () => this.state() === 'ready' && this.totalApplications() === 0,
  );

  protected readonly hasOnlyFinished = computed(
    () =>
      this.state() === 'ready' &&
      this.totalApplications() > 0 &&
      !this.includeFinished() &&
      this.items().length === 0,
  );

  protected readonly hasNoResults = computed(
    () => this.state() === 'ready' && this.totalApplications() > 0 && this.rows().length === 0,
  );

  protected readonly hasActiveFilters = computed(
    () =>
      this.preset() !== 'all_active' ||
      this.engagement() !== 'all' ||
      this.searchQuery().trim().length > 0,
  );

  private hasCenteredInitial = false;

  constructor() {
    effect(() => {
      this.refreshTrigger();
      const finished = this.includeFinished();
      untracked(() => this.load(finished));
    });

    effect(() => {
      const ready = this.state() === 'ready';
      const hasRows = this.rows().length > 0;
      this.zoom();
      if (ready && hasRows) {
        this.scheduleCenterOnToday();
      }
    });
  }

  reload(): void {
    this.load(this.includeFinished());
  }

  protected toggleFinished(): void {
    this.includeFinished.update((v) => !v);
  }

  protected selectPreset(next: TimelinePreset): void {
    this.preset.set(next);
  }

  protected setEngagement(value: string): void {
    if (value === 'all' || value === 'low' || value === 'medium' || value === 'high') {
      this.engagement.set(value);
    }
  }

  protected setSearchQuery(value: string): void {
    this.searchQuery.set(value);
  }

  protected setSortMode(value: string): void {
    if (value === 'appliedOn' || value === 'urgency') {
      this.sortMode.set(value);
    }
  }

  protected setZoom(next: TimelineZoom): void {
    this.zoom.set(next);
  }

  protected resetFilters(): void {
    this.preset.set('all_active');
    this.engagement.set('all');
    this.searchQuery.set('');
  }

  protected scrollToToday(): void {
    const container = this.scrollContainer()?.nativeElement;
    if (!container) return;
    const stickyWidth = this.stickyColumn()?.nativeElement.offsetWidth ?? 256;
    const visibleTrackWidth = Math.max(container.clientWidth - stickyWidth, 240);
    // Position "Dziś" at ~67% from the left edge (~67% past context / ~33% future window).
    const target = Math.max(0, Math.round(this.axis().todayPx - visibleTrackWidth * 0.67));
    container.scrollLeft = target;
  }

  protected segmentClass(kind: TimelineSegmentKind): string {
    return SEGMENT_CLASSES[kind];
  }

  protected inspectRow(row: TimelineRowModel | null): void {
    this.inspectedMilestone.set(null);
    this.inspectedRow.set(row);
  }

  protected inspectMilestone(row: TimelineRowModel, group: TimelineMilestoneGroup): void {
    this.inspectedRow.set(null);
    this.inspectedMilestone.set({ row, group });
  }

  protected clearInspection(): void {
    this.inspectedRow.set(null);
    this.inspectedMilestone.set(null);
  }

  private scheduleCenterOnToday(): void {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        this.scrollToToday();
        this.hasCenteredInitial = true;
      });
    } else if (!this.hasCenteredInitial) {
      this.scrollToToday();
      this.hasCenteredInitial = true;
    }
  }

  private load(includeFinished: boolean): void {
    this.state.set('loading');
    this.api
      .get({ includeFinished })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.totalApplications.set(response.totalApplications);
          this.state.set('ready');
        },
        error: () => {
          this.state.set('error');
        },
      });
  }
}
