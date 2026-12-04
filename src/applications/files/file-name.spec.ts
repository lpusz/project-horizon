import { contentDisposition, sanitizeFileName } from './file-name.js';

describe('sanitizeFileName', () => {
  it('keeps only the base name', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFileName('C:\\Users\\x\\cv.pdf')).toBe('cv.pdf');
  });

  it('drops control characters and falls back for an empty name', () => {
    expect(sanitizeFileName('cv\u0000\n.pdf')).toBe('cv.pdf');
    expect(sanitizeFileName('   ')).toBe('file');
    expect(sanitizeFileName('')).toBe('file');
  });

  it('limits the length to 255 characters', () => {
    expect(sanitizeFileName(`${'a'.repeat(300)}.pdf`)).toHaveLength(255);
  });
});

describe('contentDisposition', () => {
  it('is always an attachment with an ASCII fallback and an RFC 5987 name', () => {
    const header = contentDisposition('CV Łukasz.pdf');
    expect(header).toContain('attachment;');
    expect(header).toContain('filename="CV _ukasz.pdf"');
    expect(header).toContain("filename*=UTF-8''CV%20%C5%81ukasz.pdf");
  });

  it('supports inline disposition with an ASCII fallback and an RFC 5987 name', () => {
    const header = contentDisposition('CV — Łukasz (2026).pdf', 'inline');
    expect(header).toMatch(/^inline;/);
    expect(header).toContain('filename="CV _ _ukasz (2026).pdf"');
    expect(header).toContain(
      "filename*=UTF-8''CV%20%E2%80%94%20%C5%81ukasz%20%282026%29.pdf",
    );
  });

  it('cannot be broken out of with quotes or backslashes', () => {
    const header = contentDisposition('a"b\\c.pdf');
    expect(header.match(/filename="([^"]*)"/)?.[1]).toBe('a_b_c.pdf');
    expect(header).toContain("filename*=UTF-8''a%22b%5Cc.pdf");
  });
});
