import assert from 'node:assert/strict';
import {
  SENTINEL_DEFAULTS,
  getSentinelConfig,
  normalizeSentinelRun,
  buildSentinelReport,
  createSentinelIssue
} from '../src/sentinel.js';
import { runSentinel } from './run-sentinel.js';

const now = Date.parse('2027-01-01T12:00:00.000Z');
const baseRun = (overrides = {}) => ({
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
  html_url: 'https://github.com/judaro26/effdesk/actions/runs/12345',
  ...overrides
});
const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(payload)
});

assert.equal(SENTINEL_DEFAULTS.lookbackHours, 12);
assert.equal(getSentinelConfig({}).aiEnabled, false);
assert.equal(getSentinelConfig({}).productionAccess, false);
assert.equal(getSentinelConfig({}).codeWriteAccess, false);
assert.equal(getSentinelConfig({}).mergeAccess, false);
assert.equal(getSentinelConfig({}).deploymentAccess, false);
assert.equal(getSentinelConfig({ SENTINEL_ENABLED: 'false' }).enabled, false);
assert.equal(getSentinelConfig({ SENTINEL_DRY_RUN: 'true' }).dryRun, true);
assert.equal(getSentinelConfig({ SENTINEL_LOOKBACK_HOURS: '999' }).lookbackHours, 12);
assert.equal(getSentinelConfig({ SENTINEL_MAX_NEW_ISSUES: '0' }).maxNewIssues, 3);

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
  if (url.includes('/actions/runs?')) return response({ total_count: 1, workflow_runs: [baseRun()] });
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
assert.equal(runResult.created.length, 1);
assert.equal(runResult.created[0].number, 222);
assert.equal(apiCalls.length, 3);
assert.ok(apiCalls.every(call => call.headers.authorization === 'Bearer test-only-token'));

const dryCalls = [];
const dryResult = await runSentinel({
  env: { ...env, SENTINEL_DRY_RUN: 'true' },
  fetchImpl: async (url, options) => {
    dryCalls.push(options.method || 'GET');
    if (url.includes('/actions/runs?')) return response({ total_count: 1, workflow_runs: [baseRun()] });
    if (url.includes('/issues?state=open')) return response([]);
    throw new Error('Dry-run must not post issues.');
  },
  now
});
assert.equal(dryResult.mode, 'dry_run');
assert.equal(dryResult.created.length, 1);
assert.deepEqual(dryCalls, ['GET', 'GET']);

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
