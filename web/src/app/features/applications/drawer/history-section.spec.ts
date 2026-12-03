import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import pl from '../../../../../public/i18n/pl.json';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { HistoryEntry } from '../data/applications.types';
import { todayIso } from '../lib/dates';
import { HistorySection } from './history-section';

const entry = (id: string, occurredOn: string, content: string): HistoryEntry => ({
  id,
  occurredOn,
  content,
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-01-05T10:00:00.000Z',
});

describe('HistorySection', () => {
  const store = { addHistory: vi.fn(), updateHistory: vi.fn(), removeHistory: vi.fn() };
  let fixture: ComponentFixture<HistorySection>;
  let host: HTMLElement;

  const render = async (entries: HistoryEntry[]) => {
    fixture = TestBed.createComponent(HistorySection);
    fixture.componentRef.setInput('entries', entries);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };
  const type = async (selector: string, value: string) => {
    const el = host.querySelector(selector) as HTMLInputElement;
    el.value = value;
    el.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  beforeEach(async () => {
    Object.values(store).forEach((fn) => fn.mockReset().mockReturnValue(of(undefined)));
    await TestBed.configureTestingModule({
      imports: [
        HistorySection,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [{ provide: ApplicationDrawerStore, useValue: store }],
    }).compileComponents();
  });

  it('renders the entries as Markdown in the order it is given, with their dates', async () => {
    await render([
      entry('2', '2026-02-10', 'Offer **received**'),
      entry('1', '2026-01-06', 'Screening call'),
    ]);
    const items = Array.from(host.querySelectorAll('li'));
    expect(items[0]?.textContent).toContain('10.02.2026');
    expect(items[0]?.querySelector('strong')?.textContent).toBe('received');
    expect(items[1]?.textContent).toContain('06.01.2026');
  });

  it('says so when there is no history', async () => {
    await render([]);
    expect(host.textContent).toContain('Brak wpisów w historii.');
  });

  it("adds an entry with today's date and clears the draft", async () => {
    await render([]);
    expect(button('Dodaj wpis').disabled).toBe(true);
    await type('#history-content', '  Recruiter replied  ');
    button('Dodaj wpis').click();
    await fixture.whenStable();
    expect(store.addHistory).toHaveBeenCalledWith({
      occurredOn: todayIso(),
      content: 'Recruiter replied',
    });
    expect((host.querySelector('#history-content') as HTMLTextAreaElement).value).toBe('');
  });

  it('keeps the draft and shows an error when adding fails', async () => {
    store.addHistory.mockReturnValue(new Observable((s) => s.error(new Error('500'))));
    await render([]);
    await type('#history-content', 'Recruiter replied');
    button('Dodaj wpis').click();
    await fixture.whenStable();
    expect(host.textContent).toContain('Nie udało się zapisać wpisu.');
    expect((host.querySelector('#history-content') as HTMLTextAreaElement).value).toBe(
      'Recruiter replied',
    );
  });

  it('edits an entry inline', async () => {
    await render([entry('1', '2026-01-06', 'Screening call')]);
    button('Edytuj').click();
    await fixture.whenStable();
    await type('textarea[aria-label="Treść wpisu"]', 'Screening call, rescheduled');
    button('Zapisz').click();
    await fixture.whenStable();
    expect(store.updateHistory).toHaveBeenCalledWith('1', {
      occurredOn: '2026-01-06',
      content: 'Screening call, rescheduled',
    });
  });

  it('asks before deleting an entry', async () => {
    await render([entry('1', '2026-01-06', 'Screening call')]);
    button('Usuń').click();
    await fixture.whenStable();
    expect(store.removeHistory).not.toHaveBeenCalled();
    const confirm = Array.from(host.querySelectorAll('[role="alertdialog"] button')).find(
      (b) => b.textContent?.trim() === 'Usuń',
    ) as HTMLButtonElement;
    confirm.click();
    await fixture.whenStable();
    expect(store.removeHistory).toHaveBeenCalledWith('1');
  });
});
