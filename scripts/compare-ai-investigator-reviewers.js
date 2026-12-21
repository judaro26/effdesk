// Multi-reviewer calibration and paired model comparison for synthetic Investigator reports.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { QUALITY_DIMENSIONS, validateInvestigatorScorecard } from './score-ai-investigator-evaluation.js';

const MIN_SCENARIOS = 8;
const DISAGREEMENT_THRESHOLD = 1;

function runKey(result) {
  return result.scenarioId + '#' + result.repetition;
}
function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}
function total(result) {
  return QUALITY_DIMENSIONS.reduce((sum, key) => sum + result.humanReview[key], 0);
}
function sortedKeys(model) {
  return model.results.map(runKey).sort();
}

export function buildReviewerCalibration(reports, { minimumScenarios = MIN_SCENARIOS } = {}) {
  const errors = [];
  if (!Array.isArray(reports) || reports.length < 2) return { ok: false, errors: ['Provide at least two independently reviewed scorecard reports.'] };
  if (!Number.isInteger(minimumScenarios) || minimumScenarios < 1 || minimumScenarios > 100) return { ok: false, errors: ['minimumScenarios must be between 1 and 100.'] };

  const reviewers = new Set();
  const first = reports[0];
  const modelNames = Array.isArray(first?.models) ? first.models.map(item => item.model).sort() : [];
  for (const report of reports) {
    const validation = validateInvestigatorScorecard(report);
    if (!validation.ok) errors.push(...validation.errors.map(error => (report?.reviewer || 'Unknown reviewer') + ': ' + error));
    if (report?.scenarioVersion !== first?.scenarioVersion) errors.push('All reviewers must use the same scenario version.');
    if (reviewers.has(report?.reviewer)) errors.push('Reviewer names must be unique; duplicate: ' + report?.reviewer);
    reviewers.add(report?.reviewer);
    const names = Array.isArray(report?.models) ? report.models.map(item => item.model).sort() : [];
    if (JSON.stringify(names) !== JSON.stringify(modelNames)) errors.push('Every reviewer must score the same model set.');
    for (const model of report?.models || []) {
      if (model.results.some(result => result.protocol !== 'pass')) errors.push(model.model + ': protocol failures prevent reviewer comparison.');
      const keys = sortedKeys(model);
      if (new Set(keys).size !== keys.length) errors.push(model.model + ': duplicate scenario/repetition result.');
      if (modelNames.includes(model.model) && first.models?.some(item => item.model === model.model) &&
          JSON.stringify(keys) !== JSON.stringify(sortedKeys(first.models.find(item => item.model === model.model)))) {
        errors.push(model.model + ': reviewers must score identical scenario/repetition runs.');
      }
    }
  }
  if (errors.length) return { ok: false, errors };

  const modelDetails = modelNames.map(modelName => {
    const entries = reports.map(report => ({
      reviewer: report.reviewer,
      results: new Map(report.models.find(item => item.model === modelName).results.map(result => [runKey(result), result]))
    }));
    const keys = [...entries[0].results.keys()].sort();
    const scenarioCount = new Set(keys.map(key => key.split('#')[0])).size;
    const perRun = keys.map(key => {
      const scores = entries.map(entry => ({ reviewer: entry.reviewer, dimensions: entry.results.get(key).humanReview }));
      const totals = scores.map(item => total({ humanReview: item.dimensions }));
      const dimensionDisagreements = QUALITY_DIMENSIONS.map(dimension => {
        const values = scores.map(item => item.dimensions[dimension]);
        return { dimension, min: Math.min(...values), max: Math.max(...values), spread: Math.max(...values) - Math.min(...values) };
      }).filter(item => item.spread >= DISAGREEMENT_THRESHOLD);
      return { key, scenarioId: key.split('#')[0], repetition: Number(key.split('#')[1]), consensusScore: Number(average(totals).toFixed(2)), totalScoreSpread: Math.max(...totals) - Math.min(...totals), dimensionDisagreements };
    });
    const dimensionConsensus = Object.fromEntries(QUALITY_DIMENSIONS.map(dimension => [
      dimension, Number(average(entries.flatMap(entry => [...entry.results.values()].map(result => result.humanReview[dimension]))).toFixed(3))
    ]));
    const disagreementCount = perRun.reduce((sum, item) => sum + item.dimensionDisagreements.length, 0);
    return {
      model: modelName,
      reviewers: reports.length,
      scenarioCount,
      repeatedRuns: keys.length,
      meanConsensusScoreOutOf12: Number(average(perRun.map(item => item.consensusScore)).toFixed(3)),
      dimensionConsensus,
      disagreementCount,
      flaggedDisagreements: perRun.flatMap(item => item.dimensionDisagreements.map(disagreement => ({ scenarioId: item.scenarioId, repetition: item.repetition, ...disagreement }))),
      eligibleForRanking: scenarioCount >= minimumScenarios
    };
  });

  const comparisons = [];
  for (let left = 0; left < modelNames.length; left++) {
    for (let right = left + 1; right < modelNames.length; right++) {
      const a = modelNames[left], b = modelNames[right];
      const scoresA = new Map();
      const scoresB = new Map();
      for (const report of reports) {
        for (const [name, map] of [[a, scoresA], [b, scoresB]]) {
          for (const result of report.models.find(item => item.model === name).results) {
            const key = report.reviewer + '|' + runKey(result);
            map.set(key, total(result));
          }
        }
      }
      const differences = [...scoresA.keys()].map(key => scoresA.get(key) - scoresB.get(key));
      const wins = differences.filter(value => value > 0).length;
      const losses = differences.filter(value => value < 0).length;
      const ties = differences.length - wins - losses;
      const enough = modelDetails.find(item => item.model === a).eligibleForRanking &&
        modelDetails.find(item => item.model === b).eligibleForRanking;
      comparisons.push({
        modelA: a, modelB: b, pairedRatings: differences.length,
        meanPairedDifferenceAminusB: Number(average(differences).toFixed(3)),
        winsForA: wins, ties, winsForB: losses,
        status: enough ? 'descriptive_comparison_only' : 'insufficient_scenario_coverage'
      });
    }
  }

  const rankable = modelDetails.filter(item => item.eligibleForRanking).sort((a, b) => b.meanConsensusScoreOutOf12 - a.meanConsensusScoreOutOf12);
  return {
    ok: true,
    scenarioVersion: first.scenarioVersion,
    reviewerCount: reports.length,
    reviewers: [...reviewers],
    minimumScenariosForRanking: minimumScenarios,
    models: modelDetails,
    descriptiveOrder: rankable.map(item => ({ model: item.model, meanConsensusScoreOutOf12: item.meanConsensusScoreOutOf12 })),
    comparisons,
    calibrationNote: 'Disagreement flags identify score spreads of at least one point on a 0–2 dimension. They are prompts for reviewer discussion, not proof that a reviewer is wrong.',
    decisionNote: 'Scores and pairwise differences are descriptive only. Small synthetic samples do not establish statistical significance or deployment fitness. Human security and deployment approval remain separate.'
  };
}

async function load(path) {
  let raw;
  try { raw = await readFile(path, 'utf8'); } catch { throw new Error('Unable to read reviewer report: ' + path); }
  try { return JSON.parse(raw); } catch { throw new Error('Reviewer report is not valid JSON: ' + path); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const paths = process.argv.slice(2);
  if (paths.length < 2) {
    console.error('Usage: node scripts/compare-ai-investigator-reviewers.js <reviewer-a.json> <reviewer-b.json> [reviewer-c.json ...]');
    process.exitCode = 1;
  } else {
    try {
      const reports = await Promise.all(paths.map(load));
      const result = buildReviewerCalibration(reports);
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 2;
    } catch (error) {
      console.error('EffDesk reviewer calibration failed: ' + (error?.message || 'Unknown error'));
      process.exitCode = 1;
    }
  }
}
