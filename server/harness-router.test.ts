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
import {
  normalizeCatalog, parseIdList, publicCatalog, runBoundedTest, selectRoute, type RouterFetch
} from '../supabase/functions/_shared/harness-router-core.ts';

const listen = async (server: Server) => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as any).port}`;
};
const close = (server: Server) => new Promise<void>(resolve => server.close(() => resolve()));

const FIXTURE_KEY = 'fixture-harness-key-local-check-only';
const tools = (...names: string[]) => names.map(name => ({ name }));

// A fake HarnessRouter: one engine that can write, a configured read-only view of
// it, a research harness, and a harness that reports no tools at all.
function fixtureRouter(runs: any[]) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => (req.path === '/api/harness/v1/uhp' || req.get('authorization') === `Bearer ${FIXTURE_KEY}`) ? next() : res.status(401).end());
  app.get('/api/harness/v1/uhp', (_req, res) => res.json({ implementation: { version: 'fixture-1' } }));
  app.get('/api/harness/v1/models', (_req, res) => res.json({ backends: { hermes: { models: [{ id: 'fixture-model' }] }, other: { models: [{ id: 'other-model' }] } } }));
  app.get('/api/harness/v1/bases', (_req, res) => res.json({ bases: [
    { id: 'hermes', label: 'Hermes', backend: 'hermes', status: 'ready', tools: tools('read_file', 'grep', 'bash') },
    { id: 'scout', label: 'Scout', backend: 'hermes', status: 'ready', tools: tools('read_file', 'web_search') },
    { id: 'mute', label: 'Mute', backend: 'hermes', status: 'ready', tools: [] }
  ] }));
  app.get('/api/harness/v1/orgs/local/harnesses', (_req, res) => res.json({ harnesses: [{ id: 'hermes-ro', base: 'hermes', name: 'Hermes read-only', disabledTools: ['bash'] }] }));
  app.post('/api/harness/v1/responses', (req, res) => {
    runs.push(req.body);
    if (req.body.input === 'make it time out') return res.json({ status: 'incomplete', incomplete_details: { reason: 'timeout' } });
    res.json({ id: 'resp_fixture', status: 'completed', model: req.body.model, metadata: { harness_id: req.body.metadata.harness_id }, output_text: 'fixture answer' });
  });
  return createServer(app);
}

test('shared core: tool profile, allowlist and backend all gate admission', () => {
  const allow = { harnesses: parseIdList('hermes-ro, hermes'), models: parseIdList('m-a,m-b') };
  const catalog = normalizeCatalog(
    { backends: { hermes: { models: [{ id: 'm-a' }] }, other: { models: [{ id: 'm-b' }] } } },
    { bases: [{ id: 'hermes', backend: 'hermes', status: 'ready', tools: tools('read_file', 'write_file') }, { id: 'odd', backend: 'hermes', status: 'ready', tools: [{ name: 'read_file' }, {}] }] },
    { harnesses: [{ id: 'hermes-ro', base: 'hermes', disabledTools: ['write_file'] }] },
    allow
  );
  const byId = Object.fromEntries(catalog.bases.map(base => [base.id, base]));
  assert.equal(catalog.bases[0].id, 'hermes-ro');
  assert.equal(byId['hermes-ro'].readOnly, true);
  assert.equal(byId.hermes.readOnly, false);
  assert.equal(byId.odd.readOnly, false, 'an unnamed tool must not disappear from the check');
  assert.equal(selectRoute(catalog, 'hermes-ro', 'm-a', 'read-only'), null);
  assert.equal(selectRoute(catalog, 'hermes', 'm-a', 'read-only')?.status, 409);  // allowlisted but writable
  assert.equal(selectRoute(catalog, 'odd', 'm-a', 'read-only')?.status, 400);     // not allowlisted
  assert.equal(selectRoute(catalog, 'hermes-ro', 'm-b', 'read-only')?.status, 400); // wrong backend
  // Display trimming never changes the verdicts computed on the full list.
  const many = normalizeCatalog({}, { bases: [{ id: 'big', backend: 'x', tools: [...tools(...Array.from({ length: 45 }, () => 'read_file')), { name: 'bash' }] }] }, null, null);
  assert.equal(publicCatalog(many).bases[0].tools.length, 40);
  assert.equal(publicCatalog(many).bases[0].readOnly, false);
});

test('shared core: hosted-style policy fails closed and refuses research', async () => {
  const calls: string[] = [];
  const fetchRouter: RouterFetch = async path => { calls.push(path); return new Response('{}', { status: 500 }); };
  const body = { prompt: 'q', harnessId: 'h', modelId: 'm', requestId: randomUUID() };
  const empty = await runBoundedTest(fetchRouter, { allow: { harnesses: new Set(), models: new Set() }, profiles: ['read-only'], timeoutSeconds: 45 }, body);
  assert.equal(empty.status, 503);
  const research = await runBoundedTest(fetchRouter, { allow: { harnesses: new Set(['h']), models: new Set(['m']) }, profiles: ['read-only'], timeoutSeconds: 45 }, { ...body, profile: 'research' });
  assert.equal(research.status, 400);
  assert.deepEqual(calls, [], 'refusals must happen before any upstream call');
});

test('local HarnessRouter adapter runs only harnesses whose tools fit the profile', async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'quanta-harness-check-'));
  const runs: any[] = [];
  const upstream = fixtureRouter(runs);
  const upstreamUrl = await listen(upstream);
  const app = express(); app.use(express.json());
  app.use('/api/harness-router', createHarnessRouterApi(new ProviderStore(directory), `${upstreamUrl}/api/harness`));
  const server = createServer(app);
  const url = await listen(server);
  const call = (route: string, body?: any, method = body ? 'POST' : 'GET') => fetch(`${url}/api/harness-router${route}`, {
    method, headers: { 'Content-Type': 'application/json', 'X-Quanta-Client': 'local-ui' }, ...(body ? { body: JSON.stringify(body) } : {})
  });
  const run = (overrides: Record<string, string> = {}) => call('/run', { prompt: 'read-only question', harnessId: 'hermes-ro', modelId: 'fixture-model', requestId: randomUUID(), ...overrides });

  try {
    await t.test('requires the local UI header', async () => {
      assert.equal((await fetch(`${url}/api/harness-router/status`)).status, 403);
    });

    await t.test('status and catalog report per-harness verdicts', async () => {
      assert.deepEqual(await (await call('/status')).json(), { reachable: true, version: 'fixture-1', apiKeyConfigured: false, executionEnabled: true });
      assert.equal((await call('/credential', { apiKey: FIXTURE_KEY }, 'PUT')).status, 200);
      const catalog = await (await call('/capabilities')).json();
      assert.deepEqual(catalog.bases.map((base: any) => [base.id, base.readOnly, base.testAllowed]),
        [['hermes-ro', true, true], ['hermes', false, true], ['scout', false, true], ['mute', false, true]]);
    });

    await t.test('a read-only harness runs with the shared limits and safety instruction', async () => {
      const response = await run();
      assert.equal(response.status, 200);
      assert.equal((await response.json()).outputText, 'fixture answer');
      assert.equal(runs[0].max_output_tokens, 512);
      assert.equal(runs[0].max_step, 2);
      assert.equal(runs[0].timeout_seconds, 90);
      assert.equal(runs[0].metadata.quanta_capability_profile, 'read-only');
      assert.match(runs[0].instructions, /Do not place trades/);
    });

    await t.test('writable, unverified and wrong-backend routes never reach the router', async () => {
      assert.equal((await run({ harnessId: 'hermes' })).status, 409);
      assert.equal((await run({ harnessId: 'mute' })).status, 409);
      assert.equal((await run({ harnessId: 'scout' })).status, 409);   // network-read is outside read-only
      assert.equal((await run({ modelId: 'other-model' })).status, 400);
      assert.equal(runs.length, 1);
    });

    await t.test('the research profile admits network-read tools locally', async () => {
      assert.equal((await run({ harnessId: 'scout', profile: 'research' })).status, 200);
      assert.equal(runs.at(-1).metadata.quanta_capability_profile, 'research');
    });

    await t.test('an incomplete run is reported as a failure', async () => {
      assert.equal((await run({ prompt: 'make it time out' })).status, 504);
    });
  } finally {
    await close(server); await close(upstream);
    await rm(directory, { recursive: true, force: true });
  }
});
