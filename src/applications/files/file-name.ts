// RFC 5987 leaves ' ( ) * unescaped in encodeURIComponent; they must be escaped here.
const encodeRfc5987 = (value: string): string =>
  encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

const isPrintable = (char: string): boolean => {
  const code = char.charCodeAt(0);
  return code > 31 && code !== 127;
};

export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = [...base].filter(isPrintable).join('').trim();
  return cleaned.slice(0, 255) || 'file';
}

// Always `attachment`, so an uploaded file is downloaded and never rendered by the browser.
export function contentDisposition(fileName: string): string {
  const fallback = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeRfc5987(fileName)}`;
}
