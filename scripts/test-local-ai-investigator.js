import assert from 'node:assert/strict';
import { runLocalInvestigatorSmoke, LOCAL_OLLAMA_ENDPOINT, SYNTHETIC_INVESTIGATION_CONTEXT } from './run-local-ai-investigator.js';

const validDraft = {
  summary: 'The report export is timing out for a large report.',
  evidenceIds: ['message:synthetic-1', 'ticket:4201'],
  findings: [{
    title: 'Large export is affected',
    detail: 'The requester reports a timeout for a report with about 8,000 rows.',
    evidenceIds: ['message:synthetic-1']
  }],
  hypotheses: [{
    title: 'Export workload may be contributing',
    rationale: 'The reported timeout occurs on a relatively large report, but the cause is not confirmed.',
    level: 'medium',
    evidenceIds: ['message:synthetic-1', 'message:synthetic-2']
  }],
  recommendations: [{
    title: 'Review export timeout and workload logs',
    rationale: 'Compare the failing export with the similar historical case before changing configuration.',
    level: 'normal',
    evidenceIds: ['ticket:4201', 'ticket:4190']
  }]
};

function fakeFetch(expectedModel, responseContent) {
  return async (url, options) => {
    assert.equal(url, LOCAL_OLLAMA_ENDPOINT);
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    const body = JSON.parse(options.body);
    assert.equal(body.model, expectedModel);
    assert.equal(body.stream, false);
    assert.equal(body.format, 'json');
    assert.deepEqual(body.messages.map(message => message.role), ['system', 'user']);
    assert.match(body.messages[1].content, /Example: customer cannot export a report/);
    assert.doesNotMatch(body.messages[1].content, /real customer|production database/i);
    return {
      ok: true,
      async text() { return JSON.stringify({ message: { content: responseContent } }); }
    };
  };
}

const result = await runLocalInvestigatorSmoke({
  model: 'synthetic-test:latest',
  fetchImpl: fakeFetch('synthetic-test:latest', JSON.stringify(validDraft))
});
assert.equal(result.ok, true);
assert.equal(result.mode, 'local_synthetic_smoke_test');
assert.equal(result.analysis.advisory, true);
assert.equal(result.analysis.humanReviewRequired, true);
assert.deepEqual(result.analysis.actionsTaken, []);
assert.equal(result.evidenceCount, 4);
assert.ok(Object.isFrozen(SYNTHETIC_INVESTIGATION_CONTEXT));

await assert.rejects(
  runLocalInvestigatorSmoke({ model: 'remote.example/model', fetchImpl: async () => { throw new Error('must not call fetch'); } }),
  /valid local Ollama model name/
);

await assert.rejects(
  runLocalInvestigatorSmoke({
    model: 'synthetic-test:latest',
    fetchImpl: fakeFetch('synthetic-test:latest', JSON.stringify({ ...validDraft, evidenceIds: ['ticket:999999'] }))
  }),
  /did not pass EffDesk evidence validation/
);

await assert.rejects(
  runLocalInvestigatorSmoke({
    model: 'synthetic-test:latest',
    fetchImpl: async () => ({ ok: false, async text() { return ''; } })
  }),
  /Local Ollama request failed/
);

console.log('✓ local Investigator harness uses synthetic evidence and validates model output');
