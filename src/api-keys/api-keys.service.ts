import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { generateApiKey } from './api-key.generator.js';
import { ApiKeysRepository } from './api-keys.repository.js';
import type { ApiKeySummary } from './api-keys.types.js';

// Enough for every agent a person runs; a cap keeps a stolen session from minting keys without end.
const MAX_KEYS_PER_USER = 20;

@Injectable()
export class ApiKeysService {
  constructor(private readonly repository: ApiKeysRepository) {}

  list(userId: string): Promise<ApiKeySummary[]> {
    return this.repository.list(userId);
  }

  async create(
    userId: string,
    name: string,
  ): Promise<{ key: string; apiKey: ApiKeySummary }> {
    if ((await this.repository.count(userId)) >= MAX_KEYS_PER_USER) {
      throw new ConflictException('API key limit reached');
    }
    const { key, id, hash } = generateApiKey();
    const apiKey = await this.repository.create(userId, {
      id,
      name,
      keyHash: hash,
    });
    return { key, apiKey };
  }

  async revoke(userId: string, id: string): Promise<void> {
    if (!(await this.repository.remove(userId, id))) {
      throw new NotFoundException('API key not found');
    }
  }

  findForAuth(
    id: string,
  ): Promise<{ hash: string; userId: string } | undefined> {
    return this.repository.findForAuth(id);
  }

  markUsed(id: string): Promise<void> {
    return this.repository.markUsed(id);
  }
}
