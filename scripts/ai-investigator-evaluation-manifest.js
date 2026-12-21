// Reproducibility manifests for local synthetic Investigator evaluations.
// This module reads/writes no files and performs no inference or network access.
import { createHash } from 'node:crypto';

const REQUIRED_TEXT = Object.freeze([
  'runtime', 'runtimeVersion', 'promptVersion', 'hardware', 'quantization'
]);

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
  }
  return value;
}

function digest(value) {
  return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex');
}

function fail(message) {
  return { ok: false, error: message };
}

export function buildInvestigatorEvaluationManifest(report, environment) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return fail('Evaluation report must be an object.');
  if (!Array.isArray(report.models) || report.models.length === 0) return fail('Evaluation report must contain model results.');
  if (typeof report.scenarioVersion !== 'string' || !report.scenarioVersion.trim()) return fail('Scenario version is required.');
  if (!Number.isInteger(report.runsPerScenario) || report.runsPerScenario < 1) return fail('A valid runsPerScenario value is required.');
  if (!environment || typeof environment !== 'object' || Array.isArray(environment)) return fail('Environment metadata is required.');
  for (const field of REQUIRED_TEXT) {
    if (typeof environment[field] !== 'string' || !environment[field].trim()) return fail('Environment field is required: ' + field);
  }
  if (!environment.models || typeof environment.models !== 'object' || Array.isArray(environment.models)) return fail('Per-model revision metadata is required.');
  const names = report.models.map(item => item?.model);
  if (names.some(name => typeof name !== 'string' || !name.trim()) || new Set(names).size !== names.length) return fail('Model identifiers must be present and unique.');
  const modelMetadata = {};
  for (const name of [...names].sort()) {
    const details = environment.models[name];
    if (!details || typeof details !== 'object' ||
        typeof details.revision !== 'string' || !details.revision.trim() ||
        typeof details.license !== 'string' || !details.license.trim()) {
      return fail('Each model needs exact revision and license metadata: ' + name);
    }
    modelMetadata[name] = { revision: details.revision, license: details.license };
  }
  const reproducibility = canonicalize({
    schemaVersion: '1.0.0',
    scenarioVersion: report.scenarioVersion,
    runsPerScenario: report.runsPerScenario,
    promptVersion: environment.promptVersion,
    runtime: environment.runtime,
    runtimeVersion: environment.runtimeVersion,
    hardware: environment.hardware,
    quantization: environment.quantization,
    sampling: environment.sampling ?? { temperature: 0.2, maxTokens: 900 },
    models: modelMetadata
  });
  const reportDigest = digest(report);
  const evaluationId = digest({ reproducibility, reportDigest });
  return {
    ok: true,
    manifest: {
      evaluationId,
      createdAt: typeof environment.createdAt === 'string' ? environment.createdAt : null,
      reportDigest,
      reproducibility,
      modelResults: report.models.map(item => ({
        model: item.model,
        scenarioRuns: item.scenarioRuns,
        protocolPasses: item.protocolPasses,
        protocolFailures: item.protocolFailures,
        protocolPassRate: item.protocolPassRate,
        latencyMs: item.latencyMs
      }))
    }
  };
}

export function compareInvestigatorEvaluationManifests(left, right) {
  if (!left?.reproducibility || !right?.reproducibility) return fail('Both manifests must contain reproducibility metadata.');
  const leftKey = digest(left.reproducibility);
  const rightKey = digest(right.reproducibility);
  const compatible = leftKey === rightKey;
  return {
    ok: true,
    compatible,
    leftEvaluationId: left.evaluationId ?? null,
    rightEvaluationId: right.evaluationId ?? null,
    differences: compatible ? [] : [
      ...new Set([
        ...Object.keys(left.reproducibility),
        ...Object.keys(right.reproducibility)
      ])
    ].filter(key => JSON.stringify(left.reproducibility[key]) !== JSON.stringify(right.reproducibility[key]))
  };
}
