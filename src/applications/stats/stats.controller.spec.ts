import {
  startApplicationsApp,
  type ApplicationsTestApp,
} from '../applications-test-app.testing.js';
import type { ApplicationStats } from './stats.types.js';

type Json = Record<string, unknown> & { id: string };

describe('StatsController', () => {
  let t: ApplicationsTestApp;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    t = await startApplicationsApp();
    alice = await t.login('alice');
    bob = await t.login('bob');
  });

  afterAll(async () => {
    await t.close();
  });

  it('rejects unauthenticated requests and API keys with 401', async () => {
    expect((await t.call(undefined, 'GET', '/applications/stats')).status).toBe(
      401,
    );

    const apiKey = await t.createApiKey(alice, 'Stats test key');
    const withKey = await t.call(
      undefined,
      'GET',
      '/applications/stats',
      undefined,
      { authorization: `Bearer ${apiKey}` },
    );
    expect(withKey.status).toBe(401);
  });

  it('rejects manual reachedProcessAt input in REST create and update requests', async () => {
    const createRes = await t.call(alice, 'POST', '/applications', {
      company: 'Strict Co',
      position: 'Dev',
      appliedOn: '2026-04-01',
      reachedProcessAt: '2026-04-01T00:00:00.000Z',
    });
    expect(createRes.status).toBe(400);

    const validRes = await t.call(alice, 'POST', '/applications', {
      company: 'Strict Co',
      position: 'Dev',
      appliedOn: '2026-04-01',
    });
    const created = (await validRes.json()) as Json;

    const patchRes = await t.call(
      alice,
      'PATCH',
      `/applications/${created.id}`,
      {
        reachedProcessAt: '2026-04-02T00:00:00.000Z',
      },
    );
    expect(patchRes.status).toBe(400);

    await t.call(alice, 'DELETE', `/applications/${created.id}`);
  });

  it('tracks process-entry milestone identically via REST and MCP and isolates users', async () => {
    // Empty state for Bob first
    const bobEmptyRes = await t.call(bob, 'GET', '/applications/stats');
    expect(bobEmptyRes.status).toBe(200);
    const bobEmpty = (await bobEmptyRes.json()) as ApplicationStats;
    expect(bobEmpty.currentState.total).toBe(0);
    expect(bobEmpty.effectiveness.reachedProcess).toEqual({
      count: 0,
      percentage: 0,
    });

    // 1. Alice creates via REST as no_response, moves to in_progress, then rejects
    const restCreated = (await (
      await t.call(alice, 'POST', '/applications', {
        company: 'Rest Corp',
        position: 'Staff Engineer',
        appliedOn: '2026-04-10',
        status: 'no_response',
        engagement: 'high',
        positionCategory: 'employee',
      })
    ).json()) as Json;
    expect(restCreated.reachedProcessAt).toBeNull();

    await t.call(alice, 'PATCH', `/applications/${restCreated.id}`, {
      status: 'in_progress',
    });
    await t.call(alice, 'PATCH', `/applications/${restCreated.id}`, {
      status: 'rejected',
    });

    // 2. Alice creates via MCP and transitions through in_progress -> closed
    const apiKey = await t.createApiKey(alice, 'MCP stats key');
    const mcp = await t.connectMcp(apiKey);
    try {
      const mcpCreate = await mcp.callTool({
        name: 'create_application',
        arguments: {
          company: 'MCP Labs',
          position: 'Engineering Manager',
          appliedOn: '2026-04-12',
          status: 'no_response',
          engagement: 'medium',
          positionCategory: 'manager',
        },
      });
      const mcpApp = JSON.parse(
        (mcpCreate.content as Array<{ text: string }>)[0]!.text,
      ) as Json;

      await mcp.callTool({
        name: 'update_application',
        arguments: {
          applicationId: mcpApp.id,
          changes: { status: 'in_progress' },
        },
      });
      await mcp.callTool({
        name: 'update_application',
        arguments: {
          applicationId: mcpApp.id,
          changes: { status: 'closed' },
        },
      });
    } finally {
      await mcp.close();
    }

    // 3. Alice creates one application that never reached process
    await t.call(alice, 'POST', '/applications', {
      company: 'Ghost Inc',
      position: 'Backend Dev',
      appliedOn: '2026-01-01',
      status: 'no_response',
      engagement: 'low',
    });

    // Verify Alice's stats: 2 of 3 reached process (one via REST, one via MCP)
    const aliceRes = await t.call(alice, 'GET', '/applications/stats');
    expect(aliceRes.status).toBe(200);
    const aliceStats = (await aliceRes.json()) as ApplicationStats;

    expect(aliceStats.currentState.total).toBe(3);
    expect(aliceStats.effectiveness.reachedProcess).toEqual({
      count: 2,
      percentage: 66.7,
    });
    expect(aliceStats.effectiveness.rejected).toEqual({
      count: 1,
      percentage: 33.3,
    });
    expect(aliceStats.effectiveness.noResponse).toEqual({
      count: 1,
      percentage: 33.3,
    });

    // Bob still sees 0 applications
    const bobAfter = (await (
      await t.call(bob, 'GET', '/applications/stats')
    ).json()) as ApplicationStats;
    expect(bobAfter.currentState.total).toBe(0);
  });
});
