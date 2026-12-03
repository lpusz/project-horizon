import { AuthenticationModule } from '@nestjs/authentication';
import { ServiceUnavailableException } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { TerminusModule } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const execute = vi.fn();
  let controller: HealthController;

  beforeEach(async () => {
    execute.mockReset();
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule],
      controllers: [HealthController],
      providers: [
        DatabaseHealthIndicator,
        { provide: getDrizzleToken(), useValue: { execute } },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('live() answers ok without touching the database', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(execute).not.toHaveBeenCalled();
  });

  it('ready() reports the database as up when select 1 succeeds', async () => {
    execute.mockResolvedValue({});
    await expect(controller.ready()).resolves.toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
    });
  });

  it('ready() answers 503 when the database rejects', async () => {
    execute.mockRejectedValue(new Error('ECONNREFUSED'));
    const error = await controller.ready().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getStatus()).toBe(503);
  });

  it('ready() answers 503 when the database hangs past the timeout', async () => {
    execute.mockReturnValue(new Promise(() => {}));
    const error = await controller.ready().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
  }, 5000);
});

describe('health endpoints behind the authentication guard', () => {
  it('answer without credentials, as Docker and the proxy probe them', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule, AuthenticationModule.forRoot()],
      controllers: [HealthController],
      providers: [
        DatabaseHealthIndicator,
        { provide: getDrizzleToken(), useValue: { execute: vi.fn() } },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    try {
      const res = await fetch(`${await app.getUrl()}/health`);
      expect(res.status).toBe(200);
    } finally {
      await app.close();
    }
  });
});
