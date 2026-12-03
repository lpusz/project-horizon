import {
  ChangeDetectionStrategy,
  Component,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { ApplicationInput } from '../data/applications.types';
import { ApplicationDetailsView } from './application-details';
import { ApplicationForm } from './application-form';
import { AttachmentsSection } from './attachments-section';
import { HistorySection } from './history-section';

type PendingDiscard = 'close' | 'cancel';

// Slides in from the right. The page owns the delete dialog, so the drawer only asks for it.
@Component({
  selector: 'app-application-drawer',
  imports: [
    TranslocoDirective,
    ApplicationDetailsView,
    ApplicationForm,
    AttachmentsSection,
    ConfirmDialog,
    HistorySection,
  ],
  host: { '(document:keydown.escape)': 'requestClose()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './application-drawer.html',
})
export class ApplicationDrawer {
  protected readonly store = inject(ApplicationDrawerStore);

  readonly deleteRequested = output<{ id: string; company: string; position: string }>();
  protected readonly saveFailed = signal(false);
  protected readonly pendingDiscard = signal<PendingDiscard | null>(null);

  private readonly form = viewChild(ApplicationForm);

  protected requestClose(): void {
    if (this.store.isOpen()) this.guard('close');
  }

  protected requestCancel(): void {
    this.guard('cancel');
  }

  protected confirmDiscard(): void {
    const action = this.pendingDiscard();
    this.pendingDiscard.set(null);
    this.saveFailed.set(false);
    if (action === 'close') this.store.close();
    else if (action === 'cancel') this.store.cancelEdit();
  }

  protected save(input: ApplicationInput): void {
    this.saveFailed.set(false);
    this.store.save(input).subscribe({ error: () => this.saveFailed.set(true) });
  }

  private guard(action: PendingDiscard): void {
    const editing = this.store.mode() === 'edit' || this.store.mode() === 'create';
    if (editing && this.form()?.isDirty()) {
      this.pendingDiscard.set(action);
      return;
    }
    this.saveFailed.set(false);
    if (action === 'close') this.store.close();
    else this.store.cancelEdit();
  }
}
