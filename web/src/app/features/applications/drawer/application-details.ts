import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { MarkdownView } from '../../../shared/markdown/markdown-view';
import { ApplicationDetails } from '../data/applications.types';
import { daysSince, formatDate, formatDateTime, relativeDay } from '../lib/dates';
import { formatAmount } from '../lib/format';
import { EngagementBadge } from '../ui/engagement-badge';
import { StatusBadge } from '../ui/status-badge';

// Read mode. The sections between the properties and the notes (history, attachments) are
// projected in by the drawer, so this component only knows about the application itself.
@Component({
  selector: 'app-application-details',
  imports: [TranslocoDirective, MarkdownView, StatusBadge, EngagementBadge],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './application-details.html',
})
export class ApplicationDetailsView {
  readonly details = input.required<ApplicationDetails>();

  readonly edited = output<void>();
  readonly removed = output<void>();
  readonly closed = output<void>();

  protected readonly appliedOn = computed(() => formatDate(this.details().appliedOn));
  protected readonly relative = computed(() =>
    relativeDay(daysSince(this.details().appliedOn, new Date())),
  );
  protected readonly updatedAt = computed(() => formatDateTime(this.details().updatedAt));
  protected readonly salary = computed(() => {
    const salary = this.details().salary;
    return salary === null ? null : formatAmount(salary);
  });
}
