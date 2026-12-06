import { withSupabase } from 'npm:@supabase/server@^1';
import { Ratelimit } from 'npm:@upstash/ratelimit@^2';
import { Redis } from 'npm:@upstash/redis@^1';
import {
  executionEnabled, loadCatalog, parseIdList, publicCatalog, readStatus, runBoundedTest,
  type AdapterPolicy, type AdapterReply, type RouterFetch
} from '../_shared/harness-router-core.ts';

const DEFAULT_ORIGIN = 'https://quanta-core.vercel.app';
const MAX_BODY_CHARS = 8_000;

type Limiter = { limit(key: string): Promise<{ success: boolean; reset: number }> };
type LimiterSet = {
  minute: Limiter;
  day: Limiter;
  ipMinute: Limiter;
  runMinute: Limiter;
  runDay: Limiter;
};

let limiterSet: LimiterSet | undefined;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

const SECURITY_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

function errorResponse(status: number, message: string, headers: HeadersInit = {}) {
  return Response.json({ error: { message } }, { status, headers: { ...SECURITY_HEADERS, ...headers } });
}

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, { status, headers: SECURITY_HEADERS });
}

const replyResponse = (reply: AdapterReply) => jsonResponse(reply.body, reply.status);

function allowedOrigins() {
  const configured = Deno.env.get('QUANTA_ALLOWED_ORIGINS')?.split(',').map(value => value.trim()).filter(Boolean);
  return new Set(configured?.length ? configured : [DEFAULT_ORIGIN]);
}

// Self-hosted fallback: a sliding window kept in Postgres by the
// quanta_rate_hit() function (service role only). Any failure fails closed.
function postgresLimiter(prefix: string, max: number, windowSeconds: number): Limiter | null {
  const base = Deno.env.get('SUPABASE_URL')?.trim().replace(/\/+$/, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (!base || !serviceKey) return null;
  return {
    async limit(key: string) {
      const response = await fetch(`${base}/rest/v1/rpc/quanta_rate_hit`, {
        method: 'POST',
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_bucket: `${prefix}:${key}`, p_window_seconds: windowSeconds, p_limit: max }),
        signal: AbortSignal.timeout(5_000)
      });
      if (!response.ok) throw new Error(`rate limiter returned ${response.status}`);
      const result = await response.json();
      if (typeof result?.success !== 'boolean') throw new Error('rate limiter returned no verdict');
      return { success: result.success, reset: Number(result.reset) || Date.now() + windowSeconds * 1000 };
    }
  };
}

function getPostgresLimiters(): LimiterSet | null {
  const spec: [keyof LimiterSet, string, number, number][] = [
    ['minute', 'quanta:harness:minute', 10, 60], ['day', 'quanta:harness:day', 120, 86_400],
    ['ipMinute', 'quanta:harness:ip', 30, 60], ['runMinute', 'quanta:harness:run-minute', 3, 60],
    ['runDay', 'quanta:harness:run-day', 20, 86_400]
  ];
  const built = spec.map(([name, prefix, max, seconds]) => [name, postgresLimiter(prefix, max, seconds)] as const);
  if (built.some(([, limiter]) => !limiter)) return null;
  return Object.fromEntries(built) as LimiterSet;
}

function getLimiters(): LimiterSet {
  if (limiterSet) return limiterSet;
  const url = Deno.env.get('UPSTASH_REDIS_REST_URL')?.trim();
  const token = Deno.env.get('UPSTASH_REDIS_REST_TOKEN')?.trim();
  if (!url || !token) {
    const fallback = getPostgresLimiters();
    if (!fallback) throw new Error('Hosted request limits are not configured.');
    return (limiterSet = fallback);
  }
  const redis = new Redis({ url, token });
  limiterSet = {
    minute: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(10, '1 m'), prefix: 'quanta:harness:minute', analytics: false }),
    day: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(120, '1 d'), prefix: 'quanta:harness:day', analytics: false }),
    ipMinute: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(30, '1 m'), prefix: 'quanta:harness:ip', analytics: false }),
    runMinute: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(3, '1 m'), prefix: 'quanta:harness:run-minute', analytics: false }),
    runDay: new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, '1 d'), prefix: 'quanta:harness:run-day', analytics: false })
  };
  return limiterSet;
}

