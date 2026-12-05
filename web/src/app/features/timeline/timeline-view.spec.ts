import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { TimelineApi } from './data/timeline.api';
import { TimelineApplication, TimelineResponse } from './data/timeline.types';
import { TimelineView } from './timeline-view';

const TODAY = '2026-12-04';

const sampleApps: TimelineApplication[] = [
  {
    id: 'wait-1',
    company: 'Fresh Co',
    position: 'Frontend Dev',
    appliedOn: '2026-11-29', // 5 days ago -> waiting
    status: 'no_response',
    engagement: 'medium',
    reachedProcessAt: null,
    updatedAt: '2026-11-29T10:00:00.000Z',
    history: [],
  },
  {
    id: 'followup-1',
    company: 'FollowUp Labs',
    position: 'Backend Dev',
    appliedOn: '2026-11-16', // 18 days ago -> follow_up
    status: 'no_response',
    engagement: 'high',
    reachedProcessAt: null,
    updatedAt: '2026-11-16T10:00:00.000Z',
    history: [{ id: 'h1', occurredOn: '2026-11-20', content: 'CV confirmed' }],
  },
  {
    id: 'stale-1',
    company: 'Ghost Corp',
    position: 'Staff Dev',
    appliedOn: '2026-10-30', // 35 days ago -> stale
    status: 'no_response',
    engagement: 'low',
    reachedProcessAt: null,
    updatedAt: '2026-10-30T10:00:00.000Z',
    history: [],
  },
  {
    id: 'proc-1',
    company: 'Active Inc',
    position: 'Tech Lead',
    appliedOn: '2026-11-20',
    status: 'in_progress',
    engagement: 'high',
    reachedProcessAt: '2026-11-23T09:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    history: [{ id: 'h2', occurredOn: '2026-12-10', content: 'Final round scheduled' }],
  },
];

describe('TimelineView', () => {
  const api = { get: vi.fn() };
  let fixture: ComponentFixture<TimelineView>;
  let host: HTMLElement;

  const text = () => host.textContent ?? '';
  const buttonContaining = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    ) as HTMLButtonElement;

  const render = async (
    response: TimelineResponse = { items: sampleApps, totalApplications: 4 },
  ) => {
    api.get.mockReturnValue(of(response));
    fixture = TestBed.createComponent(TimelineView);
    fixture.componentRef.setInput('todayOverride', TODAY);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    api.get.mockReset();
    await TestBed.configureTestingModule({
      imports: [
        TimelineView,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [{ provide: TimelineApi, useValue: api }],
    }).compileComponents();
  });

  it('shows empty onboarding state when the user has 0 applications', async () => {
    await render({ items: [], totalApplications: 0 });
    expect(text()).toContain('Brak aplikacji na osi czasu');
    expect(buttonContaining('Dodaj pierwszą aplikację')).toBeTruthy();
  });

  it('shows contextual no-results state when only finished applications exist and toggles includeFinished', async () => {
    await render({ items: [], totalApplications: 2 });
    expect(text()).toContain('Brak aktywnych aplikacji');
    expect(text()).not.toContain('Dodaj pierwszą aplikację');

    api.get.mockReturnValue(
      of({
        items: [
          {
            ...sampleApps[0]!,
            id: 'closed-1',
            company: 'Finished Co',
            status: 'closed',
          },
        ],
        totalApplications: 2,
      }),
    );

    const toggle = host.querySelector('input[type="checkbox"]') as HTMLInputElement;
    toggle.click();
    await fixture.whenStable();
    expect(api.get).toHaveBeenLastCalledWith({ includeFinished: true });
    expect(text()).toContain('Finished Co');
  });

  it('filters rows with multi-select Filtry checkboxes and emits openApplication on click', async () => {
    await render();
    expect(text()).toContain('Fresh Co');
    expect(text()).toContain('FollowUp Labs');
    expect(text()).toContain('Ghost Corp');
    expect(text()).toContain('Active Inc');

    buttonContaining('Filtry').click();
    await fixture.whenStable();

    const checkboxFor = (label: string) =>
      Array.from(host.querySelectorAll('label'))
        .find((el) => el.textContent?.includes(label))
        ?.querySelector('input[type="checkbox"]') as HTMLInputElement;

    checkboxFor('Do follow-upu').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('FollowUp Labs');
    expect(text()).not.toContain('Ghost Corp');

    // Selecting a second urgency filter shows both
    checkboxFor('Martwe tematy (> 30 dni)').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('FollowUp Labs');
    expect(text()).toContain('Ghost Corp');

    // Unchecking the first leaves only Ghost Corp
    checkboxFor('Do follow-upu').dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text()).toContain('Ghost Corp');
    expect(text()).not.toContain('FollowUp Labs');

    const opened: string[] = [];
    fixture.componentInstance.openApplication.subscribe((id) => opened.push(id));
    buttonContaining('Ghost Corp').click();
    expect(opened).toEqual(['stale-1']);
  });

  it('shows error state and retries on button click', async () => {
    api.get.mockReturnValueOnce(throwError(() => new Error('network')));
    fixture = TestBed.createComponent(TimelineView);
    fixture.componentRef.setInput('todayOverride', TODAY);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(text()).toContain('Nie udało się pobrać osi czasu');

    api.get.mockReturnValueOnce(of({ items: sampleApps, totalApplications: 4 }));
    buttonContaining('Spróbuj ponownie').click();
    await fixture.whenStable();
    expect(text()).toContain('FollowUp Labs');
  });
});
