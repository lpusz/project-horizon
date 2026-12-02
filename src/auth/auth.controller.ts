import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UsersService } from '../users/users.service.js';
import type { UserProfile } from '../users/users.types.js';
import { loginSchema, type LoginBody } from './auth.schemas.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly signInService: SignInService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async login(
    @Body({ schema: loginSchema }) body: LoginBody,
  ): Promise<{ user: UserProfile }> {
    const user = await this.users.verifyPassword(body.username, body.password);
    // One message for every failure, so the answer never says whether the login exists.
    if (!user) throw new UnauthorizedException('Invalid username or password');
    await this.users.provisionIfNeeded(user.id);
    await this.signInService.signIn(user.id, { method: 'password' });
    return { user: await this.users.getProfile(user.id) };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(): Promise<void> {
    await this.signInService.signOut();
  }

  @Get('me')
  async me(@CurrentUser('id') userId: string): Promise<{ user: UserProfile }> {
    return { user: await this.users.getProfile(userId) };
  }
}
