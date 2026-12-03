import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { idParam } from '../applications.schemas.js';
import type { HistoryEntry } from '../applications.types.js';
import {
  createHistoryEntrySchema,
  updateHistoryEntrySchema,
  type HistoryEntryInput,
  type HistoryEntryPatch,
} from './history.schemas.js';
import { HistoryService } from './history.service.js';

@ApiTags('applications')
@Controller('applications/:applicationId/history')
export class HistoryController {
  constructor(private readonly history: HistoryService) {}

  @Post()
  add(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Body({ schema: createHistoryEntrySchema }) body: HistoryEntryInput,
  ): Promise<HistoryEntry> {
    return this.history.add(userId, applicationId, body);
  }

  @Patch(':entryId')
  update(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('entryId', { schema: idParam }) entryId: string,
    @Body({ schema: updateHistoryEntrySchema }) body: HistoryEntryPatch,
  ): Promise<HistoryEntry> {
    return this.history.update(userId, applicationId, entryId, body);
  }

  @Delete(':entryId')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('entryId', { schema: idParam }) entryId: string,
  ): Promise<void> {
    return this.history.remove(userId, applicationId, entryId);
  }
}
