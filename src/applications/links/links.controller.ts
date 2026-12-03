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
import type { ApplicationLink } from '../applications.types.js';
import {
  createLinkSchema,
  updateLinkSchema,
  type LinkInput,
  type LinkPatch,
} from './links.schemas.js';
import { LinksService } from './links.service.js';

@ApiTags('applications')
@Controller('applications/:applicationId/links')
export class LinksController {
  constructor(private readonly links: LinksService) {}

  @Post()
  add(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Body({ schema: createLinkSchema }) body: LinkInput,
  ): Promise<ApplicationLink> {
    return this.links.add(userId, applicationId, body);
  }

  @Patch(':linkId')
  update(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('linkId', { schema: idParam }) linkId: string,
    @Body({ schema: updateLinkSchema }) body: LinkPatch,
  ): Promise<ApplicationLink> {
    return this.links.update(userId, applicationId, linkId, body);
  }

  @Delete(':linkId')
  @HttpCode(204)
  remove(
    @CurrentUser('id') userId: string,
    @Param('applicationId', { schema: idParam }) applicationId: string,
    @Param('linkId', { schema: idParam }) linkId: string,
  ): Promise<void> {
    return this.links.remove(userId, applicationId, linkId);
  }
}
