import assert from 'node:assert/strict';
import { buildSentinelInvestigationPackets } from '../src/sentinel-investigator.js';
import { diagnoseSentinelInvestigation } from '../src/sentinel-investigator-diagnosis.js';

const fp = n => String(n).padStart(64, '0');
const commit = 'a'.repeat(40);
const workflow = {
  kind: 'workflow', fingerprint: fp(1), workflowName: 'Security tests',
  workflowId: 10, runId: 20, conclusion: 'failure', branch: 'main',
  event: 'push', headSha: commit, finishedAt: '2027-01-01T12:00:00Z',
  runUrl: 'https://github.com/judaro26/effdesk/actions/runs/20'
};
const netlify = {
  kind: 'netlify', fingerprint: fp(2), context: 'netlify/effdesk',
  state: 'failure', headSha: commit,
  targetUrl: 'https://app.netlify.com/sites/effdesk/deploys/abc123'
};
const preview = {
  ...netlify, kind: 'netlify_pr_preview', fingerprint: fp(3),
  pullRequestNumber: 413
};
const health = {
  kind: 'application_health', fingerprint: fp(4),
  endpoint: 'https://app.effdesk.com/api/liveness',
  reason: 'http_503', status: 503, latencyMs: 120
};

const packetResult = buildSentinelInvestigationPackets([workflow, netlify, preview, health]);
const diagnosis = diagnoseSentinelInvestigation(packetResult.packets);
assert.equal(diagnosis.ok, true);
assert.equal(diagnosis.incidentCount, 2, 'workflow and deploy signals on one commit correlate; liveness remains separate');
assert.equal(diagnosis.hypothesisCount, 2);
const commitIncident = diagnosis.incidents.find(item => item.commit === commit);
assert.ok(commitIncident);
assert.equal(commitIncident.correlation, 'shared_commit_sha');
assert.deepEqual(commitIncident.signalTypes, ['netlify_deployment_failure', 'netlify_preview_failure', 'workflow_failure']);
assert.equal(commitIncident.hypotheses[0].category, 'same_commit_ci_and_deployment_failure');
assert.equal(commitIncident.hypotheses[0].confidence, 'moderate');
assert.equal(commitIncident.hypotheses[0].rootCauseConfirmed, false);
assert.equal(commitIncident.hypotheses[0].evidenceRefs.length, 3);
assert.ok(commitIncident.hypotheses[0].missingEvidence.length >= 3);
const healthIncident = diagnosis.incidents.find(item => item.correlation === 'single_liveness_signal');
assert.ok(healthIncident);
assert.equal(healthIncident.hypotheses[0].confidence, 'low');
assert.match(healthIncident.hypotheses[0].statement, /does not establish database/);
assert.equal(diagnosis.review.inferenceEnabled, false);
assert.equal(diagnosis.review.rootCauseConfirmed, false);
assert.equal(diagnosis.review.customerDataIncluded, false);
assert.equal(diagnosis.review.productionAccess, false);
assert.equal(diagnosis.review.databaseAccess, false);
assert.deepEqual(diagnosis.review.actionsTaken, []);
assert.equal(diagnosis.review.humanApprovalRequired, true);

const independent = diagnoseSentinelInvestigation(buildSentinelInvestigationPackets([workflow]).packets);
assert.equal(independent.incidentCount, 1);
assert.equal(independent.incidents[0].hypotheses[0].category, 'workflow_validation_failure');
assert.equal(independent.incidents[0].hypotheses[0].confidence, 'low');

const bad = diagnoseSentinelInvestigation([{
  packetId: fp(9), signalType: 'workflow_failure', signalCount: 1,
  evidence: [{ commit, runId: 20, workflowId: 10, runUrl: 'https://evil.example/run/20' }]
}]);
assert.equal(bad.acceptedPacketCount, 0, 'unsafe evidence must be rejected');
assert.equal(diagnoseSentinelInvestigation(null).ok, false);
assert.equal(diagnoseSentinelInvestigation([]).incidentCount, 0);

console.log('Sentinel deterministic diagnosis and correlation tests passed.');
