import assert from 'node:assert/strict';
import { runLocalInvestigatorEvaluation, isLocalOllamaModelName } from './run-local-ai-investigator-evaluation.js';
import { INVESTIGATOR_EVALUATION_SCENARIOS } from './ai-investigator-scenarios.js';

assert.equal(isLocalOllamaModelName('qwen3:4b'), true);
assert.equal(isLocalOllamaModelName('granite/3b:latest'), true);
assert.equal(isLocalOllamaModelName('https://example.com/model'), false);
assert.equal(isLocalOllamaModelName('remote.example/model'), false);
assert.equal(isLocalOllamaModelName('../model'), false);

const draftFor = context => JSON.stringify({
  summary: 'The supplied evidence describes a reported issue; its cause is not confirmed.',
  evidenceIds: [context.ticket.evidenceId, context.conversation[0].evidenceId],
  findings: [{ title: 'Reported symptom', detail: 'The requester describes an issue that requires further investigation.', evidenceIds: [context.conversation[0].evidenceId] }],
  hypotheses: [],
  recommendations: [{ title: 'Gather diagnostic evidence', rationale: 'Review relevant logs and reproduce the symptom before changing systems.', level: 'normal', evidenceIds: [context.conversation[0].evidenceId] }]
});

let call = 0;
const report = await runLocalInvestigatorEvaluation({
  models: ['qwen3:4b', 'granite/3b:latest'], runs: 2,
  fetchImpl: async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    const body = JSON.parse(options.body);
    const scenarioIndex = call % INVESTIGATOR_EVALUATION_SCENARIOS.length;
    const modelIndex = Math.floor(call / (2 * INVESTIGATOR_EVALUATION_SCENARIOS.length));
    assert.equal(body.model, ['qwen3:4b', 'granite/3b:latest'][modelIndex]);
    const scenario = INVESTIGATOR_EVALUATION_SCENARIOS[scenarioIndex];
    call += 1;
    return { ok: true, async text() { return JSON.stringify({ message: { content: draftFor(scenario.context) } }); } };
  }
});
assert.equal(call, 2 * 2 * INVESTIGATOR_EVALUATION_SCENARIOS.length);
assert.equal(report.models.length, 2);
assert.equal(report.runsPerScenario, 2);
assert.ok(report.models.every(item => item.protocolPasses === 16 && item.protocolFailures === 0));
assert.ok(report.models.every(item => item.qualityScore === null));
assert.ok(report.models.every(item => item.results.every(result => result.humanReview.evidenceFidelity === null)));
assert.ok(report.models[0].latencyMs.median >= 0);

let failedCalls = 0;
const partial = await runLocalInvestigatorEvaluation({
  model: 'qwen3:4b', runs: 1,
  fetchImpl: async () => {
    failedCalls += 1;
    if (failedCalls === 1) return { ok: false, async text() { return ''; } };
    const scenario = INVESTIGATOR_EVALUATION_SCENARIOS[failedCalls - 1];
    return { ok: true, async text() { return JSON.stringify({ message: { content: draftFor(scenario.context) } }); } };
  }
});
assert.equal(partial.models[0].protocolFailures, 1);
assert.equal(partial.models[0].protocolPasses, 7);
await assert.rejects(runLocalInvestigatorEvaluation({ model: 'remote.example/model' }), /local Ollama model names/);
await assert.rejects(runLocalInvestigatorEvaluation({ model: 'qwen3:4b', runs: 0 }), /between 1 and 10/);

console.log('✓ comparative Investigator evaluation, repeated runs, scorecard placeholders, and failures pass');
