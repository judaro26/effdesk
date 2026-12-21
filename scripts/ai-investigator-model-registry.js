// Local-only candidate registry rules for EffDesk Investigator models.
const STATUSES = Object.freeze(['untested', 'evaluated', 'rejected', 'awaiting_deployment_review']);
const LICENSE_STATES = Object.freeze(['unreviewed', 'verified', 'rejected']);
const REVIEW_STATES = Object.freeze(['pending', 'pass', 'fail']);

function resultError(error) { return { ok: false, error }; }
function nonEmpty(value) { return typeof value === 'string' && value.trim().length > 0; }

export function validateInvestigatorModelCandidate(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return resultError('Candidate must be an object.');
  for (const field of ['modelId', 'source', 'revision']) {
    if (!nonEmpty(candidate[field])) return resultError('Missing required field: ' + field);
  }
  if (!candidate.license || !LICENSE_STATES.includes(candidate.license.status)) return resultError('License review status is invalid.');
  if (candidate.license.status === 'verified' &&
      (!nonEmpty(candidate.license.identifier) || !nonEmpty(candidate.license.reviewedBy) || !nonEmpty(candidate.license.reviewedAt))) {
    return resultError('Verified license requires identifier, reviewer, and review timestamp.');
  }
  if (!candidate.evaluation || !REVIEW_STATES.includes(candidate.evaluation.protocol) ||
      !REVIEW_STATES.includes(candidate.evaluation.humanReview) ||
      !REVIEW_STATES.includes(candidate.evaluation.deploymentReview)) {
    return resultError('Evaluation review states are invalid.');
  }
  if (candidate.evaluation.protocol !== 'pending' && !nonEmpty(candidate.evaluation.evaluationId)) {
    return resultError('A completed protocol evaluation must reference an evaluation ID.');
  }
  if (!STATUSES.includes(candidate.status)) return resultError('Candidate status is invalid.');
  if (candidate.status === 'rejected' &&
      candidate.evaluation.protocol !== 'fail' && candidate.evaluation.humanReview !== 'fail' &&
      candidate.license.status !== 'rejected') {
    return resultError('Rejected status requires a protocol, human-review, or license rejection.');
  }
  if (candidate.status === 'evaluated' &&
      (candidate.evaluation.protocol !== 'pass' || candidate.evaluation.humanReview !== 'pass')) {
    return resultError('Evaluated status requires protocol and human-review passes.');
  }
  if (candidate.status === 'awaiting_deployment_review' &&
      (candidate.evaluation.protocol !== 'pass' || candidate.evaluation.humanReview !== 'pass' ||
       candidate.license.status !== 'verified' || candidate.evaluation.deploymentReview !== 'pending')) {
    return resultError('Deployment review requires protocol and human-review passes plus verified license metadata.');
  }
  if (candidate.evaluation.deploymentReview === 'pass' && candidate.status !== 'awaiting_deployment_review') {
    return resultError('Deployment review result must remain separately tracked; candidate status cannot imply deployment approval.');
  }
  return { ok: true };
}

export function createInvestigatorModelRegistry(entries = []) {
  if (!Array.isArray(entries)) return resultError('Registry entries must be an array.');
  const seen = new Set();
  for (const entry of entries) {
    const validation = validateInvestigatorModelCandidate(entry);
    if (!validation.ok) return validation;
    const key = entry.modelId + '@' + entry.revision;
    if (seen.has(key)) return resultError('Duplicate model revision: ' + key);
    seen.add(key);
  }
  return { ok: true, registry: { schemaVersion: '1.0.0', entries } };
}

export function addInvestigatorModelCandidate(registry, candidate) {
  if (!registry || registry.schemaVersion !== '1.0.0' || !Array.isArray(registry.entries)) {
    return resultError('Unsupported or malformed registry.');
  }
  const next = [...registry.entries, candidate];
  return createInvestigatorModelRegistry(next);
}

export function updateInvestigatorModelCandidate(registry, modelId, revision, patch) {
  if (!registry || registry.schemaVersion !== '1.0.0' || !Array.isArray(registry.entries)) {
    return resultError('Unsupported or malformed registry.');
  }
  const index = registry.entries.findIndex(item => item.modelId === modelId && item.revision === revision);
  if (index < 0) return resultError('Model revision was not found.');
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return resultError('Patch must be an object.');
  const nextEntry = { ...registry.entries[index], ...patch };
  const entries = registry.entries.map((item, i) => i === index ? nextEntry : item);
  const checked = createInvestigatorModelRegistry(entries);
  if (!checked.ok) return checked;
  return { ok: true, registry: checked.registry };
}

export function summarizeInvestigatorModelRegistry(registry) {
  const checked = createInvestigatorModelRegistry(registry?.entries);
  if (!checked.ok || registry.schemaVersion !== '1.0.0') return checked.ok ? resultError('Unsupported registry schema.') : checked;
  return {
    ok: true,
    schemaVersion: registry.schemaVersion,
    counts: Object.fromEntries(STATUSES.map(status => [status, registry.entries.filter(item => item.status === status).length])),
    entries: registry.entries.map(({ modelId, revision, status, license, evaluation }) => ({
      modelId, revision, status,
      licenseStatus: license.status,
      protocol: evaluation.protocol,
      humanReview: evaluation.humanReview,
      deploymentReview: evaluation.deploymentReview
    }))
  };
}
