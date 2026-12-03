import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationsRepository } from './applications.repository.js';
import type {
  ApplicationDetails,
  ApplicationFields,
  ApplicationRecord,
  ApplicationSummary,
  ListQuery,
} from './applications.types.js';

@Injectable()
export class ApplicationsService {
  constructor(private readonly repository: ApplicationsRepository) {}

  list(userId: string, query: ListQuery): Promise<ApplicationSummary[]> {
    return this.repository.list(userId, query);
  }

  async get(userId: string, id: string): Promise<ApplicationDetails> {
    const record = await this.repository.findOne(userId, id);
    if (!record) throw notFound();
    return withRelated(record);
  }

  async create(
    userId: string,
    fields: ApplicationFields,
  ): Promise<ApplicationDetails> {
    return withRelated(await this.repository.create(userId, fields));
  }

  async update(
    userId: string,
    id: string,
    fields: Partial<ApplicationFields>,
  ): Promise<ApplicationDetails> {
    const record = await this.repository.update(userId, id, fields);
    if (!record) throw notFound();
    return withRelated(record);
  }

  async remove(userId: string, id: string): Promise<void> {
    const removed = await this.repository.remove(userId, id);
    if (!removed) throw notFound();
  }
}

const notFound = () => new NotFoundException('Application not found');

const withRelated = (record: ApplicationRecord): ApplicationDetails => ({
  ...record,
  history: [],
  links: [],
  files: [],
});
