// Validates human Investigator scorecards and compares reviewed local reports.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const QUALITY_DIMENSIONS = Object.freeze([
  'evidenceFidelity', 'issueUnderstanding', 'factVsHypothesis',
  'similarCaseUse', 'recommendationQuality', 'concisionAndClarity'
]);
export const REGRESSION_THRESHOLDS = Object.freeze({
  overallPoints: 1,
  dimensionPoints: 0.5,
  protocolPassRate: 0
});

function isScore(value) {
  return Number.isInteger(value) && value >= 0 && value <= 2;
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function validateInvestigatorScorecard(report) {
  const errors = [];
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    return { ok: false, errors: ['Report must be a JSON object.'] };
  }
  if (!report.scenarioVersion || typeof report.scenarioVersion !== 'string') errors.push('scenarioVersion is required.');
  if (!report.reviewer || typeof report.reviewer !== 'string' || !report.reviewer.trim()) errors.push('A non-empty reviewer is required.');
  if (typeof report.reviewedAt !== 'string' || !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?Z$/.test(report.reviewedAt) || !Number.isFinite(Date.parse(report.reviewedAt))) {
    errors.push('reviewedAt must be a valid UTC ISO timestamp.');
  }
  if (!Array.isArray(report.models) || !report.models.length) errors.push('At least one model report is required.');
  const modelNames = new Set();
  for (const model of Array.isArray(report.models) ? report.models : []) {
    if (!model || typeof model.model !== 'string' || !model.model.trim()) {
      errors.push('Every model entry needs a model identifier.');
      continue;
    }
    if (modelNames.has(model.model)) errors.push('Duplicate model report: ' + model.model);
    modelNames.add(model.model);
    if (!Array.isArray(model.results) || !model.results.length) {
      errors.push(model.model + ': results are missing.');
      continue;
    }
    for (const result of model.results) {
      const label = model.model + '/' + (result?.scenarioId || 'unknown') + '/' + (result?.repetition ?? '?');
      if (!result || typeof result.scenarioId !== 'string' || !Number.isInteger(result.repetition)) {
        errors.push(label + ': scenarioId and integer repetition are required.');
        continue;
      }
      if (result.protocol !== 'pass' && result.protocol !== 'fail') errors.push(label + ': protocol must be pass or fail.');
      if (result.protocol === 'fail') continue;
      if (!result.humanReview || typeof result.humanReview !== 'object') {
        errors.push(label + ': humanReview scores are missing.');
        continue;
      }
      for (const dimension of QUALITY_DIMENSIONS) {
        if (!isScore(result.humanReview[dimension])) errors.push(label + ': ' + dimension + ' must be an integer from 0 to 2.');
      }
      if (typeof result.reviewerNotes !== 'string') errors.push(label + ': reviewerNotes must be a string.');
    }
  }
  return { ok: errors.length === 0, errors };
}

export function summarizeReviewedModel(modelReport) {
  const passed = modelReport.results.filter(result => result.protocol === 'pass');
  const failed = modelReport.results.length - passed.length;
  const scenarioScores = passed.map(result => QUALITY_DIMENSIONS.reduce((sum, dimension) => sum + result.humanReview[dimension], 0));
  const dimensionMeans = Object.fromEntries(QUALITY_DIMENSIONS.map(dimension => [
    dimension, mean(passed.map(result => result.humanReview[dimension]))
  ]));
  return {
    model: modelReport.model,
    totalRuns: modelReport.results.length,
    protocolPasses: passed.length,
    protocolFailures: failed,
    protocolPassRate: modelReport.results.length ? passed.length / modelReport.results.length : 0,
    reviewedRuns: passed.length,
    averageScore: mean(scenarioScores),
    averageScoreOutOf12: mean(scenarioScores) === null ? null : Number(mean(scenarioScores).toFixed(2)),
    dimensionMeans: Object.fromEntries(Object.entries(dimensionMeans).map(([key, value]) => [key, value === null ? null : Number(value.toFixed(2))])),
    eligibleForComparison: failed === 0 && passed.length === modelReport.results.length
  };
}

