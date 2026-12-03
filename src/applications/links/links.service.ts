import { Injectable, NotFoundException } from '@nestjs/common';
import type { ApplicationLink } from '../applications.types.js';
import { LinksRepository } from './links.repository.js';
import type { LinkInput, LinkPatch } from './links.schemas.js';

@Injectable()
export class LinksService {
  constructor(private readonly repository: LinksRepository) {}

  async add(
    userId: string,
    applicationId: string,
    input: LinkInput,
  ): Promise<ApplicationLink> {
    const link = await this.repository.create(userId, applicationId, input);
    if (!link) throw new NotFoundException('Application not found');
    return link;
  }

  async update(
    userId: string,
    applicationId: string,
    linkId: string,
    patch: LinkPatch,
  ): Promise<ApplicationLink> {
    const link = await this.repository.update(
      userId,
      applicationId,
      linkId,
      patch,
    );
    if (!link) throw new NotFoundException('Link not found');
    return link;
  }

  async remove(
    userId: string,
    applicationId: string,
    linkId: string,
  ): Promise<void> {
    if (!(await this.repository.remove(userId, applicationId, linkId)))
      throw new NotFoundException('Link not found');
  }
}
