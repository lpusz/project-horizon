import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { ExportApi } from '../../core/export/export.api';
import { FocusTrap } from './focus-trap';

// Rendered only while open (the parent wraps it in @if). Focus starts on the safe action.
@Component({
  selector: 'app-export-data-dialog',
  imports: [TranslocoDirective, FocusTrap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './export-data-dialog.html',
})
export class ExportDataDialog {
  private readonly exportApi = inject(ExportApi);
  private readonly transloco = inject(TranslocoService);

  readonly closed = output<void>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');

  constructor() {
    afterNextRender(() => this.cancelButton()?.nativeElement.focus());
  }

  protected onCancel(): void {
    if (this.busy()) return;
    this.closed.emit();
  }

  protected onDownload(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.exportApi.downloadBackup().subscribe({
      next: ({ blob, fileName }) => {
        this.exportApi.saveBlob(blob, fileName);
        this.busy.set(false);
        this.closed.emit();
      },
      error: () => {
        this.busy.set(false);
        this.error.set(this.transloco.translate('export.error'));
      },
    });
  }
}
