import assert from 'node:assert/strict';
import { projectInvestigationPreparation } from '../src/ai/investigator-api.js';

const context = {
  ok: true,
  context: {
    ticket: { evidenceId: 'ticket:12', subject: 'Private subject must not be returned' },
    conversation: [{ evidenceId: 'message:1', text: 'Private message must not be returned' }],
    similarCases: [{ evidenceId: 'ticket:9', subject: 'Historical subject' }]
  }
};
const result = projectInvestigationPreparation(context);
assert.equal(result.ok, true);
assert.equal(result.mode, 'preparation_only');
assert.equal(result.promptPrepared, true);
assert.equal(result.messageCount, 2);
assert.deepEqual(result.evidenceCounts, { conversationMessages: 1, similarCases: 1 });
assert.equal(result.analysisAvailable, false);
assert.equal(result.advisory, true);
assert.equal(result.humanReviewRequired, true);
assert.deepEqual(result.actionsTaken, []);
assert.equal(JSON.stringify(result).includes('Private subject'), false);
assert.equal(JSON.stringify(result).includes('Private message'), false);
assert.equal(JSON.stringify(result).includes('Historical subject'), false);

const failed = projectInvestigationPreparation({ ok: false, status: 404, error: 'No such ticket.' });
assert.deepEqual(failed, { ok: false, status: 404, error: 'A successful tenant-scoped investigation context is required.' });
const malformed = projectInvestigationPreparation({ ok: true });
assert.equal(malformed.ok, false);
console.log('AI Investigator API preparation tests passed.');
