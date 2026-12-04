import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

const COPIED_MS = 2000;

// The key lives only in this component's input; the parent drops it on `done`, which destroys the panel.
@Component({
  selector: 'app-key-secret-panel',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './key-secret-panel.html',
})
export class KeySecretPanel {
  readonly secret = input.required<string>();
  readonly done = output<void>();

  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  protected readonly mcpUrl = `${location.origin}/api/mcp`;
  protected readonly example = `claude mcp add --transport http horizon ${this.mcpUrl} --header "Authorization: Bearer <YOUR_API_KEY>"`;

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  // navigator.clipboard is missing on non-secure origins and writeText can be denied; the key is
  // shown only once, so fall back to selecting it for a manual copy.
  protected async copy(): Promise<void> {
    clearTimeout(this.timer);
    try {
      await navigator.clipboard.writeText(this.secret());
    } catch {
      this.copied.set(false);
      this.copyFailed.set(true);
      const input = this.field()?.nativeElement;
      input?.focus();
      input?.select();
      return;
    }
    this.copyFailed.set(false);
    this.copied.set(true);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_MS);
  }
}