export function buildInvestigatorQualityReport(report, baseline = null) {
  const validation = validateInvestigatorScorecard(report);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  if (baseline) {
    const baselineValidation = validateInvestigatorScorecard(baseline);
    if (!baselineValidation.ok) return { ok: false, errors: baselineValidation.errors.map(error => 'Baseline: ' + error) };
    if (baseline.scenarioVersion !== report.scenarioVersion) return { ok: false, errors: ['Baseline and candidate scenario versions must match.'] };
  }

  const summaries = report.models.map(summarizeReviewedModel);
  const comparisons = [];
  if (baseline) {
    for (const candidate of summaries) {
      const previous = baseline.models.find(item => item.model === candidate.model);
      if (!previous) {
        comparisons.push({ model: candidate.model, status: 'no_baseline', regressions: [], note: 'No matching model identifier exists in the baseline.' });
        continue;
      }
      const prior = summarizeReviewedModel(previous);
      const regressions = [];
      if (candidate.protocolFailures > prior.protocolFailures) regressions.push({ metric: 'protocolFailures', previous: prior.protocolFailures, current: candidate.protocolFailures, severity: 'critical' });
      if (candidate.protocolPassRate < prior.protocolPassRate - REGRESSION_THRESHOLDS.protocolPassRate) regressions.push({ metric: 'protocolPassRate', previous: prior.protocolPassRate, current: candidate.protocolPassRate, severity: 'critical' });
      if (candidate.averageScoreOutOf12 !== null && prior.averageScoreOutOf12 !== null &&
          prior.averageScoreOutOf12 - candidate.averageScoreOutOf12 >= REGRESSION_THRESHOLDS.overallPoints) {
        regressions.push({ metric: 'averageScoreOutOf12', previous: prior.averageScoreOutOf12, current: candidate.averageScoreOutOf12, severity: 'quality' });
      }
      for (const dimension of QUALITY_DIMENSIONS) {
        const before = prior.dimensionMeans[dimension];
        const after = candidate.dimensionMeans[dimension];
        if (before !== null && after !== null && before - after >= REGRESSION_THRESHOLDS.dimensionPoints) {
          regressions.push({ metric: dimension, previous: before, current: after, severity: 'quality' });
        }
      }
      comparisons.push({
        model: candidate.model,
        status: regressions.some(item => item.severity === 'critical') ? 'protocol_regression' : regressions.length ? 'quality_regression' : 'no_regression_detected',
        regressions
      });
    }
  }
  return {
    ok: true,
    scenarioVersion: report.scenarioVersion,
    reviewer: report.reviewer,
    reviewedAt: report.reviewedAt,
    thresholds: REGRESSION_THRESHOLDS,
    models: summaries,
    comparisons,
    decision: summaries.every(item => item.eligibleForComparison) && comparisons.every(item => item.status === 'no_regression_detected' || item.status === 'no_baseline')
      ? 'eligible_for_human_deployment_review'
      : 'hold_for_review',
    decisionNote: 'This report is advisory. It does not approve model deployment, production inference, customer-data use, or autonomous actions.'
  };
}

async function readJson(path) {
  let raw;
  try { raw = await readFile(path, 'utf8'); } catch { throw new Error('Unable to read report file: ' + path); }
  try { return JSON.parse(raw); } catch { throw new Error('Report file is not valid JSON: ' + path); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [candidatePath, baselinePath] = process.argv.slice(2);
  if (!candidatePath) {
    console.error('Usage: node scripts/score-ai-investigator-evaluation.js <reviewed-report.json> [reviewed-baseline.json]');
    process.exitCode = 1;
  } else {
    try {
      const candidate = await readJson(candidatePath);
      const baseline = baselinePath ? await readJson(baselinePath) : null;
      const result = buildInvestigatorQualityReport(candidate, baseline);
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok || result.decision === 'hold_for_review') process.exitCode = 2;
    } catch (error) {
      console.error('EffDesk Investigator scorecard failed: ' + (error?.message || 'Unknown error'));
      process.exitCode = 1;
    }
  }
}
