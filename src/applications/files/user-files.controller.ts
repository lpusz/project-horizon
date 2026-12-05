import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  listUserFilesQuerySchema,
  type ListUserFilesQuery,
} from '../applications.schemas.js';
import type { UserFilesResponse } from '../applications.types.js';
import { FilesService } from './files.service.js';

@ApiTags('applications')
@Controller('applications/files')
export class UserFilesController {
  constructor(private readonly files: FilesService) {}

  @Get()
  list(
    @CurrentUser('id') userId: string,
    @Query({ schema: listUserFilesQuerySchema }) query: ListUserFilesQuery,
  ): Promise<UserFilesResponse> {
    return this.files.listForUser(userId, query);
  }
}