async function checkLimits(userId: string, request: Request, isRun: boolean) {
  let limiters: LimiterSet;
  try { limiters = getLimiters(); }
  catch { return errorResponse(503, 'Hosted request limits are not configured.'); }
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  try {
    const checks = await Promise.all([
      limiters.minute.limit(`user:${userId}`),
      limiters.day.limit(`user:${userId}`),
      ...(forwarded ? [limiters.ipMinute.limit(`ip:${forwarded}`)] : []),
      ...(isRun ? [limiters.runMinute.limit(`user:${userId}`), limiters.runDay.limit(`user:${userId}`)] : [])
    ]);
    if (checks.some(check => !check.success)) {
      const reset = Math.max(...checks.map(check => check.reset));
      return errorResponse(429, 'Hosted HarnessRouter test limit reached. Try again later.', {
        'Retry-After': String(Math.max(1, Math.ceil((reset - Date.now()) / 1000)))
      });
    }
    return null;
  } catch {
    return errorResponse(503, 'Hosted request limits are temporarily unavailable.');
  }
}

function routerConfig() {
  const rawBase = Deno.env.get('HARNESS_ROUTER_BASE_URL')?.trim();
  const apiKey = Deno.env.get('HARNESS_ROUTER_API_KEY')?.trim();
  if (!rawBase || !apiKey) return null;
  try {
    const parsed = new URL(rawBase);
    // HTTPS everywhere, except a router on this same host (self-hosted Zo):
    // plain http is allowed only to a loopback address.
    const loopbackHttp = parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname);
    if ((parsed.protocol !== 'https:' && !loopbackHttp) || parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    return { baseUrl: `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`, apiKey };
  } catch { return null; }
}

// Hosted is strictly tighter than local: the operator allowlist AND the
// read-only tool profile must both pass, research (network-read) is not
// offered to signed-in strangers, and the run budget fits the function limit.
function hostedPolicy(): AdapterPolicy {
  return {
    allow: {
      harnesses: parseIdList(Deno.env.get('HARNESS_ROUTER_ALLOWED_HARNESSES')),
      models: parseIdList(Deno.env.get('HARNESS_ROUTER_ALLOWED_MODELS'))
    },
    profiles: ['read-only'],
    timeoutSeconds: 45
  };
}

function routerFetch(config: { baseUrl: string; apiKey: string }): RouterFetch {
  return (path, init = {}, timeoutMs = 15_000) => fetch(`${config.baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${config.apiKey}`, ...(init.headers || {}) },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs)
  });
}

async function readPayload(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) throw new Error('Request body is too large.');
  try { return JSON.parse(raw); }
  catch { throw new Error('Request body must be valid JSON.'); }
}

Deno.serve(withSupabase({ auth: 'user' }, async (request, context) => {
  const origin = request.headers.get('origin');
  if (!origin || !allowedOrigins().has(origin)) return errorResponse(403, 'This origin is not allowed.');
  const userId = context.userClaims?.id;
  if (!userId) return errorResponse(401, 'Sign in to use hosted HarnessRouter.');

  let payload: unknown;
  try { payload = await readPayload(request); }
  catch (cause) { return errorResponse(400, cause instanceof Error ? cause.message : 'Invalid request.'); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return errorResponse(400, 'Invalid HarnessRouter request.');
  const input = payload as Record<string, unknown>;
  const action = input.action;
  if (!['status', 'catalog', 'run'].includes(String(action))) return errorResponse(400, 'Choose status, catalog, or run.');
  const limited = await checkLimits(userId, request, action === 'run');
  if (limited) return limited;

  const config = routerConfig();
  if (!config) {
    if (action === 'status') return jsonResponse({ reachable: false, version: null, apiKeyConfigured: false, executionEnabled: false });
    return errorResponse(503, 'Hosted HarnessRouter is not configured. Set its HTTPS endpoint and server-side API key first.');
  }
  const policy = hostedPolicy();
  const fetchRouter = routerFetch(config);

  if (action === 'status') {
    return jsonResponse({ ...(await readStatus(fetchRouter)), apiKeyConfigured: true, executionEnabled: executionEnabled(policy.allow) });
  }

  if (action === 'catalog') {
    const loaded = await loadCatalog(fetchRouter, policy.allow);
    if ('reply' in loaded) return replyResponse(loaded.reply);
    return jsonResponse({ ...publicCatalog(loaded.catalog), executionEnabled: executionEnabled(policy.allow) });
  }

  return replyResponse(await runBoundedTest(fetchRouter, policy, input));
}));
