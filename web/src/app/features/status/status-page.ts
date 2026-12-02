import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { StatusService } from './status.service';

@Component({
  selector: 'app-status-page',
  imports: [TranslocoDirective],
  providers: [StatusService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './status-page.html',
})
export class StatusPage {
  protected readonly status = inject(StatusService);

  constructor() {
    this.status.refresh();
  }
}
