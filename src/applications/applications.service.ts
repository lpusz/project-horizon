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
  AppliedPeriod,
  ListQuery,
} from './applications.types.js';

function utcDateDaysAgo(now: Date, days: number): string {
  const shifted = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days),
  );
  return shifted.toISOString().slice(0, 10);
}

function resolvePeriodCutoffs(period: AppliedPeriod | undefined): {
  appliedFrom?: string;
  appliedBefore?: string;
} {
  const now = new Date();
  switch (period) {
    case 'last_7d':
      return { appliedFrom: utcDateDaysAgo(now, 7) };
    case 'last_30d':
      return { appliedFrom: utcDateDaysAgo(now, 30) };
    case 'last_90d':
      return { appliedFrom: utcDateDaysAgo(now, 90) };
    case 'older_than_14d':
      return { appliedBefore: utcDateDaysAgo(now, 14) };
    case 'older_than_30d':
      return { appliedBefore: utcDateDaysAgo(now, 30) };
    default:
      return {};
  }
}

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
    const { appliedPeriod, ...rest } = query;
    return this.repository.list(userId, {
      ...rest,
      ...resolvePeriodCutoffs(appliedPeriod),
    });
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
