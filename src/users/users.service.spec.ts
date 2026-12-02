import { NotFoundException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import type { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';
import type { UserCredentials } from './users.types.js';

const PASSWORD = 'test-password-123';

describe('UsersService', () => {
  const hasher = new PasswordHasher({ logN: 10 });
  const repository = {
    findCredentials: vi.fn(),
    findActiveById: vi.fn(),
    isInitialized: vi.fn(),
    provision: vi.fn(),
    findProfile: vi.fn(),
  };
  let service: UsersService;
  let credentials: UserCredentials;

  beforeAll(async () => {
    credentials = {
      user: { id: 'u1', username: 'testuser', email: 'test@example.com' },
      passwordHash: await hasher.hash(PASSWORD),
      isActive: true,
    };
  });

  beforeEach(() => {
    vi.resetAllMocks();
    service = new UsersService(
      repository as unknown as UsersRepository,
      hasher,
    );
  });

  describe('verifyPassword', () => {
    it('returns the user for the right password, without the hash', async () => {
      repository.findCredentials.mockResolvedValue(credentials);
      const user = await service.verifyPassword('testuser', PASSWORD);
      expect(user).toEqual({
        id: 'u1',
        username: 'testuser',
        email: 'test@example.com',
      });
      expect(JSON.stringify(user)).not.toContain('scrypt');
    });

    it('returns null for a wrong password', async () => {
      repository.findCredentials.mockResolvedValue(credentials);
      await expect(
        service.verifyPassword('testuser', 'nope'),
      ).resolves.toBeNull();
    });

    it('returns null for an unknown username and still verifies a hash', async () => {
      repository.findCredentials.mockResolvedValue(undefined);
      const verify = vi.spyOn(hasher, 'verify');
      await expect(service.verifyPassword('ghost', 'x')).resolves.toBeNull();
      expect(verify).toHaveBeenCalledWith('x', undefined);
    });

    it('returns null for an inactive account with the right password', async () => {
      repository.findCredentials.mockResolvedValue({
        ...credentials,
        isActive: false,
      });
      await expect(
        service.verifyPassword('testuser', PASSWORD),
      ).resolves.toBeNull();
    });
  });

  describe('provisionIfNeeded', () => {
    it('provisions an uninitialized user', async () => {
      repository.isInitialized.mockResolvedValue(false);
      await service.provisionIfNeeded('u1');
      expect(repository.provision).toHaveBeenCalledWith('u1');
    });

    it('skips an initialized user', async () => {
      repository.isInitialized.mockResolvedValue(true);
      await service.provisionIfNeeded('u1');
      expect(repository.provision).not.toHaveBeenCalled();
    });
  });

  describe('getProfile', () => {
    it('throws NotFoundException for a missing user', async () => {
      repository.findProfile.mockResolvedValue(undefined);
      await expect(service.getProfile('u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
