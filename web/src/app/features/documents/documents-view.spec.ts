import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { DocumentsApi } from './data/documents.api';
import { UserDocument } from './data/documents.types';
import { DocumentsView } from './documents-view';
import { PdfThumbnailRenderer } from './lib/pdf-thumbnail';

const makeDoc = (overrides: Partial<UserDocument> = {}): UserDocument => ({
  id: 'file-1',
  fileName: 'CV-2026.pdf',
  contentType: 'application/pdf',
  sizeBytes: 245_760,
  createdAt: '2026-02-15T10:30:00.000Z',
  applicationId: 'app-1',
  company: 'Acme Corp',
  position: 'Staff Engineer',
  appliedOn: '2026-02-10',
  applicationStatus: 'in_progress',
  ...overrides,
});

const ALL_SIX_TYPES: UserDocument[] = [
  makeDoc({ id: 'f1', fileName: 'cv.pdf', contentType: 'application/pdf', company: 'Acme' }),
  makeDoc({ id: 'f2', fileName: 'cert.png', contentType: 'image/png', company: 'Beta' }),
  makeDoc({ id: 'f3', fileName: 'photo.jpg', contentType: 'image/jpeg', company: 'Gamma' }),
  makeDoc({ id: 'f4', fileName: 'shot.webp', contentType: 'image/webp', company: 'Delta' }),
  makeDoc({
    id: 'f5',
    fileName: 'cover.docx',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    company: 'Epsilon',
  }),
  makeDoc({
    id: 'f6',
    fileName: 'task.odt',
    contentType: 'application/vnd.oasis.opendocument.text',
    company: 'Zeta',
  }),
];

