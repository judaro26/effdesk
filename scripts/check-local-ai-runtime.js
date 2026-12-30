// Read-only local Ollama preflight. No model execution or EffDesk connectivity.
import { pathToFileURL } from 'node:url';
import { isLocalOllamaModelName } from './run-local-ai-investigator-evaluation.js';

export const LOCAL_OLLAMA_BASE = 'http://127.0.0.1:11434';
const MAX_RESPONSE_BYTES = 65536;
const REQUEST_TIMEOUT_MS = 5000;

async function getJson(fetchImpl, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'error',
      headers: { accept: 'application/json' },
      signal: controller.signal
    });
    if (!response?.ok) throw new Error('Local Ollama endpoint returned an unsuccessful response.');
    const raw = await response.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('Local Ollama response exceeded the preflight size limit.');
    try { return JSON.parse(raw); } catch { throw new Error('Local Ollama returned invalid JSON.'); }
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Local Ollama preflight timed out.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Check only the fixed loopback Ollama API. This is read-only: it does not pull,
 * load, execute, or modify a model, and it never contacts EffDesk services.
 */
export async function checkLocalOllamaRuntime({ model, fetchImpl = globalThis.fetch, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) throw new Error('Preflight timeout must be between 100 and 30000 ms.');
  if (model !== undefined && !isLocalOllamaModelName(model)) throw new Error('Model must be a valid local Ollama model name.');

  const versionPayload = await getJson(fetchImpl, LOCAL_OLLAMA_BASE + '/api/version', timeoutMs);
  if (!versionPayload || typeof versionPayload.version !== 'string' || !versionPayload.version.trim() || versionPayload.version.length > 80) {
    throw new Error('Local Ollama version response is invalid.');
  }

  const tagsPayload = await getJson(fetchImpl, LOCAL_OLLAMA_BASE + '/api/tags', timeoutMs);
  if (!tagsPayload || !Array.isArray(tagsPayload.models) || tagsPayload.models.length > 500) {
    throw new Error('Local Ollama model-list response is invalid.');
  }
  const models = tagsPayload.models.map(item => {
    const name = item && (typeof item.name === 'string' ? item.name : item.model);
    if (typeof name !== 'string' || !name.trim() || name.length > 160) throw new Error('Local Ollama returned an invalid model entry.');
    return name;
  });

  const selectedModel = model || null;
  const modelAvailable = selectedModel === null || models.includes(selectedModel);
  return {
    ok: true,
    endpoint: LOCAL_OLLAMA_BASE,
    version: versionPayload.version,
    modelCount: models.length,
    models,
    selectedModel,
    selectedModelAvailable: modelAvailable,
    readyForSyntheticSmokeTest: selectedModel !== null && modelAvailable,
    inferenceEnabled: false,
    customerDataEnabled: false,
    note: 'Read-only loopback preflight only. No model was run, no model was downloaded, and no EffDesk service was contacted.'
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modelArg = process.argv.slice(2).find(arg => !arg.startsWith('--'));
  try {
    const result = await checkLocalOllamaRuntime({ model: modelArg });
    console.log(JSON.stringify(result, null, 2));
    if (modelArg && !result.selectedModelAvailable) process.exitCode = 2;
  } catch (error) {
    console.error('EffDesk local runtime preflight failed: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
