import { CurrentUser } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import type { ApplicationLink } from '../applications.types.js';
import { LinksService } from '../links/links.service.js';
import {
  addLinkInput,
  updateLinkInput,
  type AddLinkInput,
  type UpdateLinkInput,
} from './tools.schemas.js';

@Injectable()
@ApiKeyRoute()
export class LinksTools {
  constructor(private readonly links: LinksService) {}

  @Tool({
    name: 'add_link',
    description: 'Add a link (http or https only) to an application.',
    inputSchema: addLinkInput,
    annotations: { destructiveHint: false },
  })
  add(
    { applicationId, link }: AddLinkInput,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationLink> {
    return this.links.add(userId, applicationId, link);
  }

  @Tool({
    name: 'update_link',
    description:
      'Change a link. Fields left out of `changes` stay as they are; at least one is required.',
    inputSchema: updateLinkInput,
    annotations: { destructiveHint: false, idempotentHint: true },
  })
  update(
    { applicationId, linkId, changes }: UpdateLinkInput,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationLink> {
    return this.links.update(userId, applicationId, linkId, changes);
  }
}
