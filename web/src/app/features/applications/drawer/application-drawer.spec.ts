import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import pl from '../../../../../public/i18n/pl.json';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { ApplicationsApi } from '../data/applications.api';
import { ApplicationDetails } from '../data/applications.types';
import { ApplicationDrawer } from './application-drawer';

const details: ApplicationDetails = {
  id: 'a1',
  company: 'Acme Corp',
  position: 'Backend Developer',
  appliedOn: '2026-01-05',
  status: 'in_progress',
  engagement: 'high',
  positionCategory: 'employee',
  salary: 15000,
  employmentTypes: ['b2b'],
  workModes: ['remote'],
  jobUrl: 'https://example.com/job',
  jobDescription: '## Requirements\n\n- TypeScript',
  notes: 'Remember to **ask about the team**.',
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-02-03T14:30:00.000Z',
  history: [],
  links: [],
  files: [],
};

describe('ApplicationDrawer', () => {
  const api = { get: vi.fn(), create: vi.fn(), update: vi.fn() };
  let fixture: ComponentFixture<ApplicationDrawer>;
  let host: HTMLElement;
  let store: ApplicationDrawerStore;

  const text = () => host.textContent ?? '';
  const escape = async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
  };
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  beforeEach(async () => {
    Object.values(api).forEach((fn) => fn.mockReset());
    api.get.mockReturnValue(of(details));
    await TestBed.configureTestingModule({
      imports: [
        ApplicationDrawer,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [ApplicationDrawerStore, { provide: ApplicationsApi, useValue: api }],
    }).compileComponents();
    store = TestBed.inject(ApplicationDrawerStore);
    fixture = TestBed.createComponent(ApplicationDrawer);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('renders nothing while closed', () => {
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows the properties, the last update and Markdown notes in view mode', async () => {
    store.openView('a1');
    await fixture.whenStable();
    expect(text()).toContain('Backend Developer');
    expect(text()).toContain('Ostatnia aktualizacja');
    expect(text()).toMatch(/03\.02\.2026 \d{2}:\d{2}/);
    expect(text()).toContain('15');
    expect(text()).toContain('B2B');
    expect(text()).toContain('Remote');
    expect(host.querySelector('a[href="https://example.com/job"]')?.getAttribute('rel')).toContain(
      'noopener',
    );
    expect(host.querySelector('a[target="_blank"]')).not.toBeNull();
    expect(host.querySelector('strong')?.textContent).toBe('ask about the team');
  });

  it('keeps the job description collapsed by default', async () => {
    store.openView('a1');
    await fixture.whenStable();
    const collapse = host.querySelector('details') as HTMLDetailsElement;
    expect(collapse.open).toBe(false);
    expect(collapse.textContent).toContain('Requirements');
  });

  it('closes on Esc and on Zamknij', async () => {
    store.openView('a1');
    await fixture.whenStable();
    await escape();
    expect(store.mode()).toBe('closed');

    store.openView('a1');
    await fixture.whenStable();
    button('Zamknij').click();
    await fixture.whenStable();
    expect(store.mode()).toBe('closed');
  });

  it('switches to the form with Edytuj and back with Anuluj', async () => {
    store.openView('a1');
    await fixture.whenStable();
    button('Edytuj').click();
    await fixture.whenStable();
    expect(host.querySelector('#company')).not.toBeNull();
    button('Anuluj').click();
    await fixture.whenStable();
    expect(host.querySelector('#company')).toBeNull();
    expect(store.mode()).toBe('view');
  });

  it('offers file and link attachments while editing, and a hint while creating', async () => {
    store.openEdit('a1');
    await fixture.whenStable();
    expect(host.querySelector('#company')).not.toBeNull();
    expect(button('Dodaj plik')).toBeTruthy();
    expect(button('Dodaj link')).toBeTruthy();

    store.openCreate();
    await fixture.whenStable();
    expect(text()).toContain('Załączniki i linki dodasz po zapisaniu aplikacji.');
    expect(host.querySelector('input[type="file"]')).toBeNull();
  });

  it('closes a pristine form on Esc without asking', async () => {
    store.openCreate();
    await fixture.whenStable();
    await escape();
    expect(host.querySelector('[role="alertdialog"]')).toBeNull();
    expect(store.mode()).toBe('closed');
  });

  it('asks before discarding unsaved changes on Esc', async () => {
    store.openCreate();
    await fixture.whenStable();
    const company = host.querySelector('#company') as HTMLInputElement;
    company.value = 'Acme';
    company.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    await escape();
    expect(host.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'Odrzucić niezapisane zmiany?',
    );
    expect(store.mode()).toBe('create');

    button('Wróć do edycji').click();
    await fixture.whenStable();
    expect(host.querySelector('[role="alertdialog"]')).toBeNull();
    expect(store.mode()).toBe('create');

    await escape();
    button('Odrzuć zmiany').click();
    await fixture.whenStable();
    expect(store.mode()).toBe('closed');
  });

  it('saves a new application and shows it in view mode', async () => {
    api.create.mockReturnValue(of(details));
    store.openCreate();
    await fixture.whenStable();
    for (const [id, value] of [
      ['company', 'Acme Corp'],
      ['position', 'Backend Developer'],
    ] as const) {
      const input = host.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(store.mode()).toBe('view');
    expect(text()).toContain('Backend Developer');
  });

  it('shows an error and stays in the form when saving fails', async () => {
    api.update.mockReturnValue(
      new (await import('rxjs')).Observable((s) => s.error(new Error('400'))),
    );
    store.openEdit('a1');
    await fixture.whenStable();
    host.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(store.mode()).toBe('edit');
    expect(text()).toContain('Nie udało się zapisać');
  });

  describe('background scroll lock', () => {
    let originalOverflow: string;
    let originalPaddingRight: string;

    beforeEach(() => {
      originalOverflow = document.documentElement.style.overflow;
      originalPaddingRight = document.documentElement.style.paddingRight;
      document.documentElement.style.overflow = '';
      document.documentElement.style.paddingRight = '';
    });

    afterEach(() => {
      document.documentElement.style.overflow = originalOverflow;
      document.documentElement.style.paddingRight = originalPaddingRight;
      vi.restoreAllMocks();
    });

    it('locks background scroll when opened in view, edit, or create mode and unlocks on close', async () => {
      store.openView('a1');
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(host.querySelector('aside')?.classList.contains('overscroll-contain')).toBe(true);
      expect(host.querySelector('.overscroll-contain.overflow-y-auto')).not.toBeNull();

      button('Zamknij').click();
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('');

      store.openCreate();
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(host.querySelector('.overscroll-contain.overflow-y-auto')).not.toBeNull();

      await escape();
      expect(document.documentElement.style.overflow).toBe('');

      store.openEdit('a1');
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('hidden');

      (host.querySelector('[aria-hidden="true"]') as HTMLElement).click();
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('');
    });

    it('compensates for scrollbar width without double-applying across mode switches', async () => {
      document.documentElement.style.paddingRight = '4px';
      vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1200);
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1185);

      store.openView('a1');
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(document.documentElement.style.paddingRight).toBe('19px');

      button('Edytuj').click();
      await fixture.whenStable();
      expect(document.documentElement.style.paddingRight).toBe('19px');

      store.close();
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('');
      expect(document.documentElement.style.paddingRight).toBe('4px');
    });

    it('restores background scroll when destroyed while open', async () => {
      store.openView('a1');
      await fixture.whenStable();
      expect(document.documentElement.style.overflow).toBe('hidden');

      fixture.destroy();
      expect(document.documentElement.style.overflow).toBe('');
    });
  });
});
