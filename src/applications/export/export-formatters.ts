import type { ExportedApplication, ExportManifest } from './export.types.js';

const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const CSV_HEADERS = [
  'id',
  'company',
  'position',
  'appliedOn',
  'status',
  'engagement',
  'positionCategory',
  'salary',
  'employmentTypes',
  'workModes',
  'jobUrl',
  'historyCount',
  'linksCount',
  'filesCount',
  'notes',
  'jobDescription',
  'reachedProcessAt',
  'createdAt',
  'updatedAt',
] as const;

function neutralizeFormula(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: string | number | null, isText = true): string {
  if (value === null) return '';
  const raw = typeof value === 'number' ? String(value) : value;
  const safe = isText ? neutralizeFormula(raw) : raw;
  if (!/[",\r\n]/.test(safe)) return safe;
  return `"${safe.replace(/"/g, '""')}"`;
}

function applicationRow(app: ExportedApplication): string {
  const cells: string[] = [
    escapeCsvCell(app.id, false),
    escapeCsvCell(app.company),
    escapeCsvCell(app.position),
    escapeCsvCell(app.appliedOn, false),
    escapeCsvCell(app.status, false),
    escapeCsvCell(app.engagement, false),
    escapeCsvCell(app.positionCategory, false),
    escapeCsvCell(app.salary, false),
    escapeCsvCell(app.employmentTypes.join('; '), false),
    escapeCsvCell(app.workModes.join('; '), false),
    escapeCsvCell(app.jobUrl),
    escapeCsvCell(app.history.length, false),
    escapeCsvCell(app.links.length, false),
    escapeCsvCell(app.files.length, false),
    escapeCsvCell(app.notes),
    escapeCsvCell(app.jobDescription),
    escapeCsvCell(app.reachedProcessAt, false),
    escapeCsvCell(app.createdAt, false),
    escapeCsvCell(app.updatedAt, false),
  ];
  return cells.join(',');
}

export function buildApplicationsCsv(
  applications: ExportedApplication[],
): string {
  const lines = [CSV_HEADERS.join(','), ...applications.map(applicationRow)];
  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`;
}

export function buildReadmeText(manifest: ExportManifest): string {
  const { counts } = manifest;
  return [
    'Horizon Personal Career CRM - Data Backup',
    '=========================================',
    '',
    `Format:         ${manifest.format}`,
    `Schema version: ${manifest.schemaVersion}`,
    `Exported (UTC): ${manifest.exportedAt}`,
    '',
    'Summary',
    '-------',
    `- Applications:    ${counts.applications}`,
    `- History entries: ${counts.historyEntries}`,
    `- External links:  ${counts.links}`,
    `- Attachments:     ${counts.files}`,
    '',
    'Archive contents',
    '----------------',
    '- manifest.json    Archive metadata, schema version, and record counts.',
    '- data.json        Complete, lossless JSON export of all applications, history,',
    '                   links, and attachment metadata (with archivePath links).',
    '- applications.csv Spreadsheet-friendly summary (UTF-8 with BOM for Excel).',
    '- attachments/     Uploaded files organized per application.',
    '',
    'Privacy & portability',
    '---------------------',
    'This backup contains only your recruitment domain data and uploaded files.',
    'Account credentials, email address, password hashes, sessions, settings,',
    'and API keys are never included.',
    '',
    'Keep data.json together with the attachments/ folder to restore all records',
    'and files in a future Horizon import.',
    '',
  ].join('\n');
}
