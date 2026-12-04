import { CurrentUser } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import type { HistoryEntry } from '../applications.types.js';
import { HistoryService } from '../history/history.service.js';
import {
  addHistoryEntryInput,
  updateHistoryEntryInput,
  type AddHistoryEntryInput,
  type UpdateHistoryEntryInput,
} from './tools.schemas.js';

@Injectable()
@ApiKeyRoute()
export class HistoryTools {
  constructor(private readonly history: HistoryService) {}

  @Tool({
    name: 'add_history_entry',
    description:
      'Add a dated note to an application timeline, for example a call or an interview (occurredOn is YYYY-MM-DD).',
    inputSchema: addHistoryEntryInput,
    annotations: { destructiveHint: false },
  })
  add(
    { applicationId, entry }: AddHistoryEntryInput,
    @CurrentUser('id') userId: string,
  ): Promise<HistoryEntry> {
    return this.history.add(userId, applicationId, entry);
  }

  @Tool({
    name: 'update_history_entry',
    description:
      'Change a history entry. Fields left out of `changes` stay as they are; at least one is required.',
    inputSchema: updateHistoryEntryInput,
    annotations: { destructiveHint: false, idempotentHint: true },
  })
  update(
    { applicationId, entryId, changes }: UpdateHistoryEntryInput,
    @CurrentUser('id') userId: string,
  ): Promise<HistoryEntry> {
    return this.history.update(userId, applicationId, entryId, changes);
  }
}
