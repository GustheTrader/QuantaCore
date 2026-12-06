// Shared HarnessRouter adapter logic for both QuantaCore entry points:
//   - server/harness-router.ts (local Express, Node via tsx)
//   - supabase/functions/quanta-harness-router (hosted, Deno)
// Keep this file runtime-neutral: only fetch/Response types and sibling
// _shared modules, no Node, Deno, or npm imports. Each adapter supplies its
// own authenticated fetcher, timeout, allowed profiles, and (hosted only) an
// operator allowlist. Catalog rules, the tool-permission boundary, run limits,
// the safety instruction, and result handling live here so the paths cannot drift.
import { checkProfile, type CapabilityProfile } from './capability-profiles.ts';

export type { CapabilityProfile };

export const MAX_PROMPT_CHARS = 3_000;
export const MAX_OUTPUT_CHARS = 16_000;
export const MAX_OUTPUT_TOKENS = 512;
export const MAX_STEPS = 2;
const MAX_TOOLS_SHOWN = 40;
/** Configured (policy-bearing) harnesses for the router's default org. */
export const CONFIGURED_HARNESSES_PATH = '/v1/orgs/local/harnesses';

export const RUN_INSTRUCTIONS = 'This is a bounded test run. Use only the configured tools and read-only data for this harness. Do not place trades, move money, purchase, send messages, deploy, or modify external systems. If a requested action would do so, stop and describe what approval would be needed.';

const UNUSABLE_STATUSES = new Set(['disabled', 'unavailable', 'error']);
const REQUEST_ID = /^[0-9a-f-]{36}$/i;

export type RouterFetch = (path: string, init?: RequestInit, timeoutMs?: number) => Promise<Response>;

/**
 * Operator allowlist of harness and model IDs. `null` means "no ID gate":
 * only the tool-permission profile decides (local). Hosted always passes one.
 */
export type Allowlists = { harnesses: Set<string>; models: Set<string> } | null;

export interface AdapterPolicy {
  allow: Allowlists;
  /** Profiles a caller may request; the first is the default. */
  profiles: CapabilityProfile[];
  timeoutSeconds: number;
}

export interface CatalogModel {
  backend: string;
  id: string;
  available: boolean;
  testAllowed: boolean;
}

export interface CatalogHarness {
  id: string;
  label: string;
  backend: string;
  status: string;
  /** Every tool the harness exposes; unnamed tools are kept as '' so they fail the check. */
  tools: string[];
  testAllowed: boolean;
  /** True only when every exposed tool fits the read-only profile. */
  readOnly: boolean;
  permission: string;
}

export interface Catalog {
  models: CatalogModel[];
  bases: CatalogHarness[];
}

export interface RunInput {
  prompt: string;
  harnessId: string;
  modelId: string;
  requestId: string;
  profile: CapabilityProfile;
}

/** An HTTP status plus a JSON body for the adapter to send unchanged. */
export interface AdapterReply {
  status: number;
  body: unknown;
}

const fail = (status: number, message: string): AdapterReply => ({ status, body: { error: { message } } });

/** Parse a comma-separated ID list from an env var or secret. Empty → empty set. */
export function parseIdList(raw: string | null | undefined): Set<string> {
  return new Set((raw || '').split(',').map(value => value.trim()).filter(Boolean));
}

/** No allowlist → enabled. An allowlist fails closed until both lists name an ID. */
export function executionEnabled(allow: Allowlists) {
  return !allow || (allow.harnesses.size > 0 && allow.models.size > 0);
}

export function isUsableStatus(status: unknown) {
  return !UNUSABLE_STATUSES.has(String(status || '').toLowerCase());
}

export function extractOutputText(payload: any) {
  if (typeof payload?.output_text === 'string') return payload.output_text.slice(0, MAX_OUTPUT_CHARS);
  const chunks = Array.isArray(payload?.output) ? payload.output.flatMap((item: any) =>
    Array.isArray(item?.content) ? item.content.filter((part: any) => typeof part?.text === 'string').map((part: any) => part.text) : []
  ) : [];
  return chunks.join('\n').slice(0, MAX_OUTPUT_CHARS);
}

// Base engines and configured harnesses have different IDs. Keep both, with
// configured harnesses first so a saved task policy (and its narrowed tool
// list) is what gets selected by default.
function mergeHarnesses(basesPayload: any, harnessesPayload: any) {
  const engines = Array.isArray(basesPayload?.bases) ? basesPayload.bases : [];
  const configured = (Array.isArray(harnessesPayload?.harnesses) ? harnessesPayload.harnesses : [])
    .flatMap((harness: any) => {
      const engine = engines.find((base: any) => base?.id === harness?.base);
      if (!engine || !harness?.id) return [];
      const disabled = new Set(Array.isArray(harness.disabledTools) ? harness.disabledTools : []);
      return [{
        ...engine,
        id: harness.id,
        label: harness.name || harness.id,
        tools: (Array.isArray(engine.tools) ? engine.tools : []).filter((tool: any) => !disabled.has(tool?.name))
      }];
    });
  return [...configured, ...engines];
}

