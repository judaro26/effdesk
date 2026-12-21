import assert from 'node:assert/strict';
import {
  createInvestigatorModelRegistry,
  addInvestigatorModelCandidate,
  updateInvestigatorModelCandidate,
  summarizeInvestigatorModelRegistry
} from './ai-investigator-model-registry.js';

const pending = {
  modelId: 'synthetic-candidate:4b',
  source: 'operator-supplied local model source',
  revision: 'sha256:synthetic-revision',
  license: { status: 'unreviewed', identifier: null, reviewedBy: null, reviewedAt: null },
  evaluation: { evaluationId: null, protocol: 'pending', humanReview: 'pending', deploymentReview: 'pending' },
  status: 'untested'
};
const empty = createInvestigatorModelRegistry([]);
assert.equal(empty.ok, true);
const added = addInvestigatorModelCandidate(empty.registry, pending);
assert.equal(added.ok, true);
assert.equal(added.registry.entries[0].status, 'untested');

assert.equal(addInvestigatorModelCandidate(added.registry, pending).ok, false, 'duplicate model revisions are rejected');
assert.equal(updateInvestigatorModelCandidate(added.registry, pending.modelId, pending.revision, { status: 'evaluated' }).ok, false, 'protocol and human review are both required');

const passed = updateInvestigatorModelCandidate(added.registry, pending.modelId, pending.revision, {
  license: { status: 'verified', identifier: 'Synthetic test license', reviewedBy: 'Test reviewer', reviewedAt: '2026-12-21T00:00:00Z' },
  evaluation: { evaluationId: 'a'.repeat(64), protocol: 'pass', humanReview: 'pass', deploymentReview: 'pending' },
  status: 'evaluated'
});
assert.equal(passed.ok, true);
const awaiting = updateInvestigatorModelCandidate(passed.registry, pending.modelId, pending.revision, { status: 'awaiting_deployment_review' });
assert.equal(awaiting.ok, true);
const deploymentReviewed = updateInvestigatorModelCandidate(passed.registry, pending.modelId, pending.revision, {
  evaluation: { evaluationId: 'a'.repeat(64), protocol: 'pass', humanReview: 'pass', deploymentReview: 'pass' },
  status: 'evaluated'
});
assert.equal(deploymentReviewed.ok, true, 'deployment review outcome is recorded separately without claiming a production deployment');

const rejected = updateInvestigatorModelCandidate(added.registry, pending.modelId, pending.revision, {
  evaluation: { evaluationId: 'b'.repeat(64), protocol: 'fail', humanReview: 'pending', deploymentReview: 'pending' },
  status: 'rejected'
});
assert.equal(rejected.ok, true);
assert.equal(summarizeInvestigatorModelRegistry(rejected.registry).counts.rejected, 1);
assert.equal(createInvestigatorModelRegistry([pending, { ...pending, revision: 'sha256:other' }]).ok, true);
assert.equal(createInvestigatorModelRegistry([pending, { ...pending, revision: 'sha256:other', status: 'evaluated' }]).ok, false);
console.log('Investigator model registry tests passed.');
