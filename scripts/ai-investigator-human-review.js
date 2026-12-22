// Local-only Investigator human-review workspace and decision validation.
// Accepts synthetic loopback evaluation artifacts only. No inference, network, DB, or API access.
import { createHash } from 'node:crypto';
import { QUALITY_DIMENSIONS, validateInvestigatorScorecard, buildInvestigatorQualityReport } from './score-ai-investigator-evaluation.js';
import { createInvestigatorModelRegistry } from './ai-investigator-model-registry.js';

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
  return value;
}
function digest(value) { return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex'); }
function fail(error) { return { ok: false, error }; }
function runKey(result) { return result.scenarioId + '#' + result.repetition; }

export function buildInvestigatorHumanReviewWorkspace(report, artifact, registry) {
  if (!report || typeof report !== 'object' || Array.isArray(report) ||
      report.mode !== 'local_synthetic_comparative_evaluation' ||
      report.endpoint !== 'http://127.0.0.1:11434/api/chat') {
    return fail('Only reports from the local synthetic Investigator evaluation runner are accepted.');
  }
  if (!artifact || artifact.schemaVersion !== '1.0.0' || artifact.immutableRecord !== true ||
      typeof artifact.evaluationId !== 'string' || typeof artifact.reportDigest !== 'string') {
    return fail('A valid immutable evaluation artifact is required.');
  }
  if (digest(report) !== artifact.reportDigest) return fail('Evaluation report digest does not match the artifact.');
  if (!artifact.reproducibility || digest({ reproducibility: canonicalize(artifact.reproducibility), reportDigest: artifact.reportDigest }) !== artifact.evaluationId) return fail('Artifact evaluation identity is invalid.');
  if (report.scenarioVersion !== artifact.scenarioVersion || report.runsPerScenario !== artifact.runsPerScenario) {
    return fail('Report scenario version or repetition count does not match the artifact.');
  }
  const checked = createInvestigatorModelRegistry(registry?.entries);
  if (!checked.ok || registry?.schemaVersion !== '1.0.0') return fail(checked.error || 'Unsupported model registry.');
  if (!Array.isArray(report.models) || !Array.isArray(artifact.models) ||
      report.models.length !== artifact.models.length) return fail('Report and artifact model sets do not match.');
  const artifactModelIds = artifact.models.map(item => item?.modelId);
  if (artifactModelIds.some(id => typeof id !== 'string') || new Set(artifactModelIds).size !== artifactModelIds.length) return fail('Artifact model identifiers must be present and unique.');
  const models = [];
  for (const modelReport of report.models) {
    const modelArtifact = artifact.models.find(item => item.modelId === modelReport.model);
    if (!modelArtifact || modelArtifact.revision !== artifact.reproducibility.models?.[modelReport.model]?.revision || !Array.isArray(modelReport.results) ||
        modelArtifact.scenarioRuns !== modelReport.scenarioRuns ||
        modelArtifact.protocolPasses !== modelReport.protocolPasses ||
        modelArtifact.protocolFailures !== modelReport.protocolFailures) {
      return fail('Artifact summary does not match report model: ' + modelReport.model);
    }
    const candidate = checked.registry.entries.find(item =>
      item.modelId === modelReport.model && item.revision === modelArtifact.revision);
    if (!candidate) return fail('Exact registry model revision is missing: ' + modelReport.model);
    const results = modelReport.results.map(result => ({
      scenarioId: result.scenarioId,
      repetition: result.repetition,
      protocol: result.protocol,
      latencyMs: result.latencyMs,
      analysis: result.protocol === 'pass' ? result.analysis : null,
      error: result.protocol === 'fail' ? result.error : null,
      reviewFocus: result.reviewFocus ?? [],
      humanReview: Object.fromEntries(QUALITY_DIMENSIONS.map(dimension => [dimension, null])),
      reviewerNotes: ''
    }));
    models.push({
      model: modelReport.model,
      revision: modelArtifact.revision,
      protocolPasses: modelArtifact.protocolPasses,
      protocolFailures: modelArtifact.protocolFailures,
      protocolPassRate: modelArtifact.protocolPassRate,
      latencyMs: modelArtifact.latencyMs,
      registryStatus: candidate.status,
      licenseStatus: candidate.license.status,
      results
    });
  }
  return {
    ok: true,
    workspace: {
      schemaVersion: '1.0.0',
      evaluationId: artifact.evaluationId,
      reportDigest: artifact.reportDigest,
      scenarioVersion: artifact.scenarioVersion,
      runsPerScenario: artifact.runsPerScenario,
      createdForReview: true,
      models,
      scorecardTemplate: {
        reviewer: '',
        reviewedAt: '',
        scenarioVersion: artifact.scenarioVersion,
        models: models.map(model => ({ model: model.model, results: model.results }))
      },
      instructions: 'Review each protocol-passing analysis against its reviewFocus and the six scoring dimensions. Record an explicit pass/fail decision for every exact model revision. Protocol failures must be rejected. This workspace is advisory and cannot approve deployment or enable inference.'
    }
  };
}

export function validateInvestigatorHumanReview(workspace, scorecard, decisions, registry) {
  if (!workspace || workspace.schemaVersion !== '1.0.0' || workspace.createdForReview !== true ||
      typeof workspace.evaluationId !== 'string' || typeof workspace.reportDigest !== 'string') {
    return fail('A valid Investigator review workspace is required.');
  }
  if (!scorecard || scorecard.scenarioVersion !== workspace.scenarioVersion) return fail('Scorecard scenario version does not match the workspace.');
  const scoreValidation = validateInvestigatorScorecard(scorecard);
  if (!scoreValidation.ok) return { ok: false, errors: scoreValidation.errors };
  if (scorecard.models.length !== workspace.models.length) return fail('Scorecard model set does not match the workspace.');
  const checked = createInvestigatorModelRegistry(registry?.entries);
  if (!checked.ok || registry?.schemaVersion !== '1.0.0') return fail(checked.error || 'Unsupported model registry.');
  const decisionMap = decisions && typeof decisions === 'object' && !Array.isArray(decisions) ? decisions : {};
  const proposedRegistryUpdates = [];
  const models = [];
  for (const model of workspace.models) {
    const submitted = scorecard.models.find(item => item.model === model.model);
    const decision = decisionMap[model.model];
    if (!submitted || !['pass', 'fail'].includes(decision)) return fail('An explicit pass/fail human decision is required for model: ' + model.model);
    const expected = new Map(model.results.map(result => [runKey(result), result]));
    const actual = new Map(submitted.results.map(result => [runKey(result), result]));
    if (expected.size !== actual.size || [...expected.keys()].some(key => !actual.has(key))) {
      return fail('Scorecard scenario/repetition coverage does not match workspace for model: ' + model.model);
    }
    for (const [key, expectedResult] of expected) {
      if (actual.get(key).protocol !== expectedResult.protocol) return fail('Scorecard protocol status was altered for ' + model.model + '/' + key);
    }
    if (model.protocolFailures > 0 && decision !== 'fail') return fail('A model with protocol failures cannot receive a passing human decision: ' + model.model);
    const candidate = checked.registry.entries.find(item => item.modelId === model.model && item.revision === model.revision);
    if (!candidate) return fail('Exact registry revision is missing: ' + model.model);
    const nextStatus = decision === 'fail' ? 'rejected' : 'evaluated';
    proposedRegistryUpdates.push({
      modelId: model.model,
      revision: model.revision,
      patch: {
        evaluation: { ...candidate.evaluation, evaluationId: workspace.evaluationId, protocol: model.protocolFailures ? 'fail' : 'pass', humanReview: decision },
        status: nextStatus
      }
    });
    models.push({
      modelId: model.model, revision: model.revision, decision,
      protocolPasses: model.protocolPasses, protocolFailures: model.protocolFailures,
      averageScoreOutOf12: buildInvestigatorQualityReport({ ...scorecard, models: [submitted] }).models?.[0]?.averageScoreOutOf12 ?? null,
      proposedRegistryStatus: nextStatus
    });
  }
  const quality = buildInvestigatorQualityReport(scorecard);
  if (!quality.ok) return { ok: false, errors: quality.errors };
  const reviewDigest = digest({ evaluationId: workspace.evaluationId, reportDigest: workspace.reportDigest, reviewer: scorecard.reviewer, reviewedAt: scorecard.reviewedAt, decisions: decisionMap, models: scorecard.models });
  return {
    ok: true,
    reviewRecord: {
      schemaVersion: '1.0.0',
      reviewId: reviewDigest,
      evaluationId: workspace.evaluationId,
      reportDigest: workspace.reportDigest,
      reviewer: scorecard.reviewer,
      reviewedAt: scorecard.reviewedAt,
      scenarioVersion: workspace.scenarioVersion,
      models,
      decision: models.every(item => item.decision === 'pass') ? 'human_quality_review_passed' : 'human_quality_review_rejected',
      deploymentApproved: false,
      inferenceEnabled: false,
      immutableRecord: true,
      advisoryNote: 'Human quality review is recorded separately from deployment/security approval. This record does not approve production use, customer-data processing, provider activation, or autonomous actions.'
    },
    proposedRegistryUpdates
  };
}
