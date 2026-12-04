import { HttpErrorResponse } from '@angular/common/http';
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
import { TranslocoDirective } from '@jsverse/transloco';
import { ApiKeysApi } from '../data/api-keys.api';
import { CreatedApiKey } from '../data/api-keys.types';
import { FocusTrap } from '../../../shared/ui/focus-trap';

const NAME_MAX = 100;

// Rendered only while open (the parent wraps it in @if).
@Component({
  selector: 'app-generate-key-dialog',
  imports: [TranslocoDirective, FocusTrap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './generate-key-dialog.html',
})
export class GenerateKeyDialog {
  private readonly api = inject(ApiKeysApi);

  readonly created = output<CreatedApiKey>();
  readonly cancelled = output<void>();

  protected readonly nameMax = NAME_MAX;
  protected readonly name = signal('');
  protected readonly touched = signal(false);
  protected readonly busy = signal(false);
  protected readonly failure = signal<'limit' | 'other' | null>(null);

  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  constructor() {
    afterNextRender(() => this.field()?.nativeElement.focus());
  }

  // A request in flight would create a key whose secret nobody could ever see, so cancel waits.
  protected cancel(): void {
    if (!this.busy()) this.cancelled.emit();
  }

  protected setName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  protected submit(): void {
    this.touched.set(true);
    const name = this.name().trim();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.failure.set(null);
    this.api.create(name).subscribe({
      next: (result) => this.created.emit(result),
      error: (error: unknown) => {
        this.busy.set(false);
        this.failure.set(
          error instanceof HttpErrorResponse && error.status === 409 ? 'limit' : 'other',
        );
      },
    });
  }
}
