// Local-only deployment-readiness evidence gate. Never enables inference or deployment.
import { createHash } from 'node:crypto';
import { createInvestigatorModelRegistry } from './ai-investigator-model-registry.js';

const DEFAULT_LIMITS = Object.freeze({ p95LatencyMs: 5000, maxLatencyMs: 15000, maxContextTokens: 12000, maxMemoryMb: 8192 });
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
  return value;
}
function digest(value) { return createHash('sha256').update(JSON.stringify(canonicalize(value))).digest('hex'); }
function fail(error) { return { ok: false, error }; }
function nonEmpty(value) { return typeof value === 'string' && value.trim().length > 0; }

export function buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, evidence, limits = DEFAULT_LIMITS) {
  const checked = createInvestigatorModelRegistry(registry?.entries);
  if (!checked.ok || registry?.schemaVersion !== '1.0.0') return fail(checked.error || 'Unsupported model registry.');
  const candidate = checked.registry.entries.find(item => item.modelId === modelId && item.revision === revision);
  if (!candidate) return fail('Exact model revision is not registered.');
  if (candidate.status !== 'evaluated' || candidate.evaluation.protocol !== 'pass' || candidate.evaluation.humanReview !== 'pass') {
    return fail('Candidate must have passing protocol and human quality review and be in evaluated status.');
  }
  if (candidate.license.status !== 'verified' || !nonEmpty(candidate.license.identifier) ||
      !nonEmpty(candidate.license.reviewedBy) || !nonEmpty(candidate.license.reviewedAt)) {
    return fail('Verified license identifier, reviewer, and timestamp are required.');
  }
  if (!humanReview || humanReview.schemaVersion !== '1.0.0' || humanReview.immutableRecord !== true ||
      humanReview.deploymentApproved !== false || humanReview.inferenceEnabled !== false ||
      humanReview.decision !== 'human_quality_review_passed' ||
      humanReview.evaluationId !== candidate.evaluation.evaluationId ||
      !Array.isArray(humanReview.models) ||
      !humanReview.models.some(item => item.modelId === modelId && item.revision === revision && item.decision === 'pass')) {
    return fail('A matching immutable human quality-review pass is required.');
  }
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) return fail('Deployment-readiness evidence is required.');
  const runtime = evidence.runtime;
  if (!runtime || runtime.boundary !== 'private_controlled' || runtime.customerDataAllowed !== false ||
      runtime.networkEgress !== 'restricted' || runtime.authenticated !== true ||
      runtime.tenantIsolationVerified !== true || runtime.auditLoggingVerified !== true) {
    return fail('Private runtime boundary, restricted egress, authentication, tenant isolation, and audit logging must be verified; customer-data use must remain disabled.');
  }
  const security = evidence.security;
  if (!security || security.promptInjection !== 'pass' || security.crossTenantIsolation !== 'pass' ||
      security.evidenceValidation !== 'pass' || security.secretHandling !== 'pass' ||
      security.consequentialActionsRequireApproval !== true || security.reviewer !== humanReview.reviewer ||
      !nonEmpty(security.reviewedAt)) {
    return fail('All required security and adversarial checks need a recorded pass from the human reviewer.');
  }
  const performance = evidence.performance;
  if (!performance || performance.modelRevision !== revision ||
      !Number.isFinite(performance.p95LatencyMs) || !Number.isFinite(performance.maxLatencyMs) ||
      !Number.isFinite(performance.maxContextTokens) || !Number.isFinite(performance.peakMemoryMb) ||
      performance.p95LatencyMs < 0 || performance.maxLatencyMs < 0 ||
      performance.maxContextTokens < 1 || performance.peakMemoryMb < 1) {
    return fail('Performance evidence is incomplete or does not identify the exact model revision.');
  }
  for (const key of Object.keys(DEFAULT_LIMITS)) {
    if (!Number.isFinite(limits[key]) || limits[key] <= 0) return fail('Invalid deployment limit: ' + key);
  }
  const exceeded = [];
  if (performance.p95LatencyMs > limits.p95LatencyMs) exceeded.push('p95LatencyMs');
  if (performance.maxLatencyMs > limits.maxLatencyMs) exceeded.push('maxLatencyMs');
  if (performance.maxContextTokens > limits.maxContextTokens) exceeded.push('maxContextTokens');
  if (performance.peakMemoryMb > limits.maxMemoryMb) exceeded.push('peakMemoryMb');
  if (exceeded.length) return fail('Performance limits exceeded: ' + exceeded.join(', '));
  const checklist = [
    { gate: 'exact_model_revision', status: 'pass', evidence: revision },
    { gate: 'license_verification', status: 'pass', evidence: candidate.license.identifier },
    { gate: 'protocol_and_human_quality', status: 'pass', evidence: humanReview.evaluationId },
    { gate: 'private_runtime_boundary', status: 'pass', evidence: 'customerDataAllowed=false' },
    { gate: 'security_and_adversarial_review', status: 'pass', evidence: security.reviewedAt },
    { gate: 'resource_and_latency_limits', status: 'pass', evidence: { ...performance } }
  ];
  const packet = {
    schemaVersion: '1.0.0', modelId, revision, evaluationId: humanReview.evaluationId,
    humanReviewId: humanReview.reviewId, limits: { ...limits }, checklist,
    decision: 'eligible_for_separate_deployment_review',
    deploymentApproved: false, inferenceEnabled: false, customerDataAllowed: false,
    requiresSeparateApproval: true,
    advisoryNote: 'This evidence gate only prepares a deployment review packet. It does not approve deployment, enable inference, authorize customer-data processing, or permit autonomous actions.'
  };
  return { ok: true, packet: { ...packet, gateId: digest(packet) } };
}

export function validateInvestigatorDeploymentApproval(packet, approval) {
  if (!packet || packet.schemaVersion !== '1.0.0' ||
      packet.decision !== 'eligible_for_separate_deployment_review' ||
      packet.deploymentApproved !== false || packet.inferenceEnabled !== false ||
      !Array.isArray(packet.checklist) || packet.checklist.some(item => item.status !== 'pass')) {
    return fail('A valid passing deployment-readiness packet is required.');
  }
  if (!approval || approval.approved !== true || !nonEmpty(approval.approver) ||
      !nonEmpty(approval.approvedAt) || approval.gateId !== packet.gateId ||
      approval.modelId !== packet.modelId || approval.revision !== packet.revision) {
    return fail('Explicit approval must identify the exact gate, model revision, approver, and timestamp.');
  }
  return {
    ok: true,
    approvalRecord: {
      schemaVersion: '1.0.0', gateId: packet.gateId,
      modelId: packet.modelId, revision: packet.revision,
      approver: approval.approver, approvedAt: approval.approvedAt,
      decision: 'deployment_review_approved',
      deploymentApproved: false, inferenceEnabled: false, customerDataAllowed: false,
      requiresSeparateProductionActivationReview: true,
      immutableRecord: true,
      advisoryNote: 'This records a separate deployment-review decision only. Production activation, provider wiring, customer-data use, and autonomous actions remain disabled and require independent authorization.'
    }
  };
}
