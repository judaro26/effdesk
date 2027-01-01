import assert from 'node:assert/strict';
import { buildSentinelInvestigationPackets } from '../src/sentinel-investigator.js';

const fp = value => String(value).padStart(64, '0');
const workflow = {
  kind: 'workflow',
  fingerprint: fp(1),
  workflowName: 'Security regression tests',
  workflowId: 100,
  runId: 200,
  conclusion: 'failure',
  branch: 'main',
  event: 'push',
  headSha: 'a'.repeat(40),
  finishedAt: '2027-01-01T12:00:00.000Z',
  runUrl: 'https://github.com/judaro26/effdesk/actions/runs/200'
};
const deployment = {
  kind: 'netlify',
  fingerprint: fp(2),
  context: 'netlify/effdesk/deploy-preview',
  state: 'failure',
  headSha: 'b'.repeat(40),
  targetUrl: 'https://app.netlify.com/sites/effdesk/deploys/abc123'
};
const preview = {
  ...deployment,
  kind: 'netlify_pr_preview',
  fingerprint: fp(3),
  pullRequestNumber: 410
};
const health = {
  kind: 'application_health',
  fingerprint: fp(4),
  endpoint: 'https://app.effdesk.com/api/liveness',
  reason: 'http_503',
  status: 503,
  latencyMs: 85
};

const result = buildSentinelInvestigationPackets([workflow, workflow, deployment, preview, health]);
assert.equal(result.ok, true);
assert.equal(result.acceptedSignalCount, 4, 'duplicate fingerprints must be removed');
assert.equal(result.packetCount, 4);
assert.deepEqual(result.packets.map(item => item.signalType), [
  'workflow_failure',
  'netlify_deployment_failure',
  'netlify_preview_failure',
  'application_liveness_failure'
]);
for (const packet of result.packets) {
  assert.equal(packet.inferenceEnabled, false);
  assert.equal(packet.customerDataIncluded, false);
  assert.equal(packet.productionAccess, false);
  assert.equal(packet.databaseAccess, false);
  assert.equal(packet.humanApprovalRequired, true);
  assert.deepEqual(packet.actionsTaken, []);
  assert.ok(packet.investigationQuestions.length >= 3);
  assert.match(packet.packetId, /^[a-f0-9]{64}$/);
}
assert.equal(result.packets[0].evidence[0].runId, 200);
assert.equal(result.packets[2].evidence[0].pullRequestNumber, 410);
assert.equal(result.packets[3].evidence[0].status, 503);

assert.equal(buildSentinelInvestigationPackets('bad').ok, false);
assert.equal(buildSentinelInvestigationPackets([{
  ...workflow, runUrl: 'https://example.com/steal'
}]).acceptedSignalCount, 0);
assert.equal(buildSentinelInvestigationPackets([{
  ...deployment, targetUrl: 'https://app.netlify.com/sites/effdesk/deploys/abc?token=secret'
}]).acceptedSignalCount, 0);
assert.equal(buildSentinelInvestigationPackets([{
  ...health, endpoint: 'https://example.com'
}]).acceptedSignalCount, 0);
assert.equal(buildSentinelInvestigationPackets([{
  ...workflow, fingerprint: 'invalid'
}]).acceptedSignalCount, 0);
assert.equal(buildSentinelInvestigationPackets([workflow], { maxPackets: 0 }).packetCount, 1);

console.log('Sentinel metadata-only investigation packet tests passed.');
