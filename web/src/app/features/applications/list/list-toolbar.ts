import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { SORT_FIELDS, SortField, SortOrder } from '../data/applications.types';

@Component({
  selector: 'app-list-toolbar',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-toolbar.html',
})
export class ListToolbar {
  readonly query = input.required<string>();
  readonly sortField = input.required<SortField>();
  readonly sortOrder = input.required<SortOrder>();
  readonly refreshing = input(false);

  readonly queryChange = output<string>();
  readonly cleared = output<void>();
  readonly sortFieldChange = output<SortField>();
  readonly orderToggled = output<void>();
  readonly refreshClicked = output<void>();
  readonly addClicked = output<void>();

  protected readonly sortFields = SORT_FIELDS;

  protected onQueryInput(event: Event): void {
    this.queryChange.emit((event.target as HTMLInputElement).value);
  }

  protected onQueryEscape(event: Event): void {
    if (!this.query()) return;
    event.preventDefault();
    this.cleared.emit();
  }

  protected onSortChange(event: Event): void {
    this.sortFieldChange.emit((event.target as HTMLSelectElement).value as SortField);
  }
}
