import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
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
  protected readonly mcpUrl = `${location.origin}/api/mcp`;
  protected readonly example = `claude mcp add --transport http horizon ${this.mcpUrl} --header "Authorization: Bearer <YOUR_API_KEY>"`;

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.secret());
    this.copied.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copied.set(false), COPIED_MS);
  }
}
