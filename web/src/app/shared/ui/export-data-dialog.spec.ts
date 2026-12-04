import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Subject, of, throwError } from 'rxjs';
import pl from '../../../../public/i18n/pl.json';
import { DownloadedBackup, ExportApi } from '../../core/export/export.api';
import { ExportDataDialog } from './export-data-dialog';

describe('ExportDataDialog', () => {
  const exportApi = {
    downloadBackup: vi.fn(),
    saveBlob: vi.fn(),
  };

  let fixture: ComponentFixture<ExportDataDialog>;
  let host: HTMLElement;

  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    ) as HTMLButtonElement | undefined;

  const render = async () => {
    fixture = TestBed.createComponent(ExportDataDialog);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  beforeEach(async () => {
    exportApi.downloadBackup.mockReset();
    exportApi.saveBlob.mockReset();
    await TestBed.configureTestingModule({
      imports: [
        ExportDataDialog,
        TranslocoTestingModule.forRoot({
          langs: { pl },
          translocoConfig: { availableLangs: ['pl'], defaultLang: 'pl' },
        }),
      ],
      providers: [{ provide: ExportApi, useValue: exportApi }],
    }).compileComponents();
  });

  it('displays title, description, privacy note, and actions, and closes on cancel', async () => {
    await render();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    expect(host.textContent).toContain('Eksport danych');
    expect(host.textContent).toContain('.zip');
    expect(button('Anuluj')).toBeTruthy();
    expect(button('Pobierz kopię (.zip)')).toBeTruthy();

    button('Anuluj')!.click();
    expect(closed).toHaveBeenCalledTimes(1);
    expect(exportApi.downloadBackup).not.toHaveBeenCalled();
  });

  it('shows loading state while generating, blocks Esc/cancel, then downloads and closes', async () => {
    const pending$ = new Subject<DownloadedBackup>();
    exportApi.downloadBackup.mockReturnValue(pending$);

    await render();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    button('Pobierz kopię (.zip)')!.click();
    await fixture.whenStable();

    expect(button('Generowanie kopii...')).toBeTruthy();
    expect(button('Generowanie kopii...')?.disabled).toBe(true);
    expect(button('Anuluj')?.disabled).toBe(true);

    // Escape and backdrop must not close while export is actively running.
    host
      .querySelector('[role="dialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    (host.querySelector('.modal-backdrop') as HTMLElement).click();
    expect(closed).not.toHaveBeenCalled();

    const blob = new Blob(['zip'], { type: 'application/zip' });
    pending$.next({ blob, fileName: 'horizon-backup-2026-12-04-1500.zip' });
    pending$.complete();
    await fixture.whenStable();

    expect(exportApi.saveBlob).toHaveBeenCalledWith(blob, 'horizon-backup-2026-12-04-1500.zip');
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('shows a readable Polish error on failure and allows retrying', async () => {
    const blob = new Blob(['zip'], { type: 'application/zip' });
    exportApi.downloadBackup
      .mockReturnValueOnce(throwError(() => new Error('500')))
      .mockReturnValueOnce(of({ blob, fileName: 'horizon-backup-2026-12-04-1505.zip' }));

    await render();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    button('Pobierz kopię (.zip)')!.click();
    await fixture.whenStable();

    const alert = host.querySelector('[role="alert"]');
    expect(alert?.textContent?.trim()).toBe(pl.export.error);
    expect(closed).not.toHaveBeenCalled();

    // Retry succeeds and closes dialog.
    button('Pobierz kopię (.zip)')!.click();
    await fixture.whenStable();

    expect(exportApi.saveBlob).toHaveBeenCalledWith(blob, 'horizon-backup-2026-12-04-1505.zip');
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
