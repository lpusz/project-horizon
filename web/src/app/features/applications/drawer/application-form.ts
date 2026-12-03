import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  inject,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import {
  APPLICATION_STATUSES,
  ApplicationDetails,
  ApplicationInput,
  EMPLOYMENT_TYPES,
  ENGAGEMENTS,
  EmploymentType,
  POSITION_CATEGORIES,
  PositionCategory,
  WORK_MODES,
  WorkMode,
} from '../data/applications.types';
import { todayIso } from '../lib/dates';

const HTTP_URL = /^https?:\/\/\S+$/i;

@Component({
  selector: 'app-application-form',
  imports: [ReactiveFormsModule, TranslocoDirective],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './application-form.html',
})
export class ApplicationForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly initial = input<ApplicationDetails | null>(null);
  readonly saving = input(false);
  readonly error = input(false);

  readonly submitted = output<ApplicationInput>();
  readonly cancelled = output<void>();
  readonly closed = output<void>();

  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly engagements = ENGAGEMENTS;
  protected readonly categories = POSITION_CATEGORIES;
  protected readonly employmentTypes = EMPLOYMENT_TYPES;
  protected readonly workModes = WORK_MODES;

  protected readonly form = this.fb.group({
    company: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    position: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    status: this.fb.control<ApplicationInput['status']>('no_response'),
    engagement: this.fb.control<ApplicationInput['engagement']>('medium'),
    appliedOn: [todayIso(), Validators.required],
    positionCategory: this.fb.control<PositionCategory | null>(null),
    salary: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100_000_000)]),
    employmentTypes: this.fb.control<EmploymentType[]>([]),
    workModes: this.fb.control<WorkMode[]>([]),
    jobUrl: ['', [Validators.pattern(HTTP_URL), Validators.maxLength(2048)]],
    notes: ['', Validators.maxLength(50_000)],
    jobDescription: ['', Validators.maxLength(50_000)],
  });

  private readonly companyInput = viewChild<ElementRef<HTMLInputElement>>('companyInput');

  constructor() {
    afterNextRender(() => {
      if (!this.initial()) this.companyInput()?.nativeElement.focus();
    });
  }

  ngOnInit(): void {
    const initial = this.initial();
    if (!initial) return;
    this.form.reset({ ...initial, jobUrl: initial.jobUrl ?? '' });
  }

  isDirty(): boolean {
    return this.form.dirty;
  }

  protected showsError(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected setCategory(category: PositionCategory): void {
    const control = this.form.controls.positionCategory;
    control.setValue(control.value === category ? null : category);
    control.markAsDirty();
  }

  protected toggleEmployment(value: EmploymentType): void {
    this.toggleIn(this.form.controls.employmentTypes, value);
  }

  protected toggleWorkMode(value: WorkMode): void {
    this.toggleIn(this.form.controls.workModes, value);
  }

  private toggleIn<T extends string>(control: FormControl<T[]>, value: T): void {
    control.setValue(
      control.value.includes(value)
        ? control.value.filter((item) => item !== value)
        : [...control.value, value],
    );
    control.markAsDirty();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.submitted.emit({
      ...value,
      company: value.company.trim(),
      position: value.position.trim(),
      salary: value.salary,
      jobUrl: value.jobUrl.trim() || null,
    });
  }
}
