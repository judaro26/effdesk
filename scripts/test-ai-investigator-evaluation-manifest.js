import assert from 'node:assert/strict';
import { buildInvestigatorEvaluationManifest, compareInvestigatorEvaluationManifests } from './ai-investigator-evaluation-manifest.js';

const report = {
  scenarioVersion: '1.0.0',
  runsPerScenario: 3,
  models: [{ model: 'example:4b', scenarioRuns: 24, protocolPasses: 24, protocolFailures: 0, protocolPassRate: 1, latencyMs: { median: 120, p95: 250, max: 300 } }]
};
const environment = {
  runtime: 'Ollama',
  runtimeVersion: '0.13.0',
  promptVersion: 'investigator-prompt-v1',
  hardware: 'Synthetic test host',
  quantization: 'Q4_K_M',
  sampling: { temperature: 0.2, maxTokens: 900 },
  models: { 'example:4b': { revision: 'sha256:synthetic-revision-1', license: 'Apache-2.0' } }
};

const first = buildInvestigatorEvaluationManifest(report, environment);
assert.equal(first.ok, true);
assert.equal(first.manifest.evaluationId.length, 64);
const repeated = buildInvestigatorEvaluationManifest(report, environment);
assert.equal(repeated.manifest.evaluationId, first.manifest.evaluationId, 'identical inputs must produce stable IDs');
assert.equal(compareInvestigatorEvaluationManifests(first.manifest, repeated.manifest).compatible, true);

const changed = buildInvestigatorEvaluationManifest(report, {
  ...environment, runtimeVersion: '0.14.0'
});
const comparison = compareInvestigatorEvaluationManifests(first.manifest, changed.manifest);
assert.equal(comparison.compatible, false);
assert.ok(comparison.differences.includes('runtimeVersion'));

assert.equal(buildInvestigatorEvaluationManifest(report, { ...environment, models: {} }).ok, false);
assert.equal(buildInvestigatorEvaluationManifest(report, { ...environment, promptVersion: '' }).ok, false);
assert.equal(buildInvestigatorEvaluationManifest({ ...report, runsPerScenario: 0 }, environment).ok, false);
console.log('Investigator reproducibility manifest tests passed.');
