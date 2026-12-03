import { formatAmount, formatFileSize } from './format';

describe('format', () => {
  it('separates thousands in amounts', () => {
    expect(formatAmount(15000)).toMatch(/^15\s000$/);
  });

  it('formats file sizes', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1,5 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5 MB');
  });
});
