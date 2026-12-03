import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationsRepository } from './applications.repository.js';
import { FilesRepository } from './files/files.repository.js';
import { FilesService } from './files/files.service.js';
import { HistoryRepository } from './history/history.repository.js';
import { LinksRepository } from './links/links.repository.js';
import type {
  ApplicationDetails,
  ApplicationFields,
  ApplicationRecord,
  ApplicationSummary,
  ListQuery,
} from './applications.types.js';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly repository: ApplicationsRepository,
    private readonly history: HistoryRepository,
    private readonly links: LinksRepository,
    private readonly files: FilesRepository,
    private readonly storedFiles: FilesService,
  ) {}

  list(userId: string, query: ListQuery): Promise<ApplicationSummary[]> {
    return this.repository.list(userId, query);
  }

  async get(userId: string, id: string): Promise<ApplicationDetails> {
    const record = await this.repository.findOne(userId, id);
    if (!record) throw notFound();
    return this.withRelated(userId, record);
  }

  async create(
    userId: string,
    fields: ApplicationFields,
  ): Promise<ApplicationDetails> {
    return this.withRelated(
      userId,
      await this.repository.create(userId, fields),
    );
  }

  async update(
    userId: string,
    id: string,
    fields: Partial<ApplicationFields>,
  ): Promise<ApplicationDetails> {
    const record = await this.repository.update(userId, id, fields);
    if (!record) throw notFound();
    return this.withRelated(userId, record);
  }

  async remove(userId: string, id: string): Promise<void> {
    const removed = await this.repository.remove(userId, id);
    if (!removed) throw notFound();
    await this.storedFiles.deleteStored(removed.fileKeys);
  }

  private async withRelated(
    userId: string,
    record: ApplicationRecord,
  ): Promise<ApplicationDetails> {
    return {
      ...record,
      history: await this.history.listFor(userId, record.id),
      links: await this.links.listFor(userId, record.id),
      files: await this.files.listFor(userId, record.id),
    };
  }
}

const notFound = () => new NotFoundException('Application not found');
