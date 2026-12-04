import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { AppHeader } from '../../shared/ui/app-header';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { formatDateTime } from '../applications/lib/dates';
import { ApiKeysApi } from './data/api-keys.api';
import { ApiKeySummary, CreatedApiKey } from './data/api-keys.types';
import { GenerateKeyDialog } from './ui/generate-key-dialog';
import { KeySecretPanel } from './ui/key-secret-panel';

type LoadState = 'loading' | 'error' | 'ready';

@Component({
  selector: 'app-api-keys-page',
  imports: [
    TranslocoDirective,
    RouterLink,
    AppHeader,
    ConfirmDialog,
    GenerateKeyDialog,
    KeySecretPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './api-keys-page.html',
})
export class ApiKeysPage {
  private readonly api = inject(ApiKeysApi);

  protected readonly state = signal<LoadState>('loading');
  protected readonly keys = signal<ApiKeySummary[]>([]);
  protected readonly generating = signal(false);
  // The only place the full key exists; cleared by `dismissSecret`.
  protected readonly secret = signal<string | null>(null);
  protected readonly revokeTarget = signal<ApiKeySummary | null>(null);
  protected readonly revoking = signal(false);
  protected readonly revokeFailed = signal(false);
  protected readonly skeletonRows = [1, 2, 3];
  protected readonly formatDateTime = formatDateTime;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.api.list().subscribe({
      next: (items) => {
        this.keys.set(items);
        this.state.set('ready');
      },
      error: () => this.state.set('error'),
    });
  }

  protected onCreated({ key, apiKey }: CreatedApiKey): void {
    this.generating.set(false);
    this.secret.set(key);
    this.keys.update((items) => [apiKey, ...items]);
  }

  protected dismissSecret(): void {
    this.secret.set(null);
  }

  protected askRevoke(target: ApiKeySummary): void {
    this.revokeFailed.set(false);
    this.revokeTarget.set(target);
  }

  protected cancelRevoke(): void {
    if (!this.revoking()) this.revokeTarget.set(null);
  }

  protected confirmRevoke(): void {
    const target = this.revokeTarget();
    if (!target) return;
    this.revoking.set(true);
    this.api.revoke(target.id).subscribe({
      next: () => {
        this.keys.update((items) => items.filter((item) => item.id !== target.id));
        this.revoking.set(false);
        this.revokeTarget.set(null);
      },
      error: () => {
        this.revoking.set(false);
        this.revokeFailed.set(true);
      },
    });
  }
}
