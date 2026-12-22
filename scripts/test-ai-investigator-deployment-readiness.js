import assert from 'node:assert/strict';
import { createInvestigatorModelRegistry } from './ai-investigator-model-registry.js';
import { buildInvestigatorDeploymentReadinessGate, validateInvestigatorDeploymentApproval } from './ai-investigator-deployment-readiness.js';

const modelId = 'synthetic:4b', revision = 'sha256:revision-a';
const registry = createInvestigatorModelRegistry([{
  modelId, source: 'synthetic fixture', revision,
  license: { status: 'verified', identifier: 'Apache-2.0', reviewedBy: 'Reviewer A', reviewedAt: '2026-12-22T00:00:00Z' },
  evaluation: { evaluationId: 'eval-123', protocol: 'pass', humanReview: 'pass', deploymentReview: 'pending' },
  status: 'evaluated'
}]).registry;
const humanReview = {
  schemaVersion: '1.0.0', immutableRecord: true, deploymentApproved: false, inferenceEnabled: false,
  decision: 'human_quality_review_passed', evaluationId: 'eval-123', reviewId: 'review-123',
  reviewer: 'Reviewer A',
  models: [{ modelId, revision, decision: 'pass' }]
};
const evidence = {
  runtime: { boundary: 'private_controlled', customerDataAllowed: false, networkEgress: 'restricted', authenticated: true, tenantIsolationVerified: true, auditLoggingVerified: true },
  security: { promptInjection: 'pass', crossTenantIsolation: 'pass', evidenceValidation: 'pass', secretHandling: 'pass', consequentialActionsRequireApproval: true, reviewer: 'Reviewer A', reviewedAt: '2026-12-22T01:00:00Z' },
  performance: { modelRevision: revision, p95LatencyMs: 1200, maxLatencyMs: 3000, maxContextTokens: 8000, peakMemoryMb: 4096 }
};
const result = buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, evidence);
assert.equal(result.ok, true);
assert.equal(result.packet.decision, 'eligible_for_separate_deployment_review');
assert.equal(result.packet.deploymentApproved, false);
assert.equal(result.packet.inferenceEnabled, false);
assert.equal(registry.entries[0].status, 'evaluated', 'gate must not mutate registry');
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, 'sha256:wrong', humanReview, evidence).ok, false);
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, { ...humanReview, evaluationId: 'other' }, evidence).ok, false);
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, { ...evidence, runtime: { ...evidence.runtime, customerDataAllowed: true } }).ok, false);
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, { ...evidence, security: { ...evidence.security, promptInjection: 'fail' } }).ok, false);
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, { ...evidence, performance: { ...evidence.performance, modelRevision: 'sha256:wrong' } }).ok, false);
assert.equal(buildInvestigatorDeploymentReadinessGate(registry, modelId, revision, humanReview, { ...evidence, performance: { ...evidence.performance, peakMemoryMb: 9000 } }).ok, false);
const approval = { approved: true, approver: 'Deployment reviewer', approvedAt: '2026-12-22T02:00:00Z', gateId: result.packet.gateId, modelId, revision };
const approved = validateInvestigatorDeploymentApproval(result.packet, approval);
assert.equal(approved.ok, true);
assert.equal(approved.approvalRecord.deploymentApproved, false);
assert.equal(approved.approvalRecord.inferenceEnabled, false);
assert.equal(validateInvestigatorDeploymentApproval(result.packet, { ...approval, revision: 'wrong' }).ok, false);
assert.equal(validateInvestigatorDeploymentApproval(result.packet, { ...approval, gateId: 'tampered' }).ok, false);
assert.equal(validateInvestigatorDeploymentApproval({ ...result.packet, checklist: [{ status: 'fail' }] }, approval).ok, false);
console.log('Investigator deployment-readiness gate tests passed.');
