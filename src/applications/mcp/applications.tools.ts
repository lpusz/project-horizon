import { CurrentUser } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import {
  listQuerySchema,
  type ListApplicationsQuery,
} from '../applications.schemas.js';
import { ApplicationsService } from '../applications.service.js';
import type {
  ApplicationDetails,
  ApplicationSummary,
} from '../applications.types.js';
import {
  getApplicationInput,
  type GetApplicationInput,
} from './tools.schemas.js';

// The MCP face of the applications feature: the same owner-scoped service the REST API uses.
@Injectable()
@ApiKeyRoute()
export class ApplicationsTools {
  constructor(private readonly applications: ApplicationsService) {}

  @Tool({
    name: 'list_applications',
    description:
      'List your job applications (newest first by default). Optional: q searches company and position; sort and order change the ordering.',
    inputSchema: listQuerySchema,
    annotations: { readOnlyHint: true },
  })
  async list(
    query: ListApplicationsQuery,
    @CurrentUser('id') userId: string,
  ): Promise<{ items: ApplicationSummary[] }> {
    return { items: await this.applications.list(userId, query) };
  }

  @Tool({
    name: 'get_application',
    description:
      'Get one job application with all its fields, its history entries, links and attached files (metadata only).',
    inputSchema: getApplicationInput,
    annotations: { readOnlyHint: true },
  })
  get(
    { applicationId }: GetApplicationInput,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationDetails> {
    return this.applications.get(userId, applicationId);
  }
}
