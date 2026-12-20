import { request, expect } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

export default async function setup(config) {
  const { baseURL } = config.projects[0].use;
  const browserId = randomUUID();
  const api = await request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: baseURL, 'browser-id': browserId },
  });
  try {
    await expect.poll(async () => {
      const response = await api.get('/healthz/readiness', { timeout: 3000 }).catch(() => null);
      return response?.status();
    }, { timeout: 180000, intervals: [500, 1000, 2000] }).toBe(200);

    const owner = await api.post('/rest/owner/setup', {
      data: {
        email: 'demo@example.invalid', firstName: 'Анна', lastName: 'Пример',
        password: randomBytes(24).toString('hex') + 'Xn7!',
      },
    });
    expect(owner.status(), 'Expected an empty test instance').toBe(200);
    const nodes = [
      ['HTTP Request', 'httpRequest', 4.2, { method: 'GET', url: 'https://example.invalid/test' }],
      ['Webhook', 'webhook', 2, { httpMethod: 'POST', path: 'example-test' }],
      ['Code', 'code', 2, { jsCode: 'return [{json: {name: "Test", status: "Success"}}];' }],
      ['Telegram', 'telegram', 1.2, {}],
      ['Schedule Trigger', 'scheduleTrigger', 1.2, {}],
    ].map(([name, type, typeVersion, parameters], i) => ({
      id: randomUUID(), name, type: 'n8n-nodes-base.' + type,
      typeVersion, parameters, position: [240 * i, 160],
    }));
    const response = await api.post('/rest/workflows', {
      data: { name: 'Test', nodes, connections: {}, settings: { executionOrder: 'v1' } },
    });
    expect(response.ok(), 'Could not create fixture').toBeTruthy();
    const { data } = await response.json();
    expect(data.active).toBe(false);
    // Session stays inside this disposable test container, outside the screenshot directory.
    writeFileSync('.session.json', JSON.stringify({
      browserId, id: data.id, nodes, cookies: (await api.storageState()).cookies,
    }), { mode: 0o600, flag: 'wx' });
  } finally {
    await api.dispose();
  }
}
