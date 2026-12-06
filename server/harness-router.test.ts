import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createServer, type Server } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ProviderStore } from './provider-store';
import { createHarnessRouterApi } from './harness-router';
import { normalizeCatalog, parseIdList, selectRoute } from '../supabase/functions/_shared/harness-router-core.ts';

const listen = async (server: Server) => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as any).port}`;
};
const close = (server: Server) => new Promise<void>(resolve => server.close(() => resolve()));

const FIXTURE_KEY = 'fixture-harness-key-local-check-only';

test('shared core selects only allowlisted, backend-matched, usable routes', () => {
  const catalog = normalizeCatalog(
    { backends: { hermes: { models: [{ id: 'm-a' }, { id: 'm-off', available: false }] }, other: { models: [{ id: 'm-b' }] } } },
    { bases: [{ id: 'hermes', backend: 'hermes', status: 'ready', tools: [{ name: 'read' }, { name: 'write' }] }, { id: 'broken', backend: 'hermes', status: 'error' }] },
    { harnesses: [{ id: 'hermes-ro', base: 'hermes', name: 'Hermes read-only', disabledTools: ['write'] }] },
    { harnesses: parseIdList('hermes-ro, broken'), models: parseIdList('m-a,m-b,m-off') }
  );
  // Configured harness comes first and inherits a narrowed tool list.
  assert.equal(catalog.bases[0].id, 'hermes-ro');
  assert.deepEqual(catalog.bases[0].tools, ['read']);
  assert.equal(selectRoute(catalog, 'hermes-ro', 'm-a'), null);
  assert.match(selectRoute(catalog, 'hermes', 'm-a')!, /allowlist/);       // engine itself not allowlisted
  assert.match(selectRoute(catalog, 'broken', 'm-a')!, /not currently available/);
  assert.match(selectRoute(catalog, 'hermes-ro', 'm-b')!, /not available for that harness/); // wrong backend
  assert.match(selectRoute(catalog, 'hermes-ro', 'm-off')!, /not available/);
});

test('local HarnessRouter adapter fails closed and runs only allowlisted routes', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'quanta-harness-check-'));
  const runs: any[] = [];
  const upstreamApp = express();
  upstreamApp.use(express.json());
  upstreamApp.use((req, res, next) => (req.path === '/api/harness/v1/uhp' || req.get('authorization') === `Bearer ${FIXTURE_KEY}`) ? next() : res.status(401).end());
  upstreamApp.get('/api/harness/v1/uhp', (_req, res) => res.json({ implementation: { version: 'fixture-1' } }));
  upstreamApp.get('/api/harness/v1/models', (_req, res) => res.json({ backends: { hermes: { models: [{ id: 'fixture-model' }] }, other: { models: [{ id: 'other-model' }] } } }));
  upstreamApp.get('/api/harness/v1/bases', (_req, res) => res.json({ bases: [{ id: 'hermes', label: 'Hermes', backend: 'hermes', status: 'ready', tools: [{ name: 'read_file' }, { name: 'shell' }] }] }));
  // No configured-harness endpoint: the adapter must still list base engines.
  upstreamApp.post('/api/harness/v1/responses', (req, res) => {
    runs.push(req.body);
    if (req.body.input === 'make it time out') return res.json({ status: 'incomplete', incomplete_details: { reason: 'timeout' } });
    res.json({ id: 'resp_fixture', status: 'completed', model: req.body.model, metadata: { harness_id: req.body.metadata.harness_id }, output_text: 'fixture answer' });
  });
  const upstream = createServer(upstreamApp);
  const upstreamUrl = await listen(upstream);

  const store = new ProviderStore(directory);
  const app = express(); app.use(express.json());
  app.use('/api/harness-router', createHarnessRouterApi(store, `${upstreamUrl}/api/harness`));
  const server = createServer(app);
  const url = await listen(server);
  const call = (route: string, body?: any, method = body ? 'POST' : 'GET') => fetch(`${url}/api/harness-router${route}`, {
    method, headers: { 'Content-Type': 'application/json', 'X-Quanta-Client': 'local-ui' }, ...(body ? { body: JSON.stringify(body) } : {})
  });
  const run = (overrides: Record<string, string> = {}) => call('/run', { prompt: 'read-only question', harnessId: 'hermes', modelId: 'fixture-model', requestId: randomUUID(), ...overrides });

  const saved = { h: process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES, m: process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS };
  delete process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES;
  delete process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS;
  try {
    await t.test('requires the local UI header', async () => {
      assert.equal((await fetch(`${url}/api/harness-router/status`)).status, 403);
    });

    await t.test('status reports reachability and disabled execution with no allowlist', async () => {
      const status = await (await call('/status')).json();
      assert.deepEqual(status, { reachable: true, version: 'fixture-1', apiKeyConfigured: false, executionEnabled: false });
      assert.equal((await call('/credential', { apiKey: FIXTURE_KEY }, 'PUT')).status, 200);
    });

    await t.test('catalog loads without the configured-harness endpoint and marks nothing allowed', async () => {
      const catalog = await (await call('/capabilities')).json();
      assert.equal(catalog.executionEnabled, false);
      assert.deepEqual(catalog.bases.map((base: any) => [base.id, base.testAllowed]), [['hermes', false]]);
    });

    await t.test('runs are refused before any upstream call while allowlists are empty', async () => {
      const response = await run();
      assert.equal(response.status, 503);
      assert.equal(runs.length, 0);
    });

    await t.test('allowlisted route runs with the shared limits and safety instruction', async () => {
      process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES = 'hermes';
      process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS = 'fixture-model,other-model';
      const response = await run();
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.outputText, 'fixture answer');
      assert.equal(body.servedModel, 'fixture-model');
      assert.equal(runs.length, 1);
      assert.equal(runs[0].max_output_tokens, 512);
      assert.equal(runs[0].max_step, 2);
      assert.equal(runs[0].timeout_seconds, 90);
      assert.match(runs[0].instructions, /Do not place trades/);
    });

    await t.test('off-list, wrong-backend, and incomplete runs are rejected', async () => {
      assert.equal((await run({ harnessId: 'unknown' })).status, 400);
      assert.equal((await run({ modelId: 'other-model' })).status, 400); // allowlisted but on another backend
      assert.equal(runs.length, 1);
      const timedOut = await run({ prompt: 'make it time out' });
      assert.equal(timedOut.status, 504);
    });
  } finally {
    if (saved.h === undefined) delete process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES; else process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES = saved.h;
    if (saved.m === undefined) delete process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS; else process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS = saved.m;
    await close(server); await close(upstream);
    await rm(directory, { recursive: true, force: true });
  }
});
