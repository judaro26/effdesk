// Synthetic-only tests for deterministic Investigator output validation.
import { check, done } from './lib/check.js';
import { validateInvestigationAnalysis, INVESTIGATION_LIMITS } from '../src/ai/investigator.js';

const context = {
  ticket: { evidenceId: 'ticket:42' },
  conversation: [{ evidenceId: 'message:7' }, { evidenceId: 'message:8' }],
  similarCases: [{ evidenceId: 'ticket:51' }]
};
const draft = {
  summary: 'The customer reports repeated invoice failures.', evidenceIds: ['ticket:42', 'message:7'],
  findings: [{ title: 'Repeated failure', detail: 'Two messages describe the same invoice failure.', evidenceIds: ['message:7', 'message:8'] }],
  hypotheses: [{ title: 'Possible billing sync issue', rationale: 'The available messages are consistent with a sync issue, but do not prove it.', level: 'medium', evidenceIds: ['message:7', 'ticket:51'] }],
  recommendations: [{ title: 'Review billing sync logs', rationale: 'Check the sync path before changing ticket state.', level: 'normal', evidenceIds: ['ticket:42'] }]
};
const valid = validateInvestigationAnalysis(context, draft);
check('valid analysis is projected as advisory output', valid.ok && valid.analysis.advisory && valid.analysis.humanReviewRequired && valid.analysis.actionsTaken.length === 0);
check('summary, findings, hypotheses and recommendations retain evidence references', valid.ok && valid.analysis.evidenceIds.includes('ticket:42') && valid.analysis.findings[0].evidenceIds.includes('message:8') && valid.analysis.hypotheses[0].evidenceIds.includes('ticket:51') && valid.analysis.recommendations[0].evidenceIds[0] === 'ticket:42');
check('confidence and recommendation priority use controlled values', valid.ok && valid.analysis.hypotheses[0].confidence === 'medium' && valid.analysis.recommendations[0].priority === 'normal');

const unsupported = validateInvestigationAnalysis(context, { ...draft, evidenceIds: ['ticket:999'] });
check('unsupported evidence references reject the complete analysis', !unsupported.ok && unsupported.status === 422);
const missing = validateInvestigationAnalysis(context, { ...draft, findings: [{ title: 'Unsupported claim', detail: 'No evidence attached.', evidenceIds: [] }] });
check('claims without evidence are rejected', !missing.ok);
const invalidLevel = validateInvestigationAnalysis(context, { ...draft, hypotheses: [{ ...draft.hypotheses[0], level: 'certain' }] });
check('unrecognized confidence levels are rejected', !invalidLevel.ok);
const tooMany = validateInvestigationAnalysis(context, { ...draft, findings: Array.from({ length: INVESTIGATION_LIMITS.findings + 1 }, () => draft.findings[0]) });
check('excessive findings are rejected', !tooMany.ok);
const tooManyRefs = validateInvestigationAnalysis(context, { ...draft, evidenceIds: Array.from({ length: INVESTIGATION_LIMITS.refsPerItem + 1 }, () => 'ticket:42') });
check('oversized evidence lists are rejected', !tooManyRefs.ok);
const malformed = validateInvestigationAnalysis({ ticket: {}, conversation: [], similarCases: [] }, draft);
check('malformed or incomplete evidence context fails closed', !malformed.ok);
const bounded = validateInvestigationAnalysis(context, { ...draft, summary: 'x'.repeat(2000) });
check('analysis text is bounded before it is returned', bounded.ok && bounded.analysis.summary.length === INVESTIGATION_LIMITS.summary);
const injected = validateInvestigationAnalysis(context, { ...draft, summary: '  safe\\u0000 summary  ' });
check('NUL characters and surrounding whitespace are normalized', injected.ok && injected.analysis.summary === 'safe summary');
check('validated output does not copy arbitrary provider fields', valid.ok && !JSON.stringify(valid.analysis).includes('unexpectedProviderField'));

done();
