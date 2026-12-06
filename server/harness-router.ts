import express, { type Request, type Response } from 'express';
import { ProviderStore } from './provider-store';
import {
  executionEnabled, loadCatalog, parseIdList, readStatus, runBoundedTest,
  type Allowlists, type AdapterReply, type RouterFetch
} from '../supabase/functions/_shared/harness-router-core.ts';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
const DEFAULT_HARNESS_ROUTER_API = 'http://127.0.0.1:3100/api/harness';
const LOCAL_RUN_TIMEOUT_SECONDS = 90;

function error(res: Response, status: number, message: string) {
  return res.status(status).json({ error: { message } });
}

function send(res: Response, reply: AdapterReply) {
  return res.status(reply.status).set('Cache-Control', 'no-store').json(reply.body);
}

// Same fail-closed rule as the hosted function: a local test run needs both
// lists set (in .env / .env.local), so a harness with write tools is never
// runnable merely because it appears in the live catalog.
function localAllowlists(): Allowlists {
  return {
    harnesses: parseIdList(process.env.LOCAL_HARNESS_ROUTER_ALLOWED_HARNESSES),
    models: parseIdList(process.env.LOCAL_HARNESS_ROUTER_ALLOWED_MODELS)
  };
}

function requireLocalUi(req: Request, res: Response, next: (error?: unknown) => void) {
  const origin = req.get('origin');
  if (!LOCAL_HOSTS.has(req.hostname) || req.get('X-Quanta-Client') !== 'local-ui') {
    return error(res, 403, 'Local QuantaCore access required.');
  }
  if (origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return error(res, 403, 'Cross-origin settings access denied.');
  }
  next();
}

/**
 * `routerApi` is fixed to the loopback runtime in production; tests pass a
 * fixture server's address. It is never taken from a request.
 */
export function createHarnessRouterApi(store: ProviderStore, routerApi = DEFAULT_HARNESS_ROUTER_API) {
  const routerFetch = (apiKey?: string): RouterFetch => (path, init = {}, timeoutMs = 4000) => fetch(`${routerApi}${path}`, {
    ...init,
    headers: {
      ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
      ...(init.headers || {})
    },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs)
  });

  const router = express.Router();
  router.use(requireLocalUi);

  router.get('/status', async (_req, res) => {
    const [status, apiKey] = await Promise.all([readStatus(routerFetch()), store.harnessRouterKey()]);
    res.set('Cache-Control', 'no-store').json({
      ...status,
      apiKeyConfigured: Boolean(apiKey),
      executionEnabled: executionEnabled(localAllowlists())
    });
  });

  router.get('/capabilities', async (_req, res) => {
    const apiKey = await store.harnessRouterKey();
    if (!apiKey) return error(res, 409, 'Add a HarnessRouter API key before loading its catalog.');
    const allow = localAllowlists();
    const loaded = await loadCatalog(routerFetch(apiKey), allow);
    if ('reply' in loaded) return send(res, loaded.reply);
    res.set('Cache-Control', 'no-store').json({ ...loaded.catalog, executionEnabled: executionEnabled(allow) });
  });

  router.post('/run', async (req, res) => {
    const apiKey = await store.harnessRouterKey();
    if (!apiKey) return error(res, 409, 'Add a HarnessRouter API key before starting a test run.');
    send(res, await runBoundedTest(routerFetch(apiKey), localAllowlists(), req.body, LOCAL_RUN_TIMEOUT_SECONDS));
  });

  router.put('/credential', async (req, res) => {
    const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    if (!apiKey || apiKey.length > 4096 || /[\r\n]/.test(apiKey)) return error(res, 400, 'Enter a valid HarnessRouter API key.');
    try {
      const response = await routerFetch(apiKey)('/v1/models');
      if (!response.ok) {
        await response.body?.cancel();
        return error(res, response.status === 401 || response.status === 403 ? 401 : 502,
          response.status === 401 || response.status === 403 ? 'HarnessRouter rejected that API key; it was not saved.' : 'Could not validate the key against the local HarnessRouter instance.');
      }
      await response.body?.cancel();
      await store.setHarnessRouterKey(apiKey);
      res.set('Cache-Control', 'no-store').json({ configured: true });
    } catch (cause: any) {
      error(res, 502, cause?.name === 'TimeoutError' ? 'HarnessRouter validation timed out; the key was not saved.' : 'Could not validate the key against the local HarnessRouter instance.');
    }
  });

  router.delete('/credential', async (_req, res) => {
    await store.setHarnessRouterKey('');
    res.set('Cache-Control', 'no-store').json({ configured: false });
  });

  return router;
}
