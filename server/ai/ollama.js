// Talks to the Ollama AI server (free, runs on our own GPU PC).
//
// Settings (environment variables, read in server/index.js):
//   OLLAMA_URL     e.g. http://100.81.171.199:11434. Not set = keyword rules only.
//   OLLAMA_MODEL   default gemma3:12b
//   AI_TIMEOUT_MS  how long one AI answer may take, default 20000 (20 s)
//
// Uses Node's built-in fetch, so there is nothing to install.

const HEALTH_CACHE_MS = 30000;
const HEALTH_TIMEOUT_MS = 3000;
// The first request after the model loads takes about 46 s, so warming up
// gets much longer than a normal answer.
const WARM_UP_TIMEOUT_MS = 180000;

// kind: 'not_configured' | 'unreachable' | 'timeout' | 'http' | 'invalid_json'
class AiError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

function createOllamaClient({
  url = '', model = 'gemma3:12b', timeoutMs = 20000, fetchImpl = fetch, now = Date.now,
} = {}) {
  const baseUrl = String(url || '').replace(/\/+$/, '');
  let health = null; // { reachable, problem, checkedAt }
  let warming = null; // set while warmUp() runs, so reports can wait for it

  function remember(reachable, problem = '') {
    health = { reachable, problem, checkedAt: now() };
  }

  async function send(path, options, timeout) {
    if (!baseUrl) throw new AiError('not_configured', 'OLLAMA_URL is not set');
    let response;
    try {
      response = await fetchImpl(baseUrl + path, { ...options, signal: AbortSignal.timeout(timeout) });
    } catch (error) {
      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        throw new AiError('timeout', `no answer within ${Math.round(timeout / 1000)} s`);
      }
      remember(false, 'cannot connect');
      throw new AiError('unreachable', `cannot connect to ${baseUrl}`);
    }
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new AiError('http', `Ollama answered ${response.status} ${body.slice(0, 200)}`.trim());
    }
    return response;
  }

  // Is Ollama up and does it have our model? Cached for 30 s so the header
  // badge and every report do not each ask again.
  async function checkHealth({ fresh = false } = {}) {
    if (!baseUrl) return { reachable: false, problem: 'OLLAMA_URL is not set' };
    if (!fresh && health && now() - health.checkedAt < HEALTH_CACHE_MS) return health;
    try {
      const response = await send('/api/tags', { method: 'GET' }, HEALTH_TIMEOUT_MS);
      const { models = [] } = await response.json();
      const names = models.map(m => m.name);
      const wanted = model.includes(':') ? model : `${model}:latest`;
      if (names.includes(wanted)) remember(true);
      else remember(false, `model ${model} is not installed`);
    } catch (error) {
      remember(false, error.message);
    }
    return health;
  }

  // One AI request. Returns { json, raw, stats }:
  //   json  the parsed answer
  //   raw   the text the model sent back
  //   stats timings Ollama reports (load_ms > 0 means the model had to load)
  // Throws AiError with kind 'invalid_json' if the answer is not JSON.
  async function chat({ system, user, images = [], schema, timeout = timeoutMs }) {
    const userMessage = { role: 'user', content: user };
    if (images.length) userMessage.images = images;
    const response = await send('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: schema,
        options: { temperature: 0 },
        messages: [{ role: 'system', content: system }, userMessage],
      }),
    }, timeout);
    remember(true);

    const data = await response.json().catch(() => ({}));
    const raw = data.message?.content ?? '';
    const stats = {
      total_ms: Math.round((data.total_duration || 0) / 1e6),
      load_ms: Math.round((data.load_duration || 0) / 1e6),
    };
    try {
      return { json: JSON.parse(raw), raw, stats };
    } catch {
      const error = new AiError('invalid_json', 'the AI answer was not valid JSON');
      error.raw = raw;
      throw error;
    }
  }

  // Sends one tiny request so the model is loaded before the first real
  // report. Never throws; returns { ok, ms, message } and logs it.
  function warmUp(log = console) {
    if (!warming) warming = doWarmUp(log).finally(() => { warming = null; });
    return warming;
  }

  async function doWarmUp(log) {
    if (!baseUrl) {
      const message = 'AI not set up (OLLAMA_URL is not set), so keyword rules triage every report.';
      log.log(message);
      return { ok: false, ms: 0, message };
    }
    const started = now();
    try {
      await chat({
        system: 'Reply with JSON.',
        user: 'Say ok.',
        schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
        timeout: WARM_UP_TIMEOUT_MS,
      });
      const ms = now() - started;
      log.log(`AI ready: ${model} at ${baseUrl} (warm-up took ${(ms / 1000).toFixed(1)} s).`);
      return { ok: true, ms, message: 'ready' };
    } catch (error) {
      const ms = now() - started;
      log.log(`AI warm-up failed (${error.message}). Reports will use keyword rules until the AI answers.`);
      return { ok: false, ms, message: error.message };
    }
  }

  return {
    url: baseUrl, model, timeoutMs, configured: Boolean(baseUrl), checkHealth, chat, warmUp,
    // Resolves when no warm-up is running (reports wait for it instead of timing out).
    whenWarm: () => warming || Promise.resolve(),
  };
}

// Reads the settings from environment variables.
function ollamaClientFromEnv(env = process.env) {
  return createOllamaClient({
    url: env.OLLAMA_URL || '',
    model: env.OLLAMA_MODEL || 'gemma3:12b',
    timeoutMs: Number(env.AI_TIMEOUT_MS) || 20000,
  });
}

module.exports = { createOllamaClient, ollamaClientFromEnv, AiError };
