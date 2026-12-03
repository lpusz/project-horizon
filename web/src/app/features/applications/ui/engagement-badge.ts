import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Engagement } from '../data/applications.types';

@Component({
  selector: 'app-engagement-badge',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span *transloco="let t" class="badge badge-ghost badge-sm whitespace-nowrap">{{
    t('applications.engagement.' + engagement())
  }}</span>`,
})
export class EngagementBadge {
  readonly engagement = input.required<Engagement>();
}