/** Normalize raw router payloads. Tool lists stay complete for permission checks. */
export function normalizeCatalog(modelsPayload: any, basesPayload: any, harnessesPayload: any, allow: Allowlists): Catalog {
  const models = Object.entries(modelsPayload?.backends || {}).flatMap(([backend, value]: [string, any]) =>
    (Array.isArray(value?.models) ? value.models : []).filter((model: any) => model?.id).map((model: any) => ({
      backend: String(backend).slice(0, 80),
      id: String(model.id).slice(0, 200),
      available: model.available !== false,
      testAllowed: !allow || allow.models.has(String(model.id))
    }))
  ).slice(0, 500);
  const bases = mergeHarnesses(basesPayload, harnessesPayload).slice(0, 100).map((base: any) => {
    const tools: string[] = (Array.isArray(base?.tools) ? base.tools : []).map((tool: any) => typeof tool?.name === 'string' ? tool.name : '');
    const check = checkProfile(tools, 'read-only');
    return {
      id: String(base?.id || '').slice(0, 120),
      label: String(base?.label || base?.id || 'Unknown harness').slice(0, 120),
      backend: String(base?.backend || '').slice(0, 80),
      status: String(base?.status || 'unknown').slice(0, 40),
      tools,
      testAllowed: !allow || allow.harnesses.has(String(base?.id)),
      readOnly: check.allowed,
      permission: check.reason
    };
  }).filter((base: CatalogHarness) => base.id);
  return { models, bases };
}

/** The browser view: same verdicts, tool lists trimmed for display. */
export function publicCatalog(catalog: Catalog): Catalog {
  return { models: catalog.models, bases: catalog.bases.map(base => ({ ...base, tools: base.tools.slice(0, MAX_TOOLS_SHOWN) })) };
}

function authFailure(status: number) {
  return status === 401 || status === 403;
}

/** Read UHP discovery. Never throws; an unreachable router is a normal state. */
export async function readStatus(fetchRouter: RouterFetch): Promise<{ reachable: boolean; version: string | null }> {
  try {
    const response = await fetchRouter('/v1/uhp');
    if (!response.ok) {
      await response.body?.cancel();
      return { reachable: false, version: null };
    }
    const discovery: any = await response.json();
    const version = discovery?.implementation?.version || discovery?.version || null;
    return { reachable: true, version: typeof version === 'string' ? version.slice(0, 80) : null };
  } catch {
    return { reachable: false, version: null };
  }
}

/**
 * Load the live catalog. Models and bases are required; configured harnesses
 * are optional, so a router without the org endpoint still lists its engines.
 */
export async function loadCatalog(fetchRouter: RouterFetch, allow: Allowlists): Promise<{ ok: true; catalog: Catalog } | { ok: false; reply: AdapterReply }> {
  try {
    const [modelsResponse, basesResponse, harnessesResponse] = await Promise.all([
      fetchRouter('/v1/models'),
      fetchRouter('/v1/bases'),
      fetchRouter(CONFIGURED_HARNESSES_PATH).catch(() => null)
    ]);
    const failed = [modelsResponse, basesResponse].find(response => !response.ok);
    if (failed) {
      await Promise.all([modelsResponse.body?.cancel(), basesResponse.body?.cancel(), harnessesResponse?.body?.cancel()]);
      return {
        ok: false,
        reply: authFailure(failed.status)
          ? fail(401, 'HarnessRouter rejected its API key.')
          : fail(502, 'HarnessRouter capability catalog is unavailable.')
      };
    }
    let harnessesPayload: any = null;
    if (harnessesResponse?.ok) harnessesPayload = await harnessesResponse.json().catch(() => null);
    else await harnessesResponse?.body?.cancel();
    const [modelsPayload, basesPayload] = await Promise.all([modelsResponse.json(), basesResponse.json()]);
    return { ok: true, catalog: normalizeCatalog(modelsPayload, basesPayload, harnessesPayload, allow) };
  } catch (cause: any) {
    const timeout = cause?.name === 'TimeoutError' || cause?.name === 'AbortError';
    return { ok: false, reply: fail(timeout ? 504 : 502, timeout ? 'HarnessRouter catalog timed out.' : 'HarnessRouter catalog could not be reached.') };
  }
}

