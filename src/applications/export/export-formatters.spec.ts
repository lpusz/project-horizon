import { buildApplicationsCsv, buildReadmeText } from './export-formatters.js';
import {
  EXPORT_FORMAT,
  EXPORT_SCHEMA_VERSION,
  type ExportedApplication,
  type ExportManifest,
} from './export.types.js';

describe('export-formatters', () => {
  it('produces UTF-8 BOM CSV with RFC 4180 escaping and formula neutralization', () => {
    const app: ExportedApplication = {
      id: '11111111-1111-1111-1111-111111111111',
      company: '=Acme, "Global"',
      position: 'Backend\nEngineer',
      appliedOn: '2026-03-01',
      status: 'in_progress',
      engagement: 'high',
      positionCategory: 'employee',
      salary: 25000,
      employmentTypes: ['uop', 'b2b'],
      workModes: ['remote', 'hybrid'],
      jobUrl: 'https://example.com/jobs/1',
      jobDescription: 'Line 1\nLine 2',
      notes: '+Important note',
      reachedProcessAt: '2026-03-02T11:00:00.000Z',
      createdAt: '2026-03-01T10:00:00.000Z',
      updatedAt: '2026-03-02T12:00:00.000Z',
      history: [],
      links: [],
      files: [],
    };

    const csv = buildApplicationsCsv([app]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=Acme, ""Global"""');
    expect(csv).toContain('"Backend\nEngineer"');
    expect(csv).toContain('uop; b2b');
    expect(csv).toContain('remote; hybrid');
    expect(csv).toContain("'+Important note");
    expect(csv).toContain('2026-03-02T11:00:00.000Z');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('builds a readable README with schema version and counts', () => {
    const manifest: ExportManifest = {
      format: EXPORT_FORMAT,
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportedAt: '2026-03-01T10:00:00.000Z',
      counts: { applications: 2, historyEntries: 3, links: 1, files: 4 },
      files: {
        data: 'data.json',
        summary: 'applications.csv',
        readme: 'README.txt',
        attachmentsDir: 'attachments/',
      },
    };
    const readme = buildReadmeText(manifest);
    expect(readme).toContain('Schema version: 1.0');
    expect(readme).toContain('- Applications:    2');
    expect(readme).toContain('- Attachments:     4');
    expect(readme).toContain('data.json');
  });
});
