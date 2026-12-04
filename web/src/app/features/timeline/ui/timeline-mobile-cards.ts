import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { formatDate } from '../../applications/lib/dates';
import { EngagementBadge } from '../../applications/ui/engagement-badge';
import { StatusBadge } from '../../applications/ui/status-badge';
import { TimelineRowModel, TimelineSegmentKind } from '../lib/timeline-geometry';

const SEGMENT_CLASSES: Record<TimelineSegmentKind, string> = {
  waiting: 'bg-warning/30 border-warning/40',
  follow_up: 'bg-warning/70 border-warning',
  stale: 'timeline-stale-hatch border-base-300',
  in_progress: 'bg-success/75 border-success',
  offer: 'bg-info/80 border-info',
  rejected: 'bg-error/35 border-error/45',
  closed: 'bg-neutral/30 border-neutral/40',
};

@Component({
  selector: 'app-timeline-mobile-cards',
  imports: [TranslocoDirective, StatusBadge, EngagementBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-mobile-cards.html',
})
export class TimelineMobileCards {
  readonly rows = input.required<readonly TimelineRowModel[]>();
  readonly opened = output<string>();

  protected readonly formatDate = formatDate;

  protected segmentClass(kind: TimelineSegmentKind): string {
    return SEGMENT_CLASSES[kind];
  }
}
