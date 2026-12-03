import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import pl from '../../../../../public/i18n/pl.json';
import { ApplicationDetails, ApplicationInput } from '../data/applications.types';
import { todayIso } from '../lib/dates';
import { ApplicationForm } from './application-form';

describe('ApplicationForm', () => {
  let fixture: ComponentFixture<ApplicationForm>;
  let host: HTMLElement;
  let submitted: ApplicationInput[];

  const render = async (initial: ApplicationDetails | null = null) => {
    fixture = TestBed.createComponent(ApplicationForm);
    fixture.componentRef.setInput('initial', initial);
    submitted = [];
    fixture.componentInstance.submitted.subscribe((value) => submitted.push(value));
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  const field = <T extends HTMLElement>(id: string) => host.querySelector(`#${id}`) as T;
  const type = async (id: string, value: string) => {
    const el = field<HTMLInputElement>(id);
    el.value = value;
    el.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const click = async (label: string) => {
    const button = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    );
    button?.click();
    await fixture.whenStable();
  };
  const submit = async () => {
    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ApplicationForm,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
    }).compileComponents();
  });

  it('starts a new application with the documented defaults', async () => {
    await render();
    expect(host.textContent).toContain('Nowa aplikacja');
    expect(field<HTMLSelectElement>('status').value).toBe('no_response');
    expect(field<HTMLSelectElement>('engagement').value).toBe('medium');
    expect(field<HTMLInputElement>('appliedOn').value).toBe(todayIso());
    expect(document.activeElement).toBe(field('company'));
  });

  it('keeps required fields in the first section, before the optional ones', async () => {
    await render();
    const ids = Array.from(host.querySelectorAll('input, select, textarea')).map((el) => el.id);
    expect(ids.indexOf('company')).toBeLessThan(ids.indexOf('salary'));
    expect(ids.indexOf('appliedOn')).toBeLessThan(ids.indexOf('notes'));
    expect(ids.indexOf('notes')).toBeLessThan(ids.indexOf('jobDescription'));
  });

  it('does not submit and explains why when required fields are empty', async () => {
    await render();
    await submit();
    expect(submitted).toEqual([]);
    expect(host.textContent).toContain('Pole jest wymagane');
    expect(field('company').getAttribute('aria-invalid')).toBe('true');
  });

  it('rejects a negative salary and a non-http url', async () => {
    await render();
    await type('company', 'Acme Corp');
    await type('position', 'Backend Developer');
    await type('salary', '-5');
    await type('jobUrl', 'ftp://example.com/job');
    await submit();
    expect(submitted).toEqual([]);
    expect(host.textContent).toContain('Podaj kwotę większą lub równą zero');
    expect(host.textContent).toContain('Podaj poprawny adres');
  });

  it('submits the values with toggled chips and the category deselected again', async () => {
    await render();
    await type('company', '  Acme Corp ');
    await type('position', 'Backend Developer');
    await type('salary', '15000');
    await type('jobUrl', 'https://example.com/job');
    await type('notes', '**Ask about the team**');
    await click('Manager');
    await click('B2B');
    await click('Remote');
    await click('Hybrid');
    await click('Hybrid');
    await click('Manager');
    await submit();

    expect(submitted).toEqual([
      {
        company: 'Acme Corp',
        position: 'Backend Developer',
        appliedOn: todayIso(),
        status: 'no_response',
        engagement: 'medium',
        positionCategory: null,
        salary: 15000,
        employmentTypes: ['b2b'],
        workModes: ['remote'],
        jobUrl: 'https://example.com/job',
        jobDescription: '',
        notes: '**Ask about the team**',
      },
    ]);
  });

  it('marks chips as pressed for assistive technology', async () => {
    await render();
    await click('Remote');
    const remote = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Remote',
    );
    expect(remote?.getAttribute('aria-pressed')).toBe('true');
  });

  it('prefills an existing application when editing', async () => {
    await render({
      id: 'a1',
      company: 'Globex',
      position: 'Engineer',
      appliedOn: '2026-01-05',
      status: 'offer',
      engagement: 'high',
      positionCategory: 'manager',
      salary: 20000,
      employmentTypes: ['uop'],
      workModes: ['onsite'],
      jobUrl: null,
      jobDescription: 'Ad text',
      notes: 'My notes',
      createdAt: '2026-01-05T10:00:00.000Z',
      updatedAt: '2026-01-05T10:00:00.000Z',
      history: [],
      links: [],
      files: [],
    });
    expect(host.textContent).toContain('Edytuj aplikację');
    expect(field<HTMLInputElement>('company').value).toBe('Globex');
    expect(field<HTMLSelectElement>('status').value).toBe('offer');
    expect(field<HTMLInputElement>('salary').value).toBe('20000');
    expect(field<HTMLTextAreaElement>('notes').value).toBe('My notes');
    expect(fixture.componentInstance.isDirty()).toBe(false);
  });
});
