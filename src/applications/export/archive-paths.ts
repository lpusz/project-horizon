import type { ApplicationRecord } from '../applications.types.js';

const MAX_SLUG_LENGTH = 40;
const MAX_FILENAME_LENGTH = 180;

const pad2 = (value: number): string => String(value).padStart(2, '0');

export function formatBackupFileName(date: Date): string {
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  return `horizon-backup-${year}-${month}-${day}-${hours}${minutes}.zip`;
}

// Normalizes Polish Ł/ł explicitly because it does not decompose under NFD.
function slugifySegment(value: string, fallback: string): string {
  const slug = value
    .replace(/[łŁ]/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
  return slug || fallback;
}

export function applicationFolderName(
  app: Pick<ApplicationRecord, 'appliedOn' | 'company' | 'position' | 'id'>,
): string {
  const company = slugifySegment(app.company, 'company');
  const position = slugifySegment(app.position, 'position');
  const shortId = app.id.slice(0, 8).toLowerCase();
  return `${app.appliedOn}-${company}-${position}-${shortId}`;
}

const isPrintable = (char: string): boolean => {
  const code = char.charCodeAt(0);
  return code > 31 && code !== 127;
};

// Strips path separators, control chars, and Windows-forbidden characters so archives
// extract cleanly across macOS, Linux, and Windows.
export function sanitizeArchiveFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = [...base]
    .filter(isPrintable)
    .join('')
    .replace(/[<>:"|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s]+|[.\s]+$/g, '');
  return cleaned.slice(0, MAX_FILENAME_LENGTH) || 'file';
}

function splitExtension(fileName: string): { stem: string; ext: string } {
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0 || dot === fileName.length - 1) {
    return { stem: fileName, ext: '' };
  }
  return { stem: fileName.slice(0, dot), ext: fileName.slice(dot) };
}

export function deduplicateFileName(
  rawName: string,
  usedLowercase: Set<string>,
): string {
  const sanitized = sanitizeArchiveFileName(rawName);
  const initialKey = sanitized.toLowerCase();
  if (!usedLowercase.has(initialKey)) {
    usedLowercase.add(initialKey);
    return sanitized;
  }
  const { stem, ext } = splitExtension(sanitized);
  let counter = 2;
  while (true) {
    const suffix = `-${counter}`;
    const candidate = `${stem.slice(0, MAX_FILENAME_LENGTH - suffix.length - ext.length)}${suffix}${ext}`;
    const key = candidate.toLowerCase();
    if (!usedLowercase.has(key)) {
      usedLowercase.add(key);
      return candidate;
    }
    counter += 1;
  }
}