describe('DocumentsView', () => {
  const api = {
    list: vi.fn(),
    fileUrl: vi.fn(
      (appId: string, fileId: string, inline: boolean) =>
        `/api/applications/${appId}/files/${fileId}${inline ? '?disposition=inline' : ''}`,
    ),
  };
  const pdfRenderer = {
    renderFirstPage: vi.fn(),
  };

  let fixture: ComponentFixture<DocumentsView>;
  let host: HTMLElement;

  const text = () => host.textContent ?? '';
  const render = async () => {
    fixture = TestBed.createComponent(DocumentsView);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    api.list.mockReset().mockReturnValue(of({ items: [], totalCount: 0 }));
    pdfRenderer.renderFirstPage.mockReset().mockResolvedValue('data:image/webp;base64,AAAA');

    await TestBed.configureTestingModule({
      imports: [
        DocumentsView,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [
        { provide: DocumentsApi, useValue: api },
        { provide: PdfThumbnailRenderer, useValue: pdfRenderer },
      ],
    }).compileComponents();
  });

  it('renders all 6 MIME types with badges, valid formatted date, and correct inline vs download links', async () => {
    api.list.mockReturnValue(of({ items: ALL_SIX_TYPES, totalCount: ALL_SIX_TYPES.length }));
    await render();

    const cards = Array.from(host.querySelectorAll('app-document-card'));
    expect(cards).toHaveLength(6);

    for (const badge of ['PDF', 'PNG', 'JPG', 'WEBP', 'DOCX', 'ODT']) {
      expect(text()).toContain(badge);
    }

    // Regression check for #45: date must be formatted as DD.MM.YYYY, never "undefined.undefined".
    expect(text()).not.toContain('undefined');
    expect(text()).toContain('15.02.2026');

    const links = cards.map((card) => card.querySelector('a') as HTMLAnchorElement);
    expect(links.every((a) => a.target === '_blank' && a.rel === 'noopener noreferrer')).toBe(true);

    // PDF + 3 raster image types open inline
    expect(links[0]?.getAttribute('href')).toBe(
      '/api/applications/app-1/files/f1?disposition=inline',
    );
    expect(links[1]?.getAttribute('href')).toBe(
      '/api/applications/app-1/files/f2?disposition=inline',
    );
    expect(links[2]?.getAttribute('href')).toBe(
      '/api/applications/app-1/files/f3?disposition=inline',
    );
    expect(links[3]?.getAttribute('href')).toBe(
      '/api/applications/app-1/files/f4?disposition=inline',
    );
    // DOCX + ODT trigger attachment download
    expect(links[4]?.getAttribute('href')).toBe('/api/applications/app-1/files/f5');
    expect(links[5]?.getAttribute('href')).toBe('/api/applications/app-1/files/f6');
  });

  it('renders a PDF thumbnail and falls back gracefully when rendering fails', async () => {
    api.list.mockReturnValue(of({ items: [makeDoc()], totalCount: 1 }));
    await render();
    expect(pdfRenderer.renderFirstPage).toHaveBeenCalledWith(
      '/api/applications/app-1/files/file-1?disposition=inline',
      expect.any(AbortSignal),
    );
    expect(host.querySelector('img[src="data:image/webp;base64,AAAA"]')).toBeTruthy();

    pdfRenderer.renderFirstPage.mockRejectedValueOnce(new Error('corrupt pdf'));
    await render();
    expect(host.querySelector('img[src="data:image/webp;base64,AAAA"]')).toBeNull();
    expect(text()).toContain('CV-2026.pdf');
  });

  it('supports multi-select type checkboxes in Filtry, sort field + asc/desc order, search, and reset', async () => {
    api.list.mockReturnValue(of({ items: [makeDoc()], totalCount: 2 }));
    await render();

    // Open the Filtry popover (matching Lista)
    const filtersButton = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Filtry'),
    ) as HTMLButtonElement;
    filtersButton.click();
    await fixture.whenStable();

    // Multi-select checkboxes without an "Wszystkie" option
    const checkboxes = Array.from(
      host.querySelectorAll('input[type="checkbox"]'),
    ) as HTMLInputElement[];
    expect(checkboxes).toHaveLength(3);
    expect(text()).not.toContain('Wszystkie');

    api.list.mockClear();
    api.list.mockReturnValue(of({ items: [makeDoc()], totalCount: 2 }));
    checkboxes[0]!.dispatchEvent(new Event('change')); // PDF
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: undefined,
      types: ['pdf'],
      sort: 'uploadedAt',
      order: 'desc',
    });

    api.list.mockReturnValue(of({ items: [], totalCount: 2 }));
    checkboxes[1]!.dispatchEvent(new Event('change')); // + Obrazy
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: undefined,
      types: ['pdf', 'image'],
      sort: 'uploadedAt',
      order: 'desc',
    });
    expect(text()).toContain('Brak dokumentów spełniających kryteria');

    const resetBtn = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Wyczyść filtry',
    ) as HTMLButtonElement;
    api.list.mockReturnValue(of({ items: [makeDoc()], totalCount: 2 }));
    resetBtn.click();
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: undefined,
      types: [],
      sort: 'uploadedAt',
      order: 'desc',
    });

    const sortSelect = host.querySelector('select') as HTMLSelectElement;
    sortSelect.value = 'appliedOn';
    sortSelect.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: undefined,
      types: [],
      sort: 'appliedOn',
      order: 'desc',
    });

    const orderToggle = host.querySelector(
      'button[aria-label="Zmień kierunek sortowania"]',
    ) as HTMLButtonElement;
    orderToggle.click();
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: undefined,
      types: [],
      sort: 'appliedOn',
      order: 'asc',
    });

    const search = host.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'Acme';
    search.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();
    expect(api.list).toHaveBeenLastCalledWith({
      q: 'Acme',
      types: [],
      sort: 'appliedOn',
      order: 'asc',
    });
  });

  it('shows empty state when totalCount is 0 and error state with retry', async () => {
    api.list.mockReturnValueOnce(throwError(() => new Error('down')));
    await render();
    expect(text()).toContain('Nie udało się pobrać dokumentów');

    api.list.mockReturnValueOnce(of({ items: [], totalCount: 0 }));
    const retry = Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Spróbuj ponownie',
    ) as HTMLButtonElement;
    retry.click();
    await fixture.whenStable();
    expect(text()).toContain('Nie masz jeszcze żadnych dokumentów');
  });

  it('emits openApplication when clicking the secondary card icon button', async () => {
    api.list.mockReturnValue(of({ items: [makeDoc({ applicationId: 'app-42' })], totalCount: 1 }));
    await render();
    const emitted: string[] = [];
    fixture.componentInstance.openApplication.subscribe((id) => emitted.push(id));

    const openBtn = host.querySelector(
      'button[aria-label="Otwórz aplikację"]',
    ) as HTMLButtonElement;
    expect(openBtn).toBeTruthy();
    expect(openBtn.textContent?.trim()).toBe('');
    openBtn.click();
    expect(emitted).toEqual(['app-42']);
  });
});
