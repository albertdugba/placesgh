import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { rateLimit } from './rate-limit';
import type { ApiKeyContext } from './require-api-key';

function appFor(apiKey?: ApiKeyContext) {
  const app = new Hono();
  app.use(async (c, next) => {
    if (apiKey) c.set('apiKey', apiKey);
    await next();
  });
  app.use(rateLimit());
  app.get('/', (c) => c.text('ok'));
  app.post('/', (c) => c.text('ok'));
  return app;
}

async function remainingFor(apiKey: ApiKeyContext) {
  const response = await appFor(apiKey).request('/');
  return Number(response.headers.get('RateLimit-Remaining'));
}

describe('rateLimit', () => {
  it('shares one limit between all the keys of a person', async () => {
    const first = await remainingFor({ id: 'key-1', userId: 'ama', tier: 'free' });
    const second = await remainingFor({ id: 'key-2', userId: 'ama', tier: 'free' });

    expect(second).toBe(first - 1);
  });

  it('keeps different people apart', async () => {
    const kofi = await remainingFor({ id: 'key-3', userId: 'kofi', tier: 'free' });
    const esi = await remainingFor({ id: 'key-4', userId: 'esi', tier: 'free' });

    expect(esi).toBe(kofi);
  });

  it('stops a person who switches keys to send more submissions', async () => {
    const send = (id: string) => appFor({ id, userId: 'yaw', tier: 'free' }).request('/', { method: 'POST' });
    const statuses: number[] = [];
    for (let index = 0; index < 11; index++) statuses.push((await send(`yaw-${index}`)).status);

    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
