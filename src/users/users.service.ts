import { PasswordHasher } from '@nestjs/authentication';
import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository.js';
import type { AuthUser, UserProfile } from './users.types.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** The user, or null for an unknown login, a wrong password or an inactive account. */
  async verifyPassword(
    username: string,
    password: string,
  ): Promise<AuthUser | null> {
    const found = await this.repository.findCredentials(username);
    // Verify even without a user: it checks a dummy hash, so timing does not reveal which logins exist.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found?.isActive) return null;
    return found.user;
  }

  findActiveById(id: string): Promise<AuthUser | null> {
    return this.repository.findActiveById(id).then((user) => user ?? null);
  }

  // The one place that sets up a new account's data; later epics add their defaults here.
  async provisionIfNeeded(userId: string): Promise<void> {
    if (await this.repository.isInitialized(userId)) return;
    await this.repository.provision(userId);
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const profile = await this.repository.findProfile(userId);
    if (!profile) throw new NotFoundException('User not found');
    return profile;
  }
}
