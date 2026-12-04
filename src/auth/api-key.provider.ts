import {
  ApiKeyProvider,
  Authenticate,
  AuthenticationRegistry,
  type ApiKeyRecord,
  type ApiKeySession,
  type AuthenticationResult,
} from '@nestjs/authentication';
import {
  applyDecorators,
  Injectable,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_KEY_PREFIX } from '../api-keys/api-key.generator.js';
import { ApiKeysService } from '../api-keys/api-keys.service.js';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/users.types.js';

const API_KEY_ROUTE = 'horizon:api-key-route';

@Injectable()
export class ApiKeyAuth extends ApiKeyProvider<AuthUser> {
  constructor(
    private readonly apiKeys: ApiKeysService,
    private readonly users: UsersService,
    private readonly reflector: Reflector,
    registry: AuthenticationRegistry,
  ) {
    super({ prefix: API_KEY_PREFIX, realm: 'mcp' });
    // Each provider needs its own order; the session cookie (0) keeps going first.
    registry.registerProvider(this, { order: 1 });
  }

  // The user is looked up on every request: deactivating an account stops its keys at once.
  protected async findKey(id: string): Promise<ApiKeyRecord<AuthUser> | null> {
    const found = await this.apiKeys.findForAuth(id);
    if (!found) return null;
    const user = await this.users.findActiveById(found.userId);
    return user ? { hash: found.hash, user } : null;
  }

  override async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<AuthUser, ApiKeySession> | null> {
    // An agent's key must never reach the REST API (deleting included): everywhere but
    // @ApiKeyRoute() it counts as no credentials, so the request needs a session.
    const keyRoute = this.reflector.getAllAndOverride<boolean | undefined>(
      API_KEY_ROUTE,
      [context.getHandler(), context.getClass()],
    );
    if (keyRoute !== true) return null;
    const result = await super.authenticate(context);
    if (result?.session) await this.apiKeys.markUsed(result.session.keyId);
    return result;
  }
}

// The only routes an API key opens; a session cookie does not open them.
export const ApiKeyRoute = () =>
  applyDecorators(
    Authenticate({ providers: [ApiKeyAuth] }),
    SetMetadata(API_KEY_ROUTE, true),
  );
