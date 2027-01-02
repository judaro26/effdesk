import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SENTINEL_DEFAULTS,
  getSentinelConfig,
  normalizeSentinelRun,
  buildSentinelReport,
  createSentinelIssue
} from '../src/sentinel.js';
import { runSentinel } from './run-sentinel.js';
import { probeApplicationHealth, createApplicationHealthIssue, SENTINEL_LIVENESS_URL } from '../src/sentinel-health.js';
import { normalizeNetlifyStatus, buildNetlifyDeploymentFindings, buildNetlifyPullRequestFindings, createNetlifyDeploymentIssue } from '../src/sentinel-deployments.js';

const now = Date.parse('2027-01-01T12:00:00.000Z');
const baseRun = (overrides = {}) => {
  const run = {
    id: 12345,
    workflow_id: 678,
    name: 'Security regression tests',
    status: 'completed',
    conclusion: 'failure',
    head_branch: 'main',
    head_sha: 'a'.repeat(40),
    event: 'push',
    created_at: '2027-01-01T10:00:00.000Z',
    run_started_at: '2027-01-01T10:00:01.000Z',
    updated_at: '2027-01-01T10:05:00.000Z',
    ...overrides
  };
  if (!Object.hasOwn(overrides, 'html_url')) {
    run.html_url = 'https://github.com/judaro26/effdesk/actions/runs/' + run.id;
  }
  return run;
};
const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(payload)
});

assert.equal(SENTINEL_DEFAULTS.lookbackHours, 12);
const workflowSource = readFileSync(new URL('../.github/workflows/effdesk-sentinel.yml', import.meta.url), 'utf8');
const runnerSource = readFileSync(new URL('./run-sentinel.js', import.meta.url), 'utf8');
assert.ok(workflowSource.includes("cron: '17 */6 * * *'"));
assert.ok(workflowSource.includes("if: github.ref == 'refs/heads/main'"));
assert.ok(workflowSource.includes('default: true'));
assert.ok(workflowSource.includes("inputs.dry_run && 'true' || 'false'"));
assert.ok(workflowSource.includes('actions: read'));
assert.ok(workflowSource.includes('contents: read'));
assert.ok(workflowSource.includes('issues: write'));
assert.ok(workflowSource.includes('statuses: read'));
assert.ok(workflowSource.includes('pull-requests: read'));
assert.ok(!workflowSource.includes('statuses: write'));
assert.ok(!workflowSource.includes('contents: write'));
assert.ok(!workflowSource.includes('pull-requests: write'));
assert.ok(!runnerSource.includes('DATABASE_URL'));
assert.ok(!runnerSource.includes('NETLIFY_AUTH_TOKEN'));
assert.ok(!runnerSource.includes('GRAFANA_CLOUD_API_KEY'));
assert.equal(getSentinelConfig({}).aiEnabled, false);
assert.equal(getSentinelConfig({}).productionAccess, false);
assert.equal(getSentinelConfig({}).codeWriteAccess, false);
assert.equal(getSentinelConfig({}).mergeAccess, false);
assert.equal(getSentinelConfig({}).deploymentAccess, false);
assert.equal(getSentinelConfig({ SENTINEL_ENABLED: 'false' }).enabled, false);
assert.equal(getSentinelConfig({ SENTINEL_DRY_RUN: 'true' }).dryRun, true);
assert.equal(getSentinelConfig({ SENTINEL_LOOKBACK_HOURS: '999' }).lookbackHours, 12);
assert.equal(getSentinelConfig({ SENTINEL_MAX_NEW_ISSUES: '0' }).maxNewIssues, 3);

