import assert from 'node:assert/strict';
import { checkLocalOllamaRuntime, LOCAL_OLLAMA_BASE } from './check-local-ai-runtime.js';

function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    const payload = routes[url];
    if (payload instanceof Error) throw payload;
    if (payload === undefined) return { ok: false, async text() { return ''; } };
    return { ok: true, async text() { return JSON.stringify(payload); } };
  };
  return { fetchImpl, calls };
}

const routes = {
  [LOCAL_OLLAMA_BASE + '/api/version']: { version: '0.6.2' },
  [LOCAL_OLLAMA_BASE + '/api/tags']: { models: [{ name: 'qwen-test:latest' }, { model: 'granite-test:3b' }] }
};
const mocked = fakeFetch(routes);
const result = await checkLocalOllamaRuntime({ model: 'qwen-test:latest', fetchImpl: mocked.fetchImpl });
assert.equal(result.ok, true);
assert.equal(result.readyForSyntheticSmokeTest, true);
assert.equal(result.selectedModelAvailable, true);
assert.equal(result.inferenceEnabled, false);
assert.equal(result.customerDataEnabled, false);
assert.equal(mocked.calls.length, 2);
assert.deepEqual(mocked.calls.map(call => call.url), [LOCAL_OLLAMA_BASE + '/api/version', LOCAL_OLLAMA_BASE + '/api/tags']);

const missing = await checkLocalOllamaRuntime({ model: 'missing:latest', fetchImpl: fakeFetch(routes).fetchImpl });
assert.equal(missing.selectedModelAvailable, false);
assert.equal(missing.readyForSyntheticSmokeTest, false);

const listingOnly = await checkLocalOllamaRuntime({ fetchImpl: fakeFetch(routes).fetchImpl });
assert.equal(listingOnly.readyForSyntheticSmokeTest, false);
assert.equal(listingOnly.modelCount, 2);

await assert.rejects(
  checkLocalOllamaRuntime({ model: 'https://remote.example/model', fetchImpl: async () => { throw new Error('must not call'); } }),
  /valid local Ollama model name/
);
await assert.rejects(
  checkLocalOllamaRuntime({ fetchImpl: fakeFetch({}).fetchImpl }),
  /unsuccessful response/
);
await assert.rejects(
  checkLocalOllamaRuntime({ fetchImpl: fakeFetch({ ...routes, [LOCAL_OLLAMA_BASE + '/api/tags']: { models: 'not-an-array' } }).fetchImpl }),
  /model-list response is invalid/
);
await assert.rejects(
  checkLocalOllamaRuntime({ timeoutMs: 50, fetchImpl: fakeFetch(routes).fetchImpl }),
  /timeout must be between/
);

console.log('✓ local runtime preflight is read-only, loopback-only, and checks installed models');
