// Synthetic-only tests for mock Investigator orchestration. No database or inference.
import { readFile } from 'node:fs/promises';
import { check, done } from './lib/check.js';
import { runMockInvestigation } from '../src/ai/mock-investigation.js';

const contextResult = {
  ok: true,
  context: {
    ticket: { evidenceId: 'ticket:42' },
    conversation: [{ evidenceId: 'message:7' }, { evidenceId: 'message:8' }],
    similarCases: [{ evidenceId: 'ticket:51' }]
  }
};
const mockDraft = {
  summary: 'The customer reports repeated invoice failures.',
  evidenceIds: ['ticket:42', 'message:7'],
  findings: [{
    title: 'Repeated failure',
    detail: 'Two messages describe the same invoice failure.',
    evidenceIds: ['message:7', 'message:8']
  }],
  hypotheses: [{
    title: 'Possible billing sync issue',
    rationale: 'The available messages are consistent with a sync issue, but do not prove it.',
    level: 'medium',
    evidenceIds: ['message:7', 'ticket:51']
  }],
  recommendations: [{
    title: 'Review billing sync logs',
    rationale: 'Check the sync path before changing ticket state.',
    level: 'normal',
    evidenceIds: ['ticket:42']
  }]
};

const result = runMockInvestigation(contextResult, mockDraft);
check('pipeline accepts the context-loader result shape', result.ok && result.mode === 'mock');
check('pipeline returns evidence-validated Investigator output', result.ok && result.analysis.summary === mockDraft.summary && result.analysis.findings[0].evidenceIds.includes('message:8'));
check('pipeline preserves mandatory human review and performs no actions', result.ok && result.analysis.advisory && result.analysis.humanReviewRequired && result.analysis.actionsTaken.length === 0);

const unsupported = runMockInvestigation(contextResult, { ...mockDraft, evidenceIds: ['ticket:999'] });
check('pipeline rejects drafts that cite evidence outside the tenant context', !unsupported.ok && unsupported.status === 422);

const missingContext = runMockInvestigation({ ok: false, status: 404 }, mockDraft);
check('pipeline fails closed when context loading fails', !missingContext.ok && missingContext.status === 404);

const malformedContext = runMockInvestigation({ ok: true, context: {} }, mockDraft);
check('pipeline fails closed when context structure is malformed', !malformedContext.ok && malformedContext.status === 422);

const source = await readFile(new URL('../src/ai/mock-investigation.js', import.meta.url), 'utf8');
check('pipeline has no provider, network, database, persistence, or action dependency', !/from\s+['\"][^'\"]*provider|fetch\s*\(|withOrg|\bpool\b|insert\s+into|actionsTaken\s*=/.test(source));
check('pipeline is explicitly mock-labelled and delegates to deterministic validation', /mode:\s*'mock'/.test(source) && /validateInvestigationAnalysis/.test(source));

done();
