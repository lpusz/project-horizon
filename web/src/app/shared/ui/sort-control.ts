import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

export type SortOption = {
  value: string;
  label: string;
};

// Reusable joined sort selector + asc/desc toggle shared across Lista, Oś czasu, and Dokumenty.
// Uses default DaisyUI control sizing so height and font size match the search input.
@Component({
  selector: 'app-sort-control',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="join" *transloco="let t">
      <select class="select join-item" [attr.aria-label]="label()" (change)="onFieldChange($event)">
        @for (option of options(); track option.value) {
          <option [value]="option.value" [selected]="option.value === field()">
            {{ option.label }}
          </option>
        }
      </select>
      <button
        type="button"
        class="btn btn-outline border-base-300 join-item font-normal"
        [attr.aria-label]="t('applications.toolbar.orderToggle')"
        [title]="
          order() === 'asc'
            ? t('applications.toolbar.orderAsc')
            : t('applications.toolbar.orderDesc')
        "
        (click)="orderToggled.emit()"
      >
        <svg
          class="size-4"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          aria-hidden="true"
        >
          @if (order() === 'asc') {
            <path d="M10 16V4m0 0L5 9m5-5 5 5" stroke-linecap="round" stroke-linejoin="round" />
          } @else {
            <path d="M10 4v12m0 0 5-5m-5 5-5-5" stroke-linecap="round" stroke-linejoin="round" />
          }
        </svg>
        <span>
          {{
            order() === 'asc'
              ? t('applications.toolbar.orderAsc')
              : t('applications.toolbar.orderDesc')
          }}
        </span>
      </button>
    </div>
  `,
})
export class SortControl {
  readonly options = input.required<readonly SortOption[]>();
  readonly field = input.required<string>();
  readonly order = input.required<'asc' | 'desc'>();
  readonly label = input.required<string>();

  readonly fieldChange = output<string>();
  readonly orderToggled = output<void>();

  protected onFieldChange(event: Event): void {
    this.fieldChange.emit((event.target as HTMLSelectElement).value);
  }
}
