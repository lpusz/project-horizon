import { ConfigModule } from '@nestjs/config';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host.js';
import { Test } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { HttpThrottlerGuard, RateLimitModule } from './rate-limit.module.js';

class ToolsProbe {
  call() {
    return 'ok';
  }
}

const context = (type: 'http' | 'mcp', args: unknown[]) => {
  const host = new ExecutionContextHost(
    args,
    ToolsProbe,
    ToolsProbe.prototype.call,
  );
  host.setType(type);
  return host;
};

describe('RateLimitModule', () => {
  let guard: HttpThrottlerGuard;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ THROTTLE_TTL_MS: 60_000, THROTTLE_LIMIT: 1 })],
        }),
        RateLimitModule,
      ],
    }).compile();
    await moduleRef.init();
    guard = moduleRef.get(HttpThrottlerGuard);
  });

  it('limits HTTP requests per client IP', async () => {
    const req = { ip: '203.0.113.7', headers: {} };
    const res = { header: () => undefined };
    expect(await guard.canActivate(context('http', [req, res]))).toBe(true);
    await expect(
      guard.canActivate(context('http', [req, res])),
    ).rejects.toBeInstanceOf(ThrottlerException);
  });

  // An MCP tool call has no request of its own (its arguments sit where the request would):
  // counting it would put every user into one shared bucket. Its HTTP POST is already counted.
  it('does not count MCP tool calls', async () => {
    for (let i = 0; i < 3; i += 1) {
      expect(await guard.canActivate(context('mcp', [{ q: 'acme' }, {}]))).toBe(
        true,
      );
    }
  });
});
