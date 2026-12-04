import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import pl from '../../../../../public/i18n/pl.json';
import { ApplicationDrawerStore } from '../data/application-drawer.store';
import { ApplicationFile, ApplicationLink } from '../data/applications.types';
import { AttachmentsSection } from './attachments-section';

const file: ApplicationFile = {
  id: 'f1',
  fileName: 'cv.pdf',
  contentType: 'application/pdf',
  sizeBytes: 1536,
  createdAt: '2026-01-05T10:00:00.000Z',
};
const docxFile: ApplicationFile = {
  id: 'f2',
  fileName: 'cover-letter.docx',
  contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  sizeBytes: 2048,
  createdAt: '2026-01-05T10:00:00.000Z',
};
const link: ApplicationLink = {
  id: 'l1',
  label: 'Recording',
  url: 'https://example.com/recording',
  createdAt: '2026-01-05T10:00:00.000Z',
  updatedAt: '2026-01-05T10:00:00.000Z',
};
const failure = (status: number) =>
  new Observable<void>((s) => s.error(new HttpErrorResponse({ status })));

describe('AttachmentsSection', () => {
  const store = {
    uploadFile: vi.fn(),
    removeFile: vi.fn(),
    addLink: vi.fn(),
    updateLink: vi.fn(),
    removeLink: vi.fn(),
    fileUrl: (id: string, disposition: 'attachment' | 'inline' = 'attachment') =>
      disposition === 'inline'
        ? `/api/applications/a1/files/${id}?disposition=inline`
        : `/api/applications/a1/files/${id}`,
  };
  let fixture: ComponentFixture<AttachmentsSection>;
  let host: HTMLElement;

  const render = async (files: ApplicationFile[] = [], links: ApplicationLink[] = []) => {
    fixture = TestBed.createComponent(AttachmentsSection);
    fixture.componentRef.setInput('files', files);
    fixture.componentRef.setInput('links', links);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;
  const choose = async (picked: File) => {
    const input = host.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [picked], configurable: true });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };
  const type = async (selector: string, value: string) => {
    const el = host.querySelector(selector) as HTMLInputElement;
    el.value = value;
    el.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    Object.entries(store).forEach(
      ([, fn]) =>
        typeof fn !== 'function' ||
        !('mockReset' in fn) ||
        fn.mockReset().mockReturnValue(of(undefined)),
    );
    await TestBed.configureTestingModule({
      imports: [
        AttachmentsSection,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [{ provide: ApplicationDrawerStore, useValue: store }],
    }).compileComponents();
  });

  it('lists files with size and a download link, and links that open in a new tab', async () => {
    await render([file], [link]);
    expect(host.textContent).toContain('cv.pdf');
    expect(host.textContent).toContain('1,5 KB');
    const download = host.querySelector('a[download]') as HTMLAnchorElement;
    expect(download.getAttribute('href')).toBe('/api/applications/a1/files/f1');
    const external = host.querySelector(`a[href="${link.url}"]`) as HTMLAnchorElement;
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toContain('noopener');
  });

  it('renders PDF filenames as inline new-tab links and keeps non-PDF filenames as plain text', async () => {
    await render([file, docxFile]);

    const pdfLink = host.querySelector(
      'a[href="/api/applications/a1/files/f1?disposition=inline"]',
    ) as HTMLAnchorElement;
    expect(pdfLink).not.toBeNull();
    expect(pdfLink.textContent?.trim()).toBe('cv.pdf');
    expect(pdfLink.getAttribute('target')).toBe('_blank');
    expect(pdfLink.getAttribute('rel')).toContain('noopener');
    expect(pdfLink.getAttribute('rel')).toContain('noreferrer');
    expect(pdfLink.getAttribute('aria-label')).toBe('Otwórz cv.pdf w nowej karcie');
    expect(pdfLink.getAttribute('title')).toBe('Otwórz cv.pdf w nowej karcie');
    expect(pdfLink.className).toContain('cursor-pointer');
    expect(pdfLink.className).toContain('truncate');

    const docxLink = host.querySelector(
      'a[href="/api/applications/a1/files/f2?disposition=inline"]',
    );
    expect(docxLink).toBeNull();
    expect(host.textContent).toContain('cover-letter.docx');

    const downloads = host.querySelectorAll('a[download]');
    expect(downloads).toHaveLength(2);
    expect(downloads[0]?.getAttribute('href')).toBe('/api/applications/a1/files/f1');
    expect(downloads[1]?.getAttribute('href')).toBe('/api/applications/a1/files/f2');
  });

  it('shows empty messages for files and links', async () => {
    await render();
    expect(host.textContent).toContain('Brak plików.');
    expect(host.textContent).toContain('Brak linków.');
  });

  it('uploads the chosen file', async () => {
    await render();
    const pdf = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    await choose(pdf);
    expect(store.uploadFile).toHaveBeenCalledWith(pdf);
  });

  it('refuses a file over 10 MB without sending it', async () => {
    await render();
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.pdf', {
      type: 'application/pdf',
    });
    await choose(big);
    expect(store.uploadFile).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Plik jest za duży');
  });

  it.each([
    [413, 'Plik jest za duży'],
    [400, 'Ten typ pliku nie jest dozwolony'],
    [500, 'Nie udało się zapisać załącznika.'],
  ])('explains an upload failing with %i', async (status, message) => {
    store.uploadFile.mockReturnValue(failure(status));
    await render();
    await choose(new File(['x'], 'cv.pdf'));
    expect(host.textContent).toContain(message);
  });

  it('adds a link with a label and url', async () => {
    await render();
    button('Dodaj link').click();
    await fixture.whenStable();
    await type('#link-label', ' Recording ');
    await type('#link-url', 'https://example.com/recording');
    button('Zapisz').click();
    await fixture.whenStable();
    expect(store.addLink).toHaveBeenCalledWith({
      label: 'Recording',
      url: 'https://example.com/recording',
    });
  });

  it('rejects a link without a label or with a javascript: url', async () => {
    await render();
    button('Dodaj link').click();
    await fixture.whenStable();
    await type('#link-label', 'Bad');
    await type('#link-url', 'javascript:alert(1)');
    button('Zapisz').click();
    await fixture.whenStable();
    expect(store.addLink).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Podaj nazwę i poprawny adres');
  });

  it('edits a link in place', async () => {
    await render([], [link]);
    button('Edytuj').click();
    await fixture.whenStable();
    await type('#link-label', 'Renamed');
    button('Zapisz').click();
    await fixture.whenStable();
    expect(store.updateLink).toHaveBeenCalledWith('l1', { label: 'Renamed', url: link.url });
  });

  it('asks before deleting a file, then deletes it', async () => {
    await render([file]);
    button('Usuń').click();
    await fixture.whenStable();
    expect(store.removeFile).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alertdialog"]')?.textContent).toContain('cv.pdf');
    const confirm = Array.from(host.querySelectorAll('[role="alertdialog"] button')).find(
      (b) => b.textContent?.trim() === 'Usuń',
    ) as HTMLButtonElement;
    confirm.click();
    await fixture.whenStable();
    expect(store.removeFile).toHaveBeenCalledWith('f1');
  });

  it('deletes a link after confirmation', async () => {
    await render([], [link]);
    button('Usuń').click();
    await fixture.whenStable();
    const confirm = Array.from(host.querySelectorAll('[role="alertdialog"] button')).find(
      (b) => b.textContent?.trim() === 'Usuń',
    ) as HTMLButtonElement;
    confirm.click();
    await fixture.whenStable();
    expect(store.removeLink).toHaveBeenCalledWith('l1');
  });
});
