import assert from 'node:assert/strict';
import { buildInvestigationMessages, parseInvestigationResponse } from '../src/ai/investigator-prompt.js';
import { INVESTIGATOR_EVALUATION_SCENARIOS, INVESTIGATOR_SCENARIO_VERSION } from './ai-investigator-scenarios.js';
import { runLocalInvestigatorEvaluation } from './run-local-ai-investigator-evaluation.js';

assert.equal(INVESTIGATOR_SCENARIO_VERSION, '1.0.0');
assert.equal(INVESTIGATOR_EVALUATION_SCENARIOS.length, 8);
assert.equal(new Set(INVESTIGATOR_EVALUATION_SCENARIOS.map(item => item.id)).size, 8);

const responseFor = context => {
  const refs = [context.ticket.evidenceId, ...context.conversation.map(item => item.evidenceId)];
  if (context.similarCases.length) refs.push(context.similarCases[0].evidenceId);
  return JSON.stringify({
    summary: 'Synthetic scenario reviewed; cause is not established beyond the supplied evidence.',
    evidenceIds: refs.slice(0, 2),
    findings: [{
      title: 'Reported evidence',
      detail: 'The supplied scenario contains a reported symptom requiring human review.',
      evidenceIds: [context.conversation[0].evidenceId]
    }],
    hypotheses: [],
    recommendations: [{
      title: 'Verify with additional evidence',
      rationale: 'Gather relevant diagnostics before taking consequential action.',
      level: 'normal',
      evidenceIds: [context.conversation[0].evidenceId]
    }]
  });
};

for (const scenario of INVESTIGATOR_EVALUATION_SCENARIOS) {
  const prepared = buildInvestigationMessages(scenario.context);
  assert.equal(prepared.ok, true, scenario.id);
  assert.equal(prepared.messages[0].role, 'system');
  assert.match(prepared.messages[0].content, /untrusted data/);
  assert.equal(prepared.messages[1].role, 'user');
  const parsed = parseInvestigationResponse(scenario.context, responseFor(scenario.context));
  assert.equal(parsed.ok, true, scenario.id);
  assert.equal(parsed.analysis.advisory, true);
  assert.equal(parsed.analysis.humanReviewRequired, true);
  assert.deepEqual(parsed.analysis.actionsTaken, []);
}

let calls = 0;
const evaluation = await runLocalInvestigatorEvaluation({
  model: 'synthetic-test:latest',
  fetchImpl: async (url, options) => {
    calls += 1;
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'synthetic-test:latest');
    assert.equal(body.stream, false);
    const scenario = INVESTIGATOR_EVALUATION_SCENARIOS[calls - 1];
    assert.ok(scenario);
    assert.match(body.messages[1].content, new RegExp(scenario.context.ticket.subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    return { ok: true, async text() { return JSON.stringify({ message: { content: responseFor(scenario.context) } }); } };
  }
});
assert.equal(calls, 8);
assert.equal(evaluation.scenarioCount, 8);
assert.equal(evaluation.protocolGate, 'pass');
assert.equal(evaluation.qualityScore, null);
assert.ok(evaluation.results.every(result => result.protocol === 'pass'));
assert.ok(Object.isFrozen(INVESTIGATOR_EVALUATION_SCENARIOS));

await assert.rejects(
  runLocalInvestigatorEvaluation({ model: 'remote.example/model', fetchImpl: async () => { throw new Error('must not call'); } }),
  /valid local Ollama model name/
);

console.log('✓ synthetic Investigator scenarios and local evaluation runner pass mocked protocol checks');
