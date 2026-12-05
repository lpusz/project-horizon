import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { StorageDisk, StorageFileNotFoundError } from '@nestjs/storage';
import type {
  ApplicationFile,
  UserFilesQuery,
  UserFilesResponse,
} from '../applications.types.js';
import { sanitizeFileName } from './file-name.js';
import { FilesRepository } from './files.repository.js';
import { ALLOWED_FILE_TYPES } from './upload.config.js';

// The parts of a multer memory-storage file this feature reads.
export type UploadedFileData = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

export type FileDownload = {
  stream: Readable;
  fileName: string;
  contentType: string;
  sizeBytes: number;
};

const isAllowedType = (type: string): boolean =>
  (ALLOWED_FILE_TYPES as readonly string[]).includes(type);

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly repository: FilesRepository,
    private readonly disk: StorageDisk,
  ) {}

  listForUser(
    userId: string,
    query: UserFilesQuery,
  ): Promise<UserFilesResponse> {
    return this.repository.listForUser(userId, query);
  }

  async upload(
    userId: string,
    applicationId: string,
    file: UploadedFileData,
  ): Promise<ApplicationFile> {
    const storageKey = randomUUID();
    // Only a type from our allow-list is stored; anything else a client declared is dropped.
    const contentType = isAllowedType(file.mimetype)
      ? file.mimetype
      : 'application/octet-stream';
    await this.disk.put(storageKey, file.buffer, { contentType });
    try {
      const created = await this.repository.create(userId, applicationId, {
        fileName: sanitizeFileName(file.originalname),
        contentType,
        sizeBytes: file.size,
        storageKey,
      });
      if (!created) throw new NotFoundException('Application not found');
      return created;
    } catch (error) {
      // The row was not written, so the object would be unreachable: remove it again.
      await this.deleteStored([storageKey]);
      throw error;
    }
  }

  async open(
    userId: string,
    applicationId: string,
    fileId: string,
  ): Promise<FileDownload> {
    const file = await this.repository.findOne(userId, applicationId, fileId);
    if (!file) throw new NotFoundException('File not found');
    try {
      const { body } = await this.disk.get(file.storageKey);
      return {
        stream: body,
        fileName: file.fileName,
        contentType: file.contentType,
        sizeBytes: file.sizeBytes,
      };
    } catch (error) {
      if (error instanceof StorageFileNotFoundError)
        throw new NotFoundException('File not found');
      throw error;
    }
  }

  async remove(
    userId: string,
    applicationId: string,
    fileId: string,
  ): Promise<void> {
    const key = await this.repository.remove(userId, applicationId, fileId);
    if (!key) throw new NotFoundException('File not found');
    await this.deleteStored([key]);
  }

  // The database is the source of truth: a failed delete leaves an orphan on disk but must
  // not fail a user's request, so it is logged instead.
  async deleteStored(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.disk.delete(keys);
    } catch (error) {
      this.logger.error({
        message: 'Could not delete stored files',
        count: keys.length,
        error: error instanceof Error ? error.message : 'unknown',
      });
    }
  }
}
