import { CurrentUser } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createApplicationSchema,
  idParam,
  listQuerySchema,
  updateApplicationSchema,
  type CreateApplicationBody,
  type ListApplicationsQuery,
  type UpdateApplicationBody,
} from './applications.schemas.js';
import { ApplicationsService } from './applications.service.js';
import type {
  ApplicationDetails,
  ApplicationSummary,
} from './applications.types.js';

@ApiTags('applications')
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  async list(
    @CurrentUser('id') userId: string,
    @Query({ schema: listQuerySchema }) query: ListApplicationsQuery,
  ): Promise<{ items: ApplicationSummary[] }> {
    return { items: await this.applications.list(userId, query) };
  }

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body({ schema: createApplicationSchema }) body: CreateApplicationBody,
  ): Promise<ApplicationDetails> {
    return this.applications.create(userId, body);
  }

  @Get(':id')
  get(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<ApplicationDetails> {
    return this.applications.get(userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: updateApplicationSchema }) body: UpdateApplicationBody,
  ): Promise<ApplicationDetails> {
    return this.applications.update(userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.applications.remove(userId, id);
  }
}
