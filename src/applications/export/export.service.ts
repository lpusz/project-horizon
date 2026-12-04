import { Readable } from 'node:stream';
import { Injectable, Logger } from '@nestjs/common';
import { StorageDisk, StorageFileNotFoundError } from '@nestjs/storage';
import {
  applicationFolderName,
  deduplicateFileName,
  formatBackupFileName,
} from './archive-paths.js';
import { buildApplicationsCsv, buildReadmeText } from './export-formatters.js';
import { ExportRepository } from './export.repository.js';
import {
  EXPORT_FORMAT,
  EXPORT_SCHEMA_VERSION,
  type ExportData,
  type ExportedApplication,
  type ExportedFile,
  type ExportManifest,
  type SnapshotApplication,
} from './export.types.js';
import { createZipStream, type ZipEntry } from './zip-stream.js';

export type BackupArchive = {
  fileName: string;
  stream: Readable;
};

type PlannedAttachment = {
  archivePath: string;
  storageKey: string;
  fileId: string;
  createdAt: Date;
};

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(
    private readonly repository: ExportRepository,
    private readonly disk: StorageDisk,
  ) {}

  async createBackup(userId: string, now = new Date()): Promise<BackupArchive> {
    const snapshot = await this.repository.loadUserSnapshot(userId);
    const { applications, attachments } = await this.planExport(snapshot);
    const exportedAt = now.toISOString();

    const data: ExportData = {
      schemaVersion: EXPORT_SCHEMA_VERSION,
      exportedAt,
      applications,
    };
    const manifest = buildManifest(exportedAt, applications, attachments);

    const entries: ZipEntry[] = [
      jsonEntry('manifest.json', manifest, now),
      jsonEntry('data.json', data, now),
      textEntry('applications.csv', buildApplicationsCsv(applications), now),
      textEntry('README.txt', buildReadmeText(manifest), now),
      ...attachments.map((attachment) => this.attachmentEntry(attachment)),
    ];

    return {
      fileName: formatBackupFileName(now),
      stream: createZipStream(entries),
    };
  }

  private async planExport(snapshot: SnapshotApplication[]): Promise<{
    applications: ExportedApplication[];
    attachments: PlannedAttachment[];
  }> {
    const applications: ExportedApplication[] = [];
    const attachments: PlannedAttachment[] = [];

    for (const app of snapshot) {
      const planned = await this.planApplicationFiles(app);
      applications.push({ ...app, files: planned.files });
      attachments.push(...planned.attachments);
    }

    return { applications, attachments };
  }

  private async planApplicationFiles(app: SnapshotApplication): Promise<{
    files: ExportedFile[];
    attachments: PlannedAttachment[];
  }> {
    const folder = applicationFolderName(app);
    const usedNames = new Set<string>();
    const files: ExportedFile[] = [];
    const attachments: PlannedAttachment[] = [];

    for (const file of app.files) {
      const base = {
        id: file.id,
        fileName: file.fileName,
        contentType: file.contentType,
        sizeBytes: file.sizeBytes,
        createdAt: file.createdAt,
      };
      if (!(await this.disk.exists(file.storageKey))) {
        this.logger.warn({
          message: 'Skipping missing attachment during export',
          fileId: file.id,
        });
        files.push({ ...base, archivePath: null });
        continue;
      }
      const uniqueName = deduplicateFileName(file.fileName, usedNames);
      const archivePath = `attachments/${folder}/${uniqueName}`;
      files.push({ ...base, archivePath });
      attachments.push({
        archivePath,
        storageKey: file.storageKey,
        fileId: file.id,
        createdAt: new Date(file.createdAt),
      });
    }

    return { files, attachments };
  }

  private attachmentEntry(attachment: PlannedAttachment): ZipEntry {
    return {
      kind: 'stream',
      name: attachment.archivePath,
      modDate: attachment.createdAt,
      open: async () => {
        try {
          const { body } = await this.disk.get(attachment.storageKey);
          return body;
        } catch (error) {
          if (error instanceof StorageFileNotFoundError) {
            this.logger.warn({
              message: 'Attachment vanished before streaming during export',
              fileId: attachment.fileId,
            });
            return Readable.from([]);
          }
          throw error;
        }
      },
    };
  }
}

function buildManifest(
  exportedAt: string,
  applications: ExportedApplication[],
  attachments: PlannedAttachment[],
): ExportManifest {
  const historyEntries = applications.reduce(
    (sum, app) => sum + app.history.length,
    0,
  );
  const links = applications.reduce((sum, app) => sum + app.links.length, 0);
  return {
    format: EXPORT_FORMAT,
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt,
    counts: {
      applications: applications.length,
      historyEntries,
      links,
      files: attachments.length,
    },
    files: {
      data: 'data.json',
      summary: 'applications.csv',
      readme: 'README.txt',
      attachmentsDir: 'attachments/',
    },
  };
}

const jsonEntry = (name: string, value: unknown, modDate: Date): ZipEntry => ({
  kind: 'buffer',
  name,
  data: Buffer.from(`${JSON.stringify(value, null, 2)}\n`, 'utf8'),
  modDate,
});

const textEntry = (name: string, content: string, modDate: Date): ZipEntry => ({
  kind: 'buffer',
  name,
  data: Buffer.from(content, 'utf8'),
  modDate,
});
