import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

// Reusable Filtry popover button shared across Lista, Oś czasu, and Dokumenty.
// Matches the search input's height and font size and closes on outside click or Escape.
@Component({
  selector: 'app-filter-menu',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative" *transloco="let t">
      <button
        type="button"
        class="btn btn-outline border-base-300 gap-1.5 font-medium"
        [class.bg-primary/5]="activeCount() > 0"
        [class.border-primary/40]="activeCount() > 0"
        [attr.aria-expanded]="open()"
        aria-haspopup="true"
        (click)="toggle()"
      >
        <svg
          class="size-4"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          <path d="M3 5h14M6 10h8M8.5 15h3" stroke-linecap="round" />
        </svg>
        <span>{{ t('applications.toolbar.filters') }}</span>
        @if (activeCount() > 0) {
          <span class="badge badge-primary badge-xs font-mono tabular-nums">
            {{ activeCount() }}
          </span>
        }
      </button>

      @if (open()) {
        <div
          role="region"
          [attr.aria-label]="panelLabel()"
          class="bg-base-100 border-base-300 rounded-box absolute right-0 z-30 mt-2 w-72 border p-4 shadow-sm"
        >
          <div class="flex flex-col gap-4">
            <ng-content />

            <div class="border-base-300 flex justify-end border-t pt-3">
              <button
                type="button"
                class="btn btn-ghost btn-xs font-medium"
                [disabled]="activeCount() === 0"
                (click)="cleared.emit()"
              >
                {{ t('applications.filters.clearAll') }}
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class FilterMenu {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly activeCount = input(0);
  readonly panelLabel = input.required<string>();
  readonly cleared = output<void>();

  protected readonly open = signal(false);

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.open()) return;
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onDocumentEscape(): void {
    if (this.open()) this.open.set(false);
  }

  protected toggle(): void {
    this.open.update((value) => !value);
  }
}
