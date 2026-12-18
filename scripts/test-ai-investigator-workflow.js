// Synthetic-only integration tests for the mock Investigator workflow.
import { check, done } from './lib/check.js';
import { prepareMockInvestigation } from '../src/ai/investigator-workflow.js';

const contextResult = {
  ok: true,
  context: {
    ticket: { evidenceId: 'ticket:42', number: 42, subject: 'Invoice failures' },
    conversation: [{ evidenceId: 'message:7', text: 'The invoice failed twice.' }],
    similarCases: [{ evidenceId: 'ticket:51', subject: 'Prior invoice issue' }]
  }
};
const draft = {
  summary: 'The requester reports repeated invoice failures.',
  evidenceIds: ['ticket:42', 'message:7'],
  findings: [{ title: 'Repeated failure', detail: 'The conversation reports two failures.', evidenceIds: ['message:7'] }],
  hypotheses: [{ title: 'Possible billing sync issue', rationale: 'The evidence is consistent with this but does not prove it.', level: 'medium', evidenceIds: ['message:7', 'ticket:51'] }],
  recommendations: [{ title: 'Review billing sync logs', rationale: 'Check relevant logs before making changes.', level: 'normal', evidenceIds: ['ticket:42'] }]
};

const result = prepareMockInvestigation(contextResult, draft);
check('workflow prepares bounded prompt and returns validated mock analysis', result.ok && result.mode === 'mock' && result.promptPrepared && result.messageCount === 2 && result.analysis.summary === draft.summary);
check('workflow keeps result advisory and action-free', result.ok && result.analysis.advisory && result.analysis.humanReviewRequired && result.analysis.actionsTaken.length === 0);
check('workflow does not return raw prompt or customer context', result.ok && !Object.hasOwn(result, 'messages') && !Object.hasOwn(result, 'context') && !Object.hasOwn(result, 'prompt'));
check('workflow rejects unsupported evidence references', !prepareMockInvestigation(contextResult, { ...draft, evidenceIds: ['ticket:999'] }).ok);
check('workflow fails closed when tenant context loading failed', !prepareMockInvestigation({ ok: false, status: 404 }, draft).ok);
check('workflow rejects context exceeding prompt bound', !prepareMockInvestigation({ ok: true, context: { ...contextResult.context, ticket: { evidenceId: 'ticket:42', subject: 'x'.repeat(15000) } } }, draft).ok);

done();