export function parseRunInput(body: any, profiles: CapabilityProfile[]): { ok: true; input: RunInput } | { ok: false; reply: AdapterReply } {
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  const harnessId = typeof body?.harnessId === 'string' ? body.harnessId.trim() : '';
  const modelId = typeof body?.modelId === 'string' ? body.modelId.trim() : '';
  const requestId = typeof body?.requestId === 'string' ? body.requestId : '';
  if (!prompt || prompt.length > MAX_PROMPT_CHARS || !harnessId || harnessId.length > 160 || !modelId || modelId.length > 200 || !REQUEST_ID.test(requestId)) {
    return { ok: false, reply: fail(400, 'Provide a prompt up to 3,000 characters, a listed harness and model, and a valid request ID.') };
  }
  const profile = body?.profile === undefined ? profiles[0] : body.profile;
  if (!profiles.includes(profile)) {
    return { ok: false, reply: fail(400, `This route accepts only the ${profiles.join(' or ')} capability profile.`) };
  }
  return { ok: true, input: { prompt, harnessId, modelId, requestId, profile } };
}

/**
 * Admission check against the live catalog. Order matters for clear errors:
 * availability, then operator allowlist, then backend match, then the
 * tool-permission profile on every tool the harness actually exposes.
 */
export function selectRoute(catalog: Catalog, harnessId: string, modelId: string, profile: CapabilityProfile): AdapterReply | null {
  const harness = catalog.bases.find(base => base.id === harnessId);
  if (!harness || !isUsableStatus(harness.status)) return fail(400, 'The selected harness is not currently available. Refresh the catalog and try again.');
  if (!harness.testAllowed) return fail(400, 'The selected harness is not on the test allowlist.');
  const model = catalog.models.find(candidate => candidate.id === modelId && candidate.backend === harness.backend);
  if (!model || !model.available) return fail(400, 'The selected model is not available for that harness. Refresh the catalog and try again.');
  if (!model.testAllowed) return fail(400, 'The selected model is not on the test allowlist.');
  // The instructions sent with the run are a second layer, not the permission boundary.
  const permission = checkProfile(harness.tools, profile);
  if (!permission.allowed) return fail(409, permission.reason);
  return null;
}

/**
 * Validate, admit against the live catalog, run one bounded turn, and shape
 * the reply. Only a `completed` run is returned as a result.
 */
export async function runBoundedTest(fetchRouter: RouterFetch, policy: AdapterPolicy, body: unknown): Promise<AdapterReply> {
  if (!executionEnabled(policy.allow)) {
    return fail(503, 'Test runs are disabled until an operator configures allowed read-only harness and model IDs.');
  }
  const parsed = parseRunInput(body, policy.profiles);
  if ('reply' in parsed) return parsed.reply;
  const { prompt, harnessId, modelId, requestId, profile } = parsed.input;

  const loaded = await loadCatalog(fetchRouter, policy.allow);
  if ('reply' in loaded) return loaded.reply;
  const rejection = selectRoute(loaded.catalog, harnessId, modelId, profile);
  if (rejection) return rejection;

  try {
    const upstream = await fetchRouter('/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestId },
      body: JSON.stringify({
        input: prompt,
        model: modelId,
        metadata: { harness_id: harnessId, quanta_test_run: true, quanta_capability_profile: profile },
        instructions: RUN_INSTRUCTIONS,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        max_step: MAX_STEPS,
        timeout_seconds: policy.timeoutSeconds,
        store: false
      })
    }, (policy.timeoutSeconds + 15) * 1000);
    if (!upstream.ok) {
      await upstream.body?.cancel();
      if (authFailure(upstream.status)) return fail(401, 'HarnessRouter rejected its API key.');
      if (upstream.status === 429) return fail(429, 'HarnessRouter is rate limiting test runs. Try again shortly.');
      return fail(502, 'HarnessRouter could not complete this test run.');
    }
    const result: any = await upstream.json();
    if (result?.status !== 'completed') {
      const timedOut = result?.incomplete_details?.reason === 'timeout';
      return fail(timedOut ? 504 : 502, timedOut
        ? 'HarnessRouter started the task but reached its run timeout. No agent reply was completed.'
        : `HarnessRouter returned ${String(result?.status || 'unknown').slice(0, 40)}. No completed agent reply is available.`);
    }
    return {
      status: 200,
      body: {
        responseId: typeof result?.id === 'string' ? result.id.slice(0, 160) : null,
        status: 'completed',
        harnessId: String(result?.metadata?.harness_id || harnessId).slice(0, 160),
        requestedModel: modelId,
        servedModel: String(result?.model || '').slice(0, 200) || null,
        modelFallback: result?.metadata?.model_fallback === true,
        outputText: extractOutputText(result)
      }
    };
  } catch (cause: any) {
    const timeout = cause?.name === 'TimeoutError' || cause?.name === 'AbortError';
    return fail(timeout ? 504 : 502, timeout ? 'HarnessRouter test run timed out.' : 'HarnessRouter test run could not be reached.');
  }
}
