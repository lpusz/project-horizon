import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { ApplicationStatus } from '../data/applications.types';

const TONES: Record<ApplicationStatus, string> = {
  no_response: 'badge-warning',
  in_progress: 'badge-success',
  offer: 'badge-info',
  rejected: 'badge-error',
  closed: 'badge-neutral',
};

@Component({
  selector: 'app-status-badge',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span *transloco="let t" class="badge badge-soft whitespace-nowrap" [class]="tone()">{{
    t('applications.status.' + status())
  }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<ApplicationStatus>();
  protected readonly tone = computed(() => TONES[this.status()]);
}
