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
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './list-toolbar.html',
})
export class ListToolbar {
  private readonly host = inject(ElementRef<HTMLElement>);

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
  protected readonly filtersOpen = signal(false);

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.filtersOpen()) return;
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.filtersOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected onDocumentEscape(): void {
    if (this.filtersOpen()) this.filtersOpen.set(false);
  }

  protected toggleFilters(): void {
    this.filtersOpen.update((open) => !open);
  }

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
