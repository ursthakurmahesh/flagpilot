import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FlagsmithClient, FlagsmithApiError } from '../src/flagsmith.js';

function mockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, opts });
    const key = `${opts.method} ${url.replace(/^.*\/api\/v1/, '')}`;
    const route = routes[key];
    if (!route) return { ok: false, status: 404, statusText: 'Not Found', text: async () => '{"detail":"Not found."}' };
    return { ok: route.ok !== false, status: route.status || 200, statusText: 'OK', text: async () => JSON.stringify(route.body ?? {}) };
  };
  return { calls, fetchImpl };
}

test('createFeature posts the documented shape with the Api-Key header', async () => {
  const { calls, fetchImpl } = mockFetch({ 'POST /projects/9/features/': { body: { id: 42, name: 'flag-x' } } });
  const client = new FlagsmithClient({ apiUrl: 'https://api.flagsmith.com/api/v1', apiKey: 'ser_test', fetchImpl });
  const flag = await client.createFeature(9, { name: 'flag-x', description: 'd', defaultEnabled: true, initialValue: 'control' });
  assert.equal(flag.id, 42);
  assert.equal(calls[0].opts.headers.Authorization, 'Api-Key ser_test');
  const sent = JSON.parse(calls[0].opts.body);
  assert.equal(sent.default_enabled, true);
  assert.equal(sent.initial_value, 'control');
});

test('createMvOption sends percentage allocation', async () => {
  const { calls, fetchImpl } = mockFetch({ 'POST /projects/9/features/42/mv-options/': { body: { id: 7 } } });
  const client = new FlagsmithClient({ apiUrl: 'https://api.flagsmith.com/api/v1', apiKey: 'k', fetchImpl });
  await client.createMvOption(9, 42, { stringValue: 'treatment', defaultPercentageAllocation: 50 });
  const sent = JSON.parse(calls[0].opts.body);
  assert.equal(sent.string_value, 'treatment');
  assert.equal(sent.default_percentage_allocation, 50);
});

test('server rejections surface the server message', async () => {
  const { fetchImpl } = mockFetch({ 'POST /environments/env_key_123/experiment-metrics/': { ok: false, status: 400, body: { detail: 'name already exists' } } });
  const client = new FlagsmithClient({ apiUrl: 'https://api.flagsmith.com/api/v1', apiKey: 'k', fetchImpl });
  await assert.rejects(
    () => client.createMetric('env_key_123', { name: 'm' }),
    (err) => err instanceof FlagsmithApiError && err.status === 400 && /name already exists/.test(err.message),
  );
});
