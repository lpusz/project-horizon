import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
class DigestThrottleTestModule {}

describe('DigestController rate limiting', () => {
  let t: ApplicationsTestApp;
  let aliceKey: string;

  beforeAll(async () => {
    t = await startApplicationsApp(undefined, [DigestThrottleTestModule]);
    const cookie = await t.login('alice');
    aliceKey = await t.createApiKey(cookie, 'Rate limit key');
  });

  afterAll(async () => {
    await t.close();
  });

  it('enforces 10 requests per minute and returns 429 on the 11th request', async () => {
    const headers = { authorization: `Bearer ${aliceKey}` };

    for (let i = 0; i < 10; i += 1) {
      const res = await t.call(
        undefined,
        'GET',
        '/applications/digest',
        undefined,
        headers,
      );
      expect(res.status).toBe(200);
    }

    const throttled = await t.call(
      undefined,
      'GET',
      '/applications/digest',
      undefined,
      headers,
    );
    expect(throttled.status).toBe(429);
  });
});
