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
  Logger,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_KEY_PREFIX } from '../api-keys/api-key.generator.js';
import { ApiKeysService } from '../api-keys/api-keys.service.js';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/users.types.js';

export const API_KEY_ROUTE = 'horizon:api-key-route';

@Injectable()
export class ApiKeyAuth extends ApiKeyProvider<AuthUser> {
  private readonly logger = new Logger(ApiKeyAuth.name);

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
    if (!this.isKeyRoute(context)) return null;
    const result = await super.authenticate(context);
    if (result?.session) this.recordUse(result.session.keyId);
    return result;
  }

  // REST routes need a session: a Bearer challenge there would point clients at the wrong credentials.
  override challenge(context?: ExecutionContext): string {
    return context && this.isKeyRoute(context) ? super.challenge() : '';
  }

  private isKeyRoute(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(API_KEY_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    );
  }

  // lastUsedAt is informational: a failed write must not refuse a valid key, nor slow the call.
  private recordUse(keyId: string): void {
    this.apiKeys.markUsed(keyId).catch((error: unknown) => {
      this.logger.warn({
        message: 'Could not record API key use',
        keyId,
        error: error instanceof Error ? error.message : 'unknown',
      });
    });
  }
}

// The only routes an API key opens; a session cookie does not open them.
export const ApiKeyRoute = () =>
  applyDecorators(
    Authenticate({ providers: [ApiKeyAuth] }),
    SetMetadata(API_KEY_ROUTE, true),
  );