const healthSuccess = await probeApplicationHealth({ fetchImpl: async url => { assert.equal(url, SENTINEL_LIVENESS_URL); return { status: 200, json: async () => ({ ok: true, service: 'effdesk' }) }; }, now: (() => { let t = 100; return () => t += 25; })() });
assert.equal(healthSuccess.ok, true);
assert.equal(healthSuccess.latencyMs, 25);
const healthFailure = await probeApplicationHealth({ fetchImpl: async () => ({ status: 503 }), now: (() => { let t = 100; return () => t += 40; })() });
assert.equal(healthFailure.ok, false);
assert.equal(healthFailure.finding.reason, 'http_503');
assert.match(healthFailure.finding.fingerprint, /^[a-f0-9]{64}$/);
const healthIssue = createApplicationHealthIssue(healthFailure.finding);
assert.ok(healthIssue.body.includes('does not query the database'));
assert.ok(healthIssue.body.includes('\n## Automated application-health signal'));
assert.ok(healthIssue.body.includes('<!-- effdesk-sentinel-health:' + healthFailure.finding.fingerprint + ' -->'));
await assert.rejects(() => probeApplicationHealth({ url: 'https://example.com/' }), /fixed/);

const netlifyStatus = {
  context: 'netlify/effdesk/deploy-preview',
  state: 'failure',
  created_at: '2027-01-01T11:55:00.000Z',
  target_url: 'https://app.netlify.com/sites/effdesk/deploys/abc123'
};
const normalizedDeployment = normalizeNetlifyStatus(netlifyStatus, { headSha: 'a'.repeat(40), now });
assert.ok(normalizedDeployment);
assert.match(normalizedDeployment.fingerprint, /^[a-f0-9]{64}$/);
assert.equal(normalizeNetlifyStatus({ ...netlifyStatus, context: 'other/check' }, { headSha: 'a'.repeat(40), now }), null);
assert.equal(normalizeNetlifyStatus({ ...netlifyStatus, target_url: 'https://example.com/leak' }, { headSha: 'a'.repeat(40), now }), null);
assert.equal(normalizeNetlifyStatus({ ...netlifyStatus, target_url: 'https://app.netlify.com/sites/effdesk/deploys/abc?token=secret' }, { headSha: 'a'.repeat(40), now }).targetUrl.includes('token='), false);
const deploymentReport = buildNetlifyDeploymentFindings([netlifyStatus, netlifyStatus], { headSha: 'a'.repeat(40), now });
assert.equal(deploymentReport.findings.length, 1);
assert.equal(deploymentReport.selected.length, 1);
const prDeploymentReport = buildNetlifyPullRequestFindings(
  [{ number: 409, head: { sha: 'b'.repeat(40) } }],
  [{ sha: 'b'.repeat(40), statuses: [netlifyStatus] }],
  { now }
);
assert.equal(prDeploymentReport.pullRequestsScanned, 1);
assert.equal(prDeploymentReport.findings.length, 1);
assert.equal(prDeploymentReport.findings[0].pullRequestNumber, 409);
const prDeploymentIssue = createNetlifyDeploymentIssue(prDeploymentReport.findings[0]);
assert.ok(prDeploymentIssue.body.includes('Pull request | #409'));
const deploymentIssue = createNetlifyDeploymentIssue(normalizedDeployment);
assert.ok(deploymentIssue.body.includes('no AI inference'));
assert.ok(deploymentIssue.body.includes('<!-- effdesk-sentinel-netlify:' + normalizedDeployment.fingerprint + ' -->'));
const deploymentDeduped = buildNetlifyDeploymentFindings([netlifyStatus], {
  headSha: 'a'.repeat(40), now,
  openIssues: [{ body: '<!-- effdesk-sentinel-netlify:' + normalizedDeployment.fingerprint + ' -->' }]
});
assert.equal(deploymentDeduped.selected.length, 0);
assert.equal(deploymentDeduped.duplicateCount, 1);

