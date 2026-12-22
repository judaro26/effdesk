// Builds immutable local evaluation artifact records and proposed registry updates.
// Pure validation only: no file writes, inference, network, database, or API access.
import { createHash } from 'node:crypto';
import { createInvestigatorModelRegistry } from './ai-investigator-model-registry.js';

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
  return value;
}
function digest(value) { return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex'); }
function fail(error) { return { ok: false, error }; }

export function buildInvestigatorEvaluationArtifact(report, manifest, registry) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return fail('Evaluation report must be an object.');
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return fail('Evaluation manifest is required.');
  const checkedRegistry = createInvestigatorModelRegistry(registry?.entries);
  if (!checkedRegistry.ok || registry?.schemaVersion !== '1.0.0') return fail(checkedRegistry.error || 'Unsupported registry schema.');
  if (!manifest.reproducibility || !manifest.evaluationId || !manifest.reportDigest) return fail('Manifest is missing identity or reproducibility fields.');
  const reproducibility = manifest.reproducibility;
  const modelMetadata = {};
  for (const [model, details] of Object.entries(reproducibility.models || {})) modelMetadata[model] = { revision: details.revision, license: details.license };
  const rebuilt = {
    runtime: reproducibility.runtime, runtimeVersion: reproducibility.runtimeVersion,
    promptVersion: reproducibility.promptVersion, hardware: reproducibility.hardware,
    quantization: reproducibility.quantization, sampling: reproducibility.sampling, models: modelMetadata
  };
  if (digest(report) !== manifest.reportDigest) return fail('Report digest does not match the supplied manifest.');
  const expectedEvaluationId = digest({ reproducibility: canonicalize(reproducibility), reportDigest: manifest.reportDigest });
  if (expectedEvaluationId !== manifest.evaluationId) return fail('Evaluation ID does not match the manifest contents.');
  if (reproducibility.scenarioVersion !== report.scenarioVersion || reproducibility.runsPerScenario !== report.runsPerScenario) return fail('Report scenario version or repetition count does not match the manifest.');
  const modelNames = (report.models || []).map(item => item?.model);
  if (!Array.isArray(report.models) || !report.models.length || modelNames.some(name => typeof name !== 'string') || new Set(modelNames).size !== modelNames.length) return fail('Report model identifiers must be present and unique.');
  const manifestNames = Object.keys(modelMetadata).sort();
  if (JSON.stringify([...modelNames].sort()) !== JSON.stringify(manifestNames)) return fail('Report and manifest model sets do not match.');
  const entries = checkedRegistry.registry.entries;
  const artifactModels = [];
  const proposedRegistryUpdates = [];
  for (const modelReport of report.models) {
    const modelId = modelReport.model;
    const metadata = modelMetadata[modelId];
    const candidate = entries.find(item => item.modelId === modelId && item.revision === metadata.revision);
    if (!candidate) return fail('No exact registry model revision matches evaluation model: ' + modelId);
    const manifestSummary = (manifest.modelResults || []).find(item => item.model === modelId);
    if (!manifestSummary || manifestSummary.scenarioRuns !== modelReport.scenarioRuns || manifestSummary.protocolPasses !== modelReport.protocolPasses || manifestSummary.protocolFailures !== modelReport.protocolFailures) return fail('Manifest summary does not match report results for model: ' + modelId);
    const protocol = modelReport.protocolFailures > 0 ? 'fail' : modelReport.protocolPasses === modelReport.scenarioRuns && modelReport.scenarioRuns > 0 ? 'pass' : 'fail';
    const nextStatus = protocol === 'fail' ? 'rejected' : candidate.evaluation.humanReview === 'pass' ? 'evaluated' : candidate.status;
    const nextEvaluation = { ...candidate.evaluation, evaluationId: manifest.evaluationId, protocol };
    const proposedPatch = { evaluation: nextEvaluation, status: nextStatus };
    artifactModels.push({
      modelId, revision: metadata.revision, protocol, scenarioRuns: modelReport.scenarioRuns,
      protocolPasses: modelReport.protocolPasses, protocolFailures: modelReport.protocolFailures,
      protocolPassRate: modelReport.protocolPassRate, latencyMs: modelReport.latencyMs,
      qualityScore: null, humanReview: candidate.evaluation.humanReview,
      registryStatusBefore: candidate.status, proposedRegistryStatus: nextStatus
    });
    proposedRegistryUpdates.push({ modelId, revision: metadata.revision, patch: proposedPatch });
  }
  return {
    ok: true,
    artifact: { schemaVersion: '1.0.0', evaluationId: manifest.evaluationId, reportDigest: manifest.reportDigest, createdAt: manifest.createdAt || null, scenarioVersion: report.scenarioVersion, runsPerScenario: report.runsPerScenario, reproducibility: canonicalize(reproducibility), models: artifactModels, decision: artifactModels.some(item => item.protocol === 'fail') ? 'hold_for_review' : 'human_review_required', immutableRecord: true },
    proposedRegistryUpdates
  };
}

export function applyInvestigatorEvaluationArtifactUpdates(registry, artifactResult) {
  if (!artifactResult?.ok || !Array.isArray(artifactResult.proposedRegistryUpdates)) return fail('A valid evaluation artifact result is required.');
  const checked = createInvestigatorModelRegistry(registry?.entries);
  if (!checked.ok || registry?.schemaVersion !== '1.0.0') return fail(checked.error || 'Unsupported registry schema.');
  const next = checked.registry.entries.map(entry => {
    const update = artifactResult.proposedRegistryUpdates.find(item => item.modelId === entry.modelId && item.revision === entry.revision);
    return update ? { ...entry, ...update.patch } : entry;
  });
  const result = createInvestigatorModelRegistry(next);
  return result.ok ? { ok: true, registry: result.registry } : result;
}
