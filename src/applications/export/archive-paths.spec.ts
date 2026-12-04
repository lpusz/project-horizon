import {
  applicationFolderName,
  deduplicateFileName,
  formatBackupFileName,
  sanitizeArchiveFileName,
} from './archive-paths.js';

describe('archive-paths', () => {
  it('formats backup filenames in UTC as horizon-backup-YYYY-MM-DD-HHmm.zip', () => {
    const date = new Date('2026-04-09T07:05:42.000Z');
    expect(formatBackupFileName(date)).toBe(
      'horizon-backup-2026-04-09-0705.zip',
    );
  });

  it('builds readable, sanitized folder names with Polish diacritics and special characters', () => {
    expect(
      applicationFolderName({
        id: 'A1B2C3D4-5678-9012-3456-789012345678',
        appliedOn: '2026-02-14',
        company: 'Żółć & Spółka / Sp. z o.o.',
        position: 'Senior C++ / Node.js Lead (Łódź)',
      }),
    ).toBe(
      '2026-02-14-zolc-spolka-sp-z-o-o-senior-c-node-js-lead-lodz-a1b2c3d4',
    );
  });

  it('falls back to safe defaults when company or position has no ASCII letters', () => {
    expect(
      applicationFolderName({
        id: '12345678-0000-0000-0000-000000000000',
        appliedOn: '2026-01-01',
        company: '!!!',
        position: '///',
      }),
    ).toBe('2026-01-01-company-position-12345678');
  });

  it('sanitizes dangerous archive file names', () => {
    expect(sanitizeArchiveFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeArchiveFileName('CV: <2026>?.pdf')).toBe('CV_ _2026__.pdf');
    expect(sanitizeArchiveFileName('   ...   ')).toBe('file');
  });

  it('deduplicates colliding filenames case-insensitively while preserving extensions', () => {
    const used = new Set<string>();
    expect(deduplicateFileName('cv.pdf', used)).toBe('cv.pdf');
    expect(deduplicateFileName('CV.PDF', used)).toBe('CV-2.PDF');
    expect(deduplicateFileName('cv.pdf', used)).toBe('cv-3.pdf');
    expect(deduplicateFileName('notes', used)).toBe('notes');
    expect(deduplicateFileName('notes', used)).toBe('notes-2');
  });
});