const normalized = normalizeSentinelRun(baseRun(), { now });
assert.ok(normalized);
assert.equal(normalized.workflowId, 678);
assert.equal(normalized.branch, 'main');
assert.match(normalized.fingerprint, /^[a-f0-9]{64}$/);
assert.equal(normalizeSentinelRun(baseRun({ head_branch: 'feature/unsafe' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ conclusion: 'cancelled' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ status: 'in_progress' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ updated_at: '2026-12-30T00:00:00.000Z' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ updated_at: '2027-01-02T00:00:00.000Z' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ html_url: 'https://example.com/steal-token' }), { now }), null);
assert.equal(normalizeSentinelRun(baseRun({ head_sha: 'not-a-sha' }), { now }), null);

const report = buildSentinelReport({ runs: [
  baseRun(),
  baseRun({ id: 12346, updated_at: '2027-01-01T10:06:00.000Z' }),
  baseRun({ id: 12347, conclusion: 'success' }),
  baseRun({ id: 12348, head_branch: 'feature/new-ui' }),
  baseRun({ id: 12349, name: 'EffDesk Sentinel' })
], now });
assert.equal(report.scannedRuns, 5);
assert.equal(report.failureCount, 1, 'same workflow, commit and conclusion must deduplicate');
assert.equal(report.newFindingCount, 1);
assert.equal(report.selectedCount, 1);
assert.equal(report.findings[0].runId, 12346, 'keep the latest matching run');

const issue = createSentinelIssue(report.selected[0]);
assert.match(issue.title, /^\[Sentinel\] Workflow failure:/);
assert.ok(issue.body.includes('<!-- effdesk-sentinel:' + report.selected[0].fingerprint + ' -->'));
assert.ok(issue.body.includes('no AI inference was used'));
assert.ok(issue.body.includes('No customer data'));
assert.ok(issue.body.includes('https://github.com/judaro26/effdesk/actions/runs/12346'));

const deduped = buildSentinelReport({
  runs: [baseRun()],
  openIssues: [{ body: '<!-- effdesk-sentinel:' + normalized.fingerprint + ' -->' }],
  now
});
assert.equal(deduped.duplicateCount, 1);
assert.equal(deduped.selectedCount, 0);
const ignoresPullRequests = buildSentinelReport({
  runs: [baseRun()],
  openIssues: [{ pull_request: { url: 'https://api.github.com/pulls/1' }, body: '<!-- effdesk-sentinel:' + normalized.fingerprint + ' -->' }],
  now
});
assert.equal(ignoresPullRequests.selectedCount, 1);

const capped = buildSentinelReport({
  runs: [
    baseRun(),
    baseRun({ id: 2, workflow_id: 679, head_sha: 'b'.repeat(40) }),
    baseRun({ id: 3, workflow_id: 680, head_sha: 'c'.repeat(40) }),
    baseRun({ id: 4, workflow_id: 681, head_sha: 'd'.repeat(40) })
  ],
  now,
  maxNewIssues: 2
});
assert.equal(capped.selectedCount, 2);
assert.equal(capped.deferredCount, 2);

