import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { FilterMenu } from '../../../shared/ui/filter-menu';
import { SortControl, SortOption } from '../../../shared/ui/sort-control';
import {
  APPLICATION_STATUSES,
  APPLIED_PERIODS,
  ApplicationFilters,
  ApplicationStatus,
  AppliedPeriod,
  ENGAGEMENTS,
  Engagement,
  SORT_FIELDS,
  SortField,
  SortOrder,
} from '../data/applications.types';

@Component({
  selector: 'app-list-toolbar',
  imports: [TranslocoDirective, SortControl, FilterMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-toolbar.html',
})
export class ListToolbar {
  readonly query = input.required<string>();
  readonly sortField = input.required<SortField>();
  readonly sortOrder = input.required<SortOrder>();
  readonly filters = input.required<ApplicationFilters>();
  readonly activeFilterCount = input(0);
  readonly refreshing = input(false);

  readonly queryChange = output<string>();
  readonly cleared = output<void>();
  readonly sortFieldChange = output<SortField>();
  readonly orderToggled = output<void>();
  readonly statusToggled = output<ApplicationStatus>();
  readonly engagementToggled = output<Engagement>();
  readonly appliedPeriodChange = output<AppliedPeriod>();
  readonly filtersCleared = output<void>();
  readonly refreshClicked = output<void>();
  readonly addClicked = output<void>();

  protected readonly sortFields = SORT_FIELDS;
  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly engagements = ENGAGEMENTS;
  protected readonly appliedPeriods = APPLIED_PERIODS;

  protected sortOptions(translate: (key: string) => string): SortOption[] {
    return this.sortFields.map((field) => ({
      value: field,
      label: translate(`applications.sort.${field}`),
    }));
  }

  protected onQueryInput(event: Event): void {
    this.queryChange.emit((event.target as HTMLInputElement).value);
  }

  protected onQueryEscape(event: Event): void {
    if (!this.query()) return;
    event.preventDefault();
    this.cleared.emit();
  }

  protected onSortFieldChange(value: string): void {
    this.sortFieldChange.emit(value as SortField);
  }
}
