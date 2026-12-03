export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// Checked against the file's magic numbers, not its name or the type the client declares.
export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
] as const;

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

export const ALLOWED_FILE_TYPE_PATTERN = new RegExp(
  `^(${ALLOWED_FILE_TYPES.map(escapeRegExp).join('|')})$`,
);
