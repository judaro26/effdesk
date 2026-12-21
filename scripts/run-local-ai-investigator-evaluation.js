// Runs the versioned synthetic Investigator suite against local Ollama only.
// No EffDesk API, database, hosted inference, or customer data is accessed.
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildInvestigationMessages, parseInvestigationResponse } from '../src/ai/investigator-prompt.js';
import { INVESTIGATOR_EVALUATION_SCENARIOS, INVESTIGATOR_SCENARIO_VERSION } from './ai-investigator-scenarios.js';

const ENDPOINT = 'http://127.0.0.1:11434/api/chat';
const MAX_RESPONSE_BYTES = 32768;
const DEFAULT_TIMEOUT_MS = 120000;

function validModelName(model) {
  return typeof model === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/.test(model);
}

export async function runLocalInvestigatorEvaluation({ model, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (!validModelName(model)) throw new Error('Provide a valid local Ollama model name as the first argument.');
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) throw new Error('Timeout must be between 1000 and 300000 ms.');

  const results = [];
  for (const scenario of INVESTIGATOR_EVALUATION_SCENARIOS) {
    const prepared = buildInvestigationMessages(scenario.context);
    if (!prepared.ok) throw new Error('Prompt preparation failed for scenario: ' + scenario.id);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const started = performance.now();
    try {
      const response = await fetchImpl(ENDPOINT, {
        method: 'POST',
        redirect: 'error',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ model, messages: prepared.messages, stream: false, format: 'json', options: { temperature: 0.2, num_predict: 900 } }),
        signal: controller.signal
      });
      if (!response?.ok) throw new Error('Local Ollama request failed for ' + scenario.id + '.');
      const raw = await response.text();
      if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('Response exceeded size limit for ' + scenario.id + '.');
      let envelope;
      try { envelope = JSON.parse(raw); } catch { throw new Error('Invalid Ollama response envelope for ' + scenario.id + '.'); }
      const content = envelope?.message?.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('No model content returned for ' + scenario.id + '.');
      const parsed = parseInvestigationResponse(scenario.context, content);
      if (!parsed.ok) throw new Error('Evidence validation failed for ' + scenario.id + ': ' + parsed.error);
      results.push({
        scenarioId: scenario.id,
        focus: scenario.focus,
        protocol: 'pass',
        latencyMs: Math.round(performance.now() - started),
        analysis: parsed.analysis,
        reviewFocus: scenario.reviewFocus
      });
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Local Ollama request timed out for ' + scenario.id + '.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    ok: true,
    mode: 'local_synthetic_evaluation',
    scenarioVersion: INVESTIGATOR_SCENARIO_VERSION,
    model,
    scenarioCount: results.length,
    protocolGate: 'pass',
    qualityScore: null,
    qualityScoreNote: 'Human scoring is required; protocol validity is not a quality score.',
    results
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runLocalInvestigatorEvaluation({ model: process.argv[2] });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('EffDesk local Investigator evaluation failed: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
