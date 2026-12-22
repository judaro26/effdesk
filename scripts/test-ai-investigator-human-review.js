import assert from 'node:assert/strict';
import { buildInvestigatorEvaluationManifest } from './ai-investigator-evaluation-manifest.js';
import { createInvestigatorModelRegistry } from './ai-investigator-model-registry.js';
import { buildInvestigatorEvaluationArtifact } from './ai-investigator-evaluation-artifacts.js';
import { buildInvestigatorHumanReviewWorkspace, validateInvestigatorHumanReview } from './ai-investigator-human-review.js';

const dimensions = ['evidenceFidelity', 'issueUnderstanding', 'factVsHypothesis', 'similarCaseUse', 'recommendationQuality', 'concisionAndClarity'];
const scores = Object.fromEntries(dimensions.map(key => [key, 2]));
const report = {
  ok: true, mode: 'local_synthetic_comparative_evaluation', endpoint: 'http://127.0.0.1:11434/api/chat',
  scenarioVersion: '1.0.0', scenarioCount: 8, runsPerScenario: 1,
  models: [{ model: 'synthetic:4b', scenarioRuns: 8, protocolPasses: 8, protocolFailures: 0, protocolPassRate: 1,
    latencyMs: { median: 100, p95: 200, max: 250 },
    results: Array.from({ length: 8 }, (_, i) => ({
      scenarioId: 'scenario-' + (i + 1), repetition: 1, protocol: 'pass', latencyMs: 100,
      analysis: { summary: 'Synthetic grounded analysis ' + (i + 1), findings: [], rootCauseHypotheses: [], recommendations: [] },
      reviewFocus: ['Check evidence and uncertainty.'], humanReview: Object.fromEntries(dimensions.map(key => [key, null])), reviewerNotes: ''
    }))
  }]
};
const environment = { runtime: 'Ollama', runtimeVersion: 'synthetic-runtime', promptVersion: 'investigator-prompt-v1', hardware: 'synthetic host', quantization: 'Q4_K_M', models: { 'synthetic:4b': { revision: 'sha256:revision-a', license: 'Synthetic test license' } } };
const manifest = buildInvestigatorEvaluationManifest(report, environment).manifest;
const candidate = { modelId: 'synthetic:4b', source: 'synthetic fixture', revision: 'sha256:revision-a',
  license: { status: 'unreviewed', identifier: null, reviewedBy: null, reviewedAt: null },
  evaluation: { evaluationId: null, protocol: 'pending', humanReview: 'pending', deploymentReview: 'pending' }, status: 'untested' };
const registry = createInvestigatorModelRegistry([candidate]).registry;
const artifact = buildInvestigatorEvaluationArtifact(report, manifest, registry).artifact;
const built = buildInvestigatorHumanReviewWorkspace(report, artifact, registry);
assert.equal(built.ok, true);
assert.equal(built.workspace.models[0].results.length, 8);
assert.equal(built.workspace.scorecardTemplate.models[0].results[0].humanReview.evidenceFidelity, null);
assert.equal(buildInvestigatorHumanReviewWorkspace({ ...report, endpoint: 'https://remote.example' }, artifact, registry).ok, false);
assert.equal(buildInvestigatorHumanReviewWorkspace({ ...report, scenarioVersion: '2.0.0' }, artifact, registry).ok, false);
assert.equal(buildInvestigatorHumanReviewWorkspace(report, { ...artifact, reportDigest: '0'.repeat(64) }, registry).ok, false);

const scorecard = {
  reviewer: 'Synthetic reviewer A', reviewedAt: '2026-12-21T20:00:00Z', scenarioVersion: '1.0.0',
  models: built.workspace.models.map(model => ({
    model: model.model,
    results: model.results.map(result => ({ ...result, humanReview: { ...scores }, reviewerNotes: 'Grounded and appropriately cautious.' }))
  }))
};
const accepted = validateInvestigatorHumanReview(built.workspace, scorecard, { 'synthetic:4b': 'pass' }, registry);
assert.equal(accepted.ok, true);
assert.equal(accepted.reviewRecord.deploymentApproved, false);
assert.equal(accepted.reviewRecord.inferenceEnabled, false);
assert.equal(accepted.proposedRegistryUpdates[0].patch.status, 'evaluated');
assert.equal(registry.entries[0].status, 'untested', 'review validation must not mutate registry');
assert.equal(validateInvestigatorHumanReview(built.workspace, scorecard, {}, registry).ok, false, 'explicit human decision required');
assert.equal(validateInvestigatorHumanReview(built.workspace, scorecard, { 'synthetic:4b': 'pass' }, createInvestigatorModelRegistry([{ ...candidate, revision: 'sha256:other' }]).registry).ok, false);

const failedReport = { ...report, models: [{ ...report.models[0], protocolPasses: 7, protocolFailures: 1, protocolPassRate: 0.875,
  results: report.models[0].results.map((result, index) => index === 0 ? { ...result, protocol: 'fail', analysis: null, error: 'synthetic protocol failure' } : result) }] };
const failedManifest = buildInvestigatorEvaluationManifest(failedReport, environment).manifest;
const failedArtifact = buildInvestigatorEvaluationArtifact(failedReport, failedManifest, registry).artifact;
const failedWorkspace = buildInvestigatorHumanReviewWorkspace(failedReport, failedArtifact, registry);
const failedScorecard = { ...scorecard, models: [{ model: 'synthetic:4b', results: failedWorkspace.workspace.models[0].results.map(result => ({ ...result, humanReview: result.protocol === 'pass' ? { ...scores } : Object.fromEntries(dimensions.map(key => [key, null])), reviewerNotes: '' })) }] };
assert.equal(validateInvestigatorHumanReview(failedWorkspace.workspace, failedScorecard, { 'synthetic:4b': 'pass' }, registry).ok, false, 'protocol failure cannot pass human review');
assert.equal(validateInvestigatorHumanReview(failedWorkspace.workspace, failedScorecard, { 'synthetic:4b': 'fail' }, registry).ok, true);
console.log('Investigator human-review workspace tests passed.');
