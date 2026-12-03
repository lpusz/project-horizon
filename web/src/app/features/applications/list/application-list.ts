import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { ApplicationSummary } from '../data/applications.types';
import { daysSince, formatDate, relativeDay } from '../lib/dates';
import { EngagementBadge } from '../ui/engagement-badge';
import { StatusBadge } from '../ui/status-badge';

@Component({
  selector: 'app-application-list',
  imports: [TranslocoDirective, StatusBadge, EngagementBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './application-list.html',
})
export class ApplicationList {
  readonly items = input.required<ApplicationSummary[]>();

  readonly opened = output<string>();
  readonly edited = output<string>();
  readonly removed = output<ApplicationSummary>();

  protected readonly rows = computed(() => {
    const now = new Date();
    return this.items().map((item) => ({
      item,
      date: formatDate(item.appliedOn),
      relative: relativeDay(daysSince(item.appliedOn, now)),
    }));
  });
}
