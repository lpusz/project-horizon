import type {
  ApplicationFile,
  ApplicationLink,
  ApplicationRecord,
  HistoryEntry,
} from '../applications.types.js';

export const EXPORT_FORMAT = 'horizon-backup' as const;
export const EXPORT_SCHEMA_VERSION = '1.0' as const;

export type ExportedFile = ApplicationFile & {
  archivePath: string | null;
};

export type ExportedApplication = ApplicationRecord & {
  history: HistoryEntry[];
  links: ApplicationLink[];
  files: ExportedFile[];
};

export type ExportManifest = {
  format: typeof EXPORT_FORMAT;
  schemaVersion: typeof EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  counts: {
    applications: number;
    historyEntries: number;
    links: number;
    files: number;
  };
  files: {
    data: 'data.json';
    summary: 'applications.csv';
    readme: 'README.txt';
    attachmentsDir: 'attachments/';
  };
};

export type ExportData = {
  schemaVersion: typeof EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  applications: ExportedApplication[];
};

export type SnapshotFile = ApplicationFile & { storageKey: string };

export type SnapshotApplication = ApplicationRecord & {
  history: HistoryEntry[];
  links: ApplicationLink[];
  files: SnapshotFile[];
};
