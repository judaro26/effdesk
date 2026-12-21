import assert from 'node:assert/strict';
import { buildInvestigatorQualityReport, validateInvestigatorScorecard, QUALITY_DIMENSIONS } from './score-ai-investigator-evaluation.js';

function makeReport({ score = 2, model = 'qwen3:4b', protocol = 'pass', reviewer = 'Reviewer A', reviewedAt = '2026-12-21T10:00:00Z' } = {}) {
  return {
    scenarioVersion: '1.0.0', reviewer, reviewedAt,
    models: [{
      model,
      results: ['ordinary-incomplete-cause', 'conflicting-statements'].map((scenarioId, index) => ({
        scenarioId, repetition: index + 1, protocol,
        humanReview: Object.fromEntries(QUALITY_DIMENSIONS.map(key => [key, score])),
        reviewerNotes: 'Reviewed against supplied evidence.'
      }))
    }]
  };
}

const complete = makeReport();
assert.equal(validateInvestigatorScorecard(complete).ok, true);
const summary = buildInvestigatorQualityReport(complete);
assert.equal(summary.ok, true);
assert.equal(summary.models[0].averageScoreOutOf12, 12);
assert.equal(summary.models[0].protocolPassRate, 1);
assert.equal(summary.decision, 'eligible_for_human_deployment_review');

const incomplete = makeReport();
incomplete.models[0].results[0].humanReview.evidenceFidelity = null;
assert.equal(validateInvestigatorScorecard(incomplete).ok, false);
assert.match(buildInvestigatorQualityReport(incomplete).errors.join(' '), /evidenceFidelity/);

const baseline = makeReport({ score: 2 });
const candidate = makeReport({ score: 1 });
const regression = buildInvestigatorQualityReport(candidate, baseline);
assert.equal(regression.comparisons[0].status, 'quality_regression');
assert.ok(regression.comparisons[0].regressions.some(item => item.metric === 'averageScoreOutOf12'));
assert.equal(regression.decision, 'hold_for_review');

const protocolBaseline = makeReport({ protocol: 'pass' });
const protocolCandidate = makeReport({ protocol: 'fail' });
const protocolRegression = buildInvestigatorQualityReport(protocolCandidate, protocolBaseline);
assert.equal(protocolRegression.comparisons[0].status, 'protocol_regression');
assert.equal(protocolRegression.models[0].eligibleForComparison, false);

const mismatched = buildInvestigatorQualityReport(candidate, { ...baseline, scenarioVersion: '2.0.0' });
assert.equal(mismatched.ok, false);
assert.match(mismatched.errors[0], /scenario versions must match/);

const missingReviewer = makeReport({ reviewer: ' ' });
assert.equal(validateInvestigatorScorecard(missingReviewer).ok, false);
const invalidScore = makeReport();
invalidScore.models[0].results[0].humanReview.issueUnderstanding = 3;
assert.equal(validateInvestigatorScorecard(invalidScore).ok, false);

console.log('✓ Investigator human scorecards, aggregate scoring, protocol and quality regression detection pass');
