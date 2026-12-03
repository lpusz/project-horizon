import { Injectable, NotFoundException } from '@nestjs/common';
import type { HistoryEntry } from '../applications.types.js';
import type {
  HistoryEntryInput,
  HistoryEntryPatch,
} from './history.schemas.js';
import { HistoryRepository } from './history.repository.js';

@Injectable()
export class HistoryService {
  constructor(private readonly repository: HistoryRepository) {}

  async add(
    userId: string,
    applicationId: string,
    input: HistoryEntryInput,
  ): Promise<HistoryEntry> {
    const entry = await this.repository.create(userId, applicationId, input);
    if (!entry) throw new NotFoundException('Application not found');
    return entry;
  }

  async update(
    userId: string,
    applicationId: string,
    entryId: string,
    patch: HistoryEntryPatch,
  ): Promise<HistoryEntry> {
    const entry = await this.repository.update(
      userId,
      applicationId,
      entryId,
      patch,
    );
    if (!entry) throw new NotFoundException('History entry not found');
    return entry;
  }

  async remove(
    userId: string,
    applicationId: string,
    entryId: string,
  ): Promise<void> {
    if (!(await this.repository.remove(userId, applicationId, entryId)))
      throw new NotFoundException('History entry not found');
  }
}
