// Compares local Ollama models using versioned synthetic cases only.
// No EffDesk API, database, hosted inference, or customer data is accessed.
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildInvestigationMessages, parseInvestigationResponse } from '../src/ai/investigator-prompt.js';
import { INVESTIGATOR_EVALUATION_SCENARIOS, INVESTIGATOR_SCENARIO_VERSION } from './ai-investigator-scenarios.js';

const ENDPOINT = 'http://127.0.0.1:11434/api/chat';
const MAX_RESPONSE_BYTES = 32768;
const DEFAULT_TIMEOUT_MS = 120000;
const SCORE_DIMENSIONS = Object.freeze(['evidenceFidelity', 'issueUnderstanding', 'factVsHypothesis', 'similarCaseUse', 'recommendationQuality', 'concisionAndClarity']);

export function isLocalOllamaModelName(model) {
  return typeof model === 'string' &&
    /^(?:[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\/)?[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}(?::[a-zA-Z0-9][a-zA-Z0-9._-]{0,63})?$/.test(model);
}

function percentile(values, fraction) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
}

function summarizeModel(model, results) {
  const passed = results.filter(result => result.protocol === 'pass');
  const latencies = passed.map(result => result.latencyMs);
  return {
    model, scenarioRuns: results.length, protocolPasses: passed.length,
    protocolFailures: results.length - passed.length,
    protocolPassRate: results.length ? Number((passed.length / results.length).toFixed(4)) : 0,
    latencyMs: { median: percentile(latencies, 0.5), p95: percentile(latencies, 0.95), max: latencies.length ? Math.max(...latencies) : null },
    qualityScore: null,
    qualityScoreNote: 'Human review required; no quality score is inferred from protocol validity.',
    results
  };
}

export async function runLocalInvestigatorEvaluation({ models, model, runs = 3, fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const candidates = Array.isArray(models) ? models : [model];
  if (!candidates.length || candidates.some(candidate => !isLocalOllamaModelName(candidate))) throw new Error('Provide one or more valid local Ollama model names; URLs and hostnames are not accepted.');
  if (new Set(candidates).size !== candidates.length) throw new Error('Model names must be unique.');
  if (!Number.isInteger(runs) || runs < 1 || runs > 10) throw new Error('Runs per scenario must be between 1 and 10.');
  if (typeof fetchImpl !== 'function') throw new Error('A fetch implementation is required.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) throw new Error('Timeout must be between 1000 and 300000 ms.');

  const modelReports = [];
  for (const candidate of candidates) {
    const results = [];
    for (let repetition = 1; repetition <= runs; repetition++) {
      for (const scenario of INVESTIGATOR_EVALUATION_SCENARIOS) {
        const prepared = buildInvestigationMessages(scenario.context);
        if (!prepared.ok) throw new Error('Prompt preparation failed for scenario: ' + scenario.id);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const started = performance.now();
        try {
          const response = await fetchImpl(ENDPOINT, {
            method: 'POST', redirect: 'error',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ model: candidate, messages: prepared.messages, stream: false, format: 'json', options: { temperature: 0.2, num_predict: 900 } }),
            signal: controller.signal
          });
          if (!response?.ok) throw new Error('Local Ollama request failed.');
          const raw = await response.text();
          if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) throw new Error('Response exceeded size limit.');
          let envelope;
          try { envelope = JSON.parse(raw); } catch { throw new Error('Invalid Ollama response envelope.'); }
          const content = envelope?.message?.content;
          if (typeof content !== 'string' || !content.trim()) throw new Error('No model content returned.');
          const parsed = parseInvestigationResponse(scenario.context, content);
          if (!parsed.ok) throw new Error('Evidence validation failed: ' + parsed.error);
          results.push({ scenarioId: scenario.id, repetition, protocol: 'pass', latencyMs: Math.round(performance.now() - started), analysis: parsed.analysis, reviewFocus: scenario.reviewFocus, humanReview: Object.fromEntries(SCORE_DIMENSIONS.map(key => [key, null])), reviewerNotes: '' });
        } catch (error) {
          results.push({ scenarioId: scenario.id, repetition, protocol: 'fail', latencyMs: Math.round(performance.now() - started), error: controller.signal.aborted ? 'Local Ollama request timed out.' : (error?.message || 'Local evaluation failed.'), humanReview: Object.fromEntries(SCORE_DIMENSIONS.map(key => [key, null])), reviewerNotes: '' });
        } finally {
          clearTimeout(timer);
        }
      }
    }
    modelReports.push(summarizeModel(candidate, results));
  }
  return {
    ok: true, mode: 'local_synthetic_comparative_evaluation',
    scenarioVersion: INVESTIGATOR_SCENARIO_VERSION, scenarioCount: INVESTIGATOR_EVALUATION_SCENARIOS.length,
    runsPerScenario: runs, endpoint: ENDPOINT, qualityDimensions: SCORE_DIMENSIONS,
    models: modelReports,
    decisionNote: 'Any protocol failure rejects that candidate pending investigation. Human quality scores and deployment review are separate mandatory gates.'
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const runArg = args.find(arg => /^--runs=/.test(arg));
  const runs = runArg ? Number(runArg.slice('--runs='.length)) : 3;
  const models = args.filter(arg => !arg.startsWith('--'));
  try {
    const report = await runLocalInvestigatorEvaluation({ models, runs });
    console.log(JSON.stringify(report, null, 2));
    if (report.models.some(item => item.protocolFailures > 0)) process.exitCode = 2;
  } catch (error) {
    console.error('EffDesk local Investigator evaluation failed: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