const apiCalls = [];
const fakeFetch = async (url, options = {}) => {
  apiCalls.push({ url, method: options.method || 'GET', headers: options.headers });
  if (url === SENTINEL_LIVENESS_URL) return { status: 200, json: async () => ({ ok: true, service: 'effdesk' }) };
  if (url.includes('/actions/runs?')) return response({ total_count: 1, workflow_runs: [baseRun()] });
  if (/\/actions\/runs\/\d+\/jobs\?/.test(url)) return response({ jobs: [{ id: 501, name: 'Security regression tests', status: 'completed', conclusion: 'failure', steps: [{ number: 8, name: 'Run regression tests', conclusion: 'failure' }] }] });
  if (url.includes('/commits/main/status')) return response({ sha: 'a'.repeat(40), statuses: [netlifyStatus] });
  if (url.includes('/commits/' + 'b'.repeat(40) + '/status')) return response({ sha: 'b'.repeat(40), statuses: [netlifyStatus] });
  if (url.includes('/pulls?state=open')) return response([{ number: 409, head: { sha: 'b'.repeat(40) } }]);
  if (url.includes('/issues?state=open')) return response([]);
  if (url.endsWith('/issues') && options.method === 'POST') return response({
    number: 222,
    html_url: 'https://github.com/judaro26/effdesk/issues/222'
  }, 201);
  throw new Error('Unexpected fake GitHub API request: ' + url);
};
const env = {
  GITHUB_TOKEN: 'test-only-token',
  GITHUB_REPOSITORY: 'judaro26/effdesk',
  GITHUB_REF_NAME: 'main'
};
const runResult = await runSentinel({ env, fetchImpl: fakeFetch, now });
assert.equal(runResult.ok, true);
assert.equal(runResult.mode, 'report_only');
assert.equal(runResult.failureCount, 1);
assert.equal(runResult.created.length, 3);
assert.equal(runResult.created[0].number, 222);
assert.equal(apiCalls.length, 10);
assert.equal(runResult.deploymentFailureCount, 1);
assert.ok(runResult.created.some(item => item.kind === 'netlify'));
assert.ok(runResult.created.some(item => item.kind === 'netlify_pr_preview'));
assert.equal(runResult.pullRequestsScanned, 1);
assert.equal(runResult.applicationHealth.ok, true);
assert.equal(runResult.applicationHealth.failureCount, 0);
assert.equal(runResult.investigationPackets.packetCount, 3);
assert.equal(runResult.investigationPackets.signalCount, 3);
assert.equal(runResult.investigationPackets.inferenceEnabled, false);
assert.equal(runResult.investigationDiagnosis.incidentCount, 2);
assert.equal(runResult.investigationDiagnosis.hypothesisCount, 2);
assert.equal(runResult.investigationDiagnosis.rootCauseConfirmed, false);
assert.equal(runResult.investigationDiagnosis.inferenceEnabled, false);
assert.match(runResult.investigationReview.report, /Run regression tests/);
assert.match(runResult.investigationReview.report, /test_or_quality_check_failure/);
const githubApiCalls = apiCalls.filter(call => call.url !== SENTINEL_LIVENESS_URL);
assert.equal(githubApiCalls.length, 9);
assert.ok(githubApiCalls.every(call => call.headers.authorization === 'Bearer test-only-token'));
assert.ok(apiCalls.some(call => call.url === SENTINEL_LIVENESS_URL && !call.headers?.authorization));

const recentBurst = Array.from({ length: 100 }, (_, index) => baseRun({
  id: 20000 + index,
  workflow_id: 700 + index,
  head_sha: (index + 1).toString(16).padStart(40, '0'),
  created_at: index === 99 ? '2026-12-31T22:50:00.000Z' : '2027-01-01T09:50:00.000Z',
  run_started_at: index === 99 ? '2026-12-31T22:51:00.000Z' : '2027-01-01T09:51:00.000Z',
  updated_at: index === 99 ? '2026-12-31T23:00:00.000Z' : '2027-01-01T10:00:00.000Z'
}));
const coverageResult = await runSentinel({
  env,
  fetchImpl: async (url, options = {}) => {
    if (url === SENTINEL_LIVENESS_URL) return { status: 200, json: async () => ({ ok: true, service: 'effdesk' }) };
    if (url.includes('/actions/runs?')) return response({ total_count: 200, workflow_runs: recentBurst });
    if (/\/actions\/runs\/\d+\/jobs\?/.test(url)) return response({ jobs: [] });
    if (url.includes('/commits/main/status')) return response({ sha: 'a'.repeat(40), statuses: [] });
    if (url.includes('/pulls?state=open')) return response([]);
    if (url.includes('/issues?state=open')) return response([]);
    if (options.method === 'POST') return response({ number: 300, html_url: 'https://github.com/judaro26/effdesk/issues/300' }, 201);
    throw new Error('Unexpected coverage API request.');
  },
  now
});
assert.equal(coverageResult.apiRunsTruncated, false, '100 recent runs still cover the full lookback window');

