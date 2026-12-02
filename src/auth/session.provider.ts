import {
  AuthenticationRegistry,
  SessionCookieProvider,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import type { AuthUser } from '../users/users.types.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}

@Injectable()
export class SessionAuth extends SessionCookieProvider<AuthUser> {
  constructor(
    private readonly users: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  // Runs on every request: deactivating an account takes effect immediately.
  protected validate(session: { userId: string }) {
    return this.users.findActiveById(session.userId);
  }
}
