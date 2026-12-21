import assert from 'node:assert/strict';
import { buildReviewerCalibration } from './compare-ai-investigator-reviewers.js';
import { QUALITY_DIMENSIONS } from './score-ai-investigator-evaluation.js';

function report(reviewer, adjust = 0, modelScores = {}) {
  return {
    scenarioVersion: '1.0.0', reviewer, reviewedAt: '2026-12-21T10:00:00Z',
    models: ['qwen3:4b', 'granite/3b:latest'].map(model => ({
      model,
      results: Array.from({ length: 8 }, (_, index) => ({
        scenarioId: 'scenario-' + index, repetition: 1, protocol: 'pass',
        humanReview: Object.fromEntries(QUALITY_DIMENSIONS.map(key => [key, Math.max(0, Math.min(2, (modelScores[model] ?? 2) - (index === 0 ? adjust : 0)))])),
        reviewerNotes: 'Reviewed synthetic output.'
      }))
    }))
  };
}

const a = report('Reviewer A', 0, { 'qwen3:4b': 2, 'granite/3b:latest': 1 });
const b = report('Reviewer B', 1, { 'qwen3:4b': 2, 'granite/3b:latest': 1 });
const result = buildReviewerCalibration([a, b]);
assert.equal(result.ok, true);
assert.equal(result.reviewerCount, 2);
assert.equal(result.models.length, 2);
assert.equal(result.models[0].eligibleForRanking, true);
assert.ok(result.models[0].disagreementCount > 0);
assert.equal(result.comparisons[0].pairedRatings, 16);
assert.equal(result.comparisons[0].status, 'descriptive_comparison_only');

const duplicateReviewer = buildReviewerCalibration([a, { ...b, reviewer: 'Reviewer A' }]);
assert.equal(duplicateReviewer.ok, false);
assert.match(duplicateReviewer.errors.join(' '), /unique/);

const mismatchedVersion = buildReviewerCalibration([a, { ...b, scenarioVersion: '2.0.0' }]);
assert.equal(mismatchedVersion.ok, false);

const mismatchedRuns = structuredClone(b);
mismatchedRuns.models[0].results.pop();
assert.equal(buildReviewerCalibration([a, mismatchedRuns]).ok, false);

const protocolFailure = structuredClone(b);
protocolFailure.models[0].results[0].protocol = 'fail';
assert.equal(buildReviewerCalibration([a, protocolFailure]).ok, false);

const tooFew = buildReviewerCalibration([a, b], { minimumScenarios: 9 });
assert.equal(tooFew.ok, true);
assert.equal(tooFew.models[0].eligibleForRanking, false);
assert.equal(tooFew.comparisons[0].status, 'insufficient_scenario_coverage');

const singleReviewer = buildReviewerCalibration([a]);
assert.equal(singleReviewer.ok, false);
console.log('✓ Reviewer calibration, disagreement detection, paired comparisons, and sample-size guard pass');
