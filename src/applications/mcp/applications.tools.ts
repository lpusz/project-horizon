import { CurrentUser } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { Tool } from '@nestjs/mcp';
import { ApiKeyRoute } from '../../auth/api-key.provider.js';
import {
  createApplicationSchema,
  listQuerySchema,
  type CreateApplicationBody,
  type ListApplicationsQuery,
} from '../applications.schemas.js';
import { ApplicationsService } from '../applications.service.js';
import type {
  ApplicationDetails,
  ApplicationSummary,
} from '../applications.types.js';
import {
  getApplicationInput,
  updateApplicationInput,
  type GetApplicationInput,
  type UpdateApplicationInput,
} from './tools.schemas.js';

// The MCP face of the applications feature: the same owner-scoped service the REST API uses.
@Injectable()
@ApiKeyRoute()
export class ApplicationsTools {
  constructor(private readonly applications: ApplicationsService) {}

  @Tool({
    name: 'list_applications',
    description:
      'List your job applications (newest first by default). Optional: q searches company and position; status (single or array of no_response, in_progress, offer, rejected, closed) filters by status; engagement (single or array of low, medium, high) filters by engagement; appliedPeriod (all, last_7d, last_30d, last_90d, older_than_14d, older_than_30d) filters by relative application date; sort and order change the ordering.',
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

  @Tool({
    name: 'create_application',
    description:
      'Create a job application. Only company, position and appliedOn (YYYY-MM-DD) are required; the rest defaults (status no_response, engagement medium).',
    inputSchema: createApplicationSchema,
    annotations: { destructiveHint: false },
  })
  create(
    input: CreateApplicationBody,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationDetails> {
    return this.applications.create(userId, input);
  }

  @Tool({
    name: 'update_application',
    description:
      'Change fields of an application. Fields left out of `changes` stay as they are; at least one is required.',
    inputSchema: updateApplicationInput,
    annotations: { destructiveHint: false, idempotentHint: true },
  })
  update(
    { applicationId, changes }: UpdateApplicationInput,
    @CurrentUser('id') userId: string,
  ): Promise<ApplicationDetails> {
    return this.applications.update(userId, applicationId, changes);
  }
}
