import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { MarkdownView } from '../../../shared/markdown/markdown-view';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { HistoryEntry } from '../data/applications.types';
import { formatDate, todayIso } from '../lib/dates';

@Component({
  selector: 'app-history-section',
  imports: [FormsModule, TranslocoDirective, MarkdownView, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './history-section.html',
})
export class HistorySection {
  private readonly store = inject(ApplicationDrawerStore);

  readonly entries = input.required<HistoryEntry[]>();

  protected readonly draftDate = signal(todayIso());
  protected readonly draftContent = signal('');
  protected readonly editingId = signal<string | null>(null);
  protected readonly editDate = signal('');
  protected readonly editContent = signal('');
  protected readonly deletingId = signal<string | null>(null);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);

  protected readonly formatDate = formatDate;

  protected add(): void {
    const content = this.draftContent().trim();
    if (!content || this.busy()) return;
    this.run(this.store.addHistory({ occurredOn: this.draftDate(), content }), () => {
      this.draftContent.set('');
      this.draftDate.set(todayIso());
    });
  }

  protected startEdit(entry: HistoryEntry): void {
    this.editingId.set(entry.id);
    this.editDate.set(entry.occurredOn);
    this.editContent.set(entry.content);
  }

  protected saveEdit(): void {
    const id = this.editingId();
    const content = this.editContent().trim();
    if (!id || !content || this.busy()) return;
    this.run(this.store.updateHistory(id, { occurredOn: this.editDate(), content }), () =>
      this.editingId.set(null),
    );
  }

  protected confirmDelete(): void {
    const id = this.deletingId();
    if (!id) return;
    this.run(
      this.store.removeHistory(id),
      () => this.deletingId.set(null),
      () => this.deletingId.set(null),
    );
  }

  private run(
    request: ReturnType<ApplicationDrawerStore['addHistory']>,
    onSuccess: () => void,
    onError: () => void = () => undefined,
  ): void {
    this.failed.set(false);
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        onSuccess();
      },
      error: () => {
        this.busy.set(false);
        this.failed.set(true);
        onError();
      },
    });
  }
}
