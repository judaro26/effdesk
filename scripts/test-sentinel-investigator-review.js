import assert from 'node:assert/strict';
import { buildSentinelInvestigationPackets } from '../src/sentinel-investigator.js';
import { diagnoseSentinelInvestigation } from '../src/sentinel-investigator-diagnosis.js';
import { renderSentinelInvestigationReview } from '../src/sentinel-investigator-review.js';

const fingerprint = value => String(value).padStart(64, '0');
const commit = 'b'.repeat(40);
const signals = [
  {
    kind: 'workflow', fingerprint: fingerprint(1), workflowName: 'Security regression',
    workflowId: 8, runId: 42, conclusion: 'failure', event: 'push',
    headSha: commit, finishedAt: '2027-01-02T01:00:00Z',
    runUrl: 'https://github.com/judaro26/effdesk/actions/runs/42',
    jobEvidence: {
      ok: true, classification: 'test_or_quality_check_failure',
      jobs: [{ id: 91, name: 'Unit tests', conclusion: 'failure', status: 'completed' }],
      failedJobs: [{ id: 91, name: 'Unit tests', conclusion: 'failure' }],
      failedSteps: [{ job: 'Unit tests', name: 'Run regression tests', number: 2, conclusion: 'failure' }]
    }
  },
  {
    kind: 'netlify', fingerprint: fingerprint(2), context: 'netlify/effdesk',
    state: 'failure', headSha: commit,
    targetUrl: 'https://app.netlify.com/sites/effdesk/deploys/abc123'
  },
  {
    kind: 'application_health', fingerprint: fingerprint(3),
    endpoint: 'https://app.effdesk.com/api/liveness', reason: 'http_503',
    status: 503, latencyMs: 800
  }
];
const built = buildSentinelInvestigationPackets(signals);
const diagnosis = diagnoseSentinelInvestigation(built.packets);
const rendered = renderSentinelInvestigationReview(diagnosis, built.packets);

assert.equal(rendered.ok, true);
assert.equal(rendered.format, 'markdown');
assert.match(rendered.report, /Human Investigation Review/);
assert.match(rendered.report, /Preliminary hypotheses only/);
assert.match(rendered.report, /Confidence: \*\*moderate\*\*/);
assert.match(rendered.report, /Confidence: \*\*low\*\*/);
assert.match(rendered.report, /Root cause confirmed: \*\*No\*\*/);
assert.match(rendered.report, /Evidence still needed/);
assert.match(rendered.report, /Security regression/);
assert.match(rendered.report, /test_or_quality_check_failure/);
assert.match(rendered.report, /Run regression tests/);
assert.match(rendered.report, /Unit tests/);
assert.match(rendered.report, /Open source/);
assert.match(rendered.report, /AI inference: disabled/);
assert.match(rendered.report, /Actions taken: none/);
assert.ok(rendered.characterCount <= 12000);
assert.equal(renderSentinelInvestigationReview(null, []).ok, false);

const unsafePackets = [{
  packetId: 'c'.repeat(64),
  signalType: 'workflow_failure',
  evidence: [{ runUrl: 'https://evil.example/steal', runId: 1 }]
}];
const noUnsafeLink = renderSentinelInvestigationReview(diagnosis, unsafePackets);
assert.equal(noUnsafeLink.ok, true);
assert.doesNotMatch(noUnsafeLink.report, /evil\.example/);

console.log('Sentinel human investigation review report tests passed.');