const oldBurst = recentBurst.map(run => ({ ...run, created_at: '2027-01-01T00:30:00.000Z', run_started_at: '2027-01-01T00:31:00.000Z', updated_at: '2027-01-01T01:00:00.000Z' }));
const incompleteCoverage = await runSentinel({
  env: { ...env, SENTINEL_DRY_RUN: 'true' },
  fetchImpl: async (url) => {
    if (url === SENTINEL_LIVENESS_URL) return { status: 200, json: async () => ({ ok: true, service: 'effdesk' }) };
    if (url.includes('/actions/runs?')) return response({ total_count: 200, workflow_runs: oldBurst });
    if (/\\/actions\\/runs\\/\\d+\\/jobs\\?/.test(url)) return response({ jobs: [] });
    if (url.includes('/commits/main/status')) return response({ sha: 'a'.repeat(40), statuses: [] });
    if (url.includes('/pulls?state=open')) return response([]);
    if (url.includes('/issues?state=open')) return response([]);
    throw new Error('Unexpected incomplete-coverage API request.');
  },
  now
});
assert.equal(incompleteCoverage.apiRunsTruncated, true, 'a full page that does not reach the lookback boundary reports incomplete coverage');

await assert.rejects(
  () => runSentinel({
    env,
    fetchImpl: async (url) => url.includes('/actions/runs?') ? response({ unexpected: [] }) : response([]),
    now
  }),
  /incomplete monitoring response/
);

const dryCalls = [];
const dryResult = await runSentinel({
  env: { ...env, SENTINEL_DRY_RUN: 'true' },
  fetchImpl: async (url, options) => {
    dryCalls.push(options.method || 'GET');
    if (url === SENTINEL_LIVENESS_URL) return { status: 200, json: async () => ({ ok: true, service: 'effdesk' }) };
    if (url.includes('/actions/runs?')) return response({ total_count: 1, workflow_runs: [baseRun()] });
    if (/\/actions\/runs\/\d+\/jobs\?/.test(url)) return response({ jobs: [{ id: 501, name: 'Security regression tests', status: 'completed', conclusion: 'failure', steps: [{ number: 8, name: 'Run regression tests', conclusion: 'failure' }] }] });
    if (url.includes('/commits/main/status')) return response({ sha: 'a'.repeat(40), statuses: [] });
    if (url.includes('/pulls?state=open')) return response([]);
    if (url.includes('/issues?state=open')) return response([]);
    throw new Error('Dry-run must not post issues.');
  },
  now
});
assert.equal(dryResult.mode, 'dry_run');
assert.equal(dryResult.created.length, 1);
assert.deepEqual(dryCalls, ['GET', 'GET', 'GET', 'GET', 'GET', 'GET']);

let nonMainFetches = 0;
const nonMain = await runSentinel({
  env: { ...env, GITHUB_REF_NAME: 'feature/unsafe' },
  fetchImpl: async () => { nonMainFetches++; return response({}); },
  now
});
assert.equal(nonMain.skipped, true);
assert.equal(nonMain.reason, 'non_main_ref');
assert.equal(nonMainFetches, 0);

await assert.rejects(
  () => runSentinel({ env: { GITHUB_REPOSITORY: 'judaro26/effdesk' }, fetchImpl: fakeFetch, now }),
  /GITHUB_TOKEN is required/
);
await assert.rejects(
  () => runSentinel({ env: { ...env, GITHUB_REPOSITORY: 'bad/repo/extra' }, fetchImpl: fakeFetch, now }),
  /GITHUB_REPOSITORY/
);
await assert.rejects(
  () => runSentinel({ env, fetchImpl: async () => response({ error: 'denied' }, 403), now }),
  /HTTP 403/
);

console.log('EffDesk Sentinel policy and runner tests passed.');
