import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SENTINEL_WATCHDOG_DEFAULTS,
  inspectSentinelSchedule,
  createSentinelWatchdogIssue,
  runSentinelWatchdog
} from './run-sentinel-watchdog.js';

const now = Date.parse('2027-01-01T12:00:00.000Z');
const run = (overrides = {}) => ({
  id: 12345,
  name: 'EffDesk Sentinel',
  event: 'schedule',
  status: 'completed',
  conclusion: 'success',
  head_branch: 'main',
  created_at: '2027-01-01T11:17:00.000Z',
  updated_at: '2027-01-01T11:17:08.000Z',
  ...overrides
});
const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(payload)
});
const env = {
  GITHUB_TOKEN: 'test-only-token',
  GITHUB_REPOSITORY: 'judaro26/effdesk',
  GITHUB_REF_NAME: 'main'
};

assert.equal(SENTINEL_WATCHDOG_DEFAULTS.successMaxAgeMs, 6.5 * 60 * 60 * 1000);
assert.equal(SENTINEL_WATCHDOG_DEFAULTS.runningMaxAgeMs, 45 * 60 * 1000);

const healthy = inspectSentinelSchedule([run()], { now });
assert.equal(healthy.ok, true);
assert.equal(healthy.pending, false);
assert.equal(healthy.finding, null);

const overdue = inspectSentinelSchedule([
  run({ created_at: '2027-01-01T05:00:00.000Z', updated_at: '2027-01-01T05:00:08.000Z' })
], { now });
assert.equal(overdue.ok, false);
assert.equal(overdue.finding.reason, 'schedule_overdue');
assert.match(overdue.finding.fingerprint, /^[a-f0-9]{64}$/);

const failed = inspectSentinelSchedule([
  run({ id: 12346, conclusion: 'failure', created_at: '2027-01-01T11:17:00.000Z', updated_at: '2027-01-01T11:20:00.000Z' })
], { now });
assert.equal(failed.finding.reason, 'latest_run_failure');

const running = inspectSentinelSchedule([
  run({ id: 12347, status: 'in_progress', conclusion: null, created_at: '2027-01-01T11:30:00.000Z', updated_at: '2027-01-01T11:30:00.000Z' })
], { now });
assert.equal(running.ok, true);
assert.equal(running.pending, true);

const stuck = inspectSentinelSchedule([
  run({ id: 12348, status: 'in_progress', conclusion: null, created_at: '2027-01-01T11:00:00.000Z', updated_at: '2027-01-01T11:00:00.000Z' })
], { now });
assert.equal(stuck.finding.reason, 'run_stuck');

const none = inspectSentinelSchedule([], { now });
assert.equal(none.finding.reason, 'no_scheduled_runs');
const manualOnly = inspectSentinelSchedule([
  run({ event: 'workflow_dispatch' })
], { now });
assert.equal(manualOnly.finding.reason, 'no_scheduled_runs');
const otherBranchOnly = inspectSentinelSchedule([
  run({ head_branch: 'feature/test' })
], { now });
assert.equal(otherBranchOnly.finding.reason, 'no_scheduled_runs');

const watchdogIssue = createSentinelWatchdogIssue(failed.finding);
assert.ok(watchdogIssue.title.includes('Sentinel Watchdog'));
assert.ok(watchdogIssue.body.includes('<!-- effdesk-sentinel-watchdog:' + failed.finding.fingerprint + ' -->'));
assert.ok(watchdogIssue.body.includes('https://github.com/judaro26/effdesk/actions/runs/12346'));
assert.ok(watchdogIssue.body.includes('\n## Scope and safety'));

const workflowSource = readFileSync(new URL('../.github/workflows/effdesk-sentinel-watchdog.yml', import.meta.url), 'utf8');
const securitySource = readFileSync(new URL('../.github/workflows/security-regression.yml', import.meta.url), 'utf8');
const runnerSource = readFileSync(new URL('./run-sentinel-watchdog.js', import.meta.url), 'utf8');
assert.ok(workflowSource.includes("cron: '47 * * * *'"));
assert.ok(workflowSource.includes('actions: read'));
assert.ok(workflowSource.includes('contents: read'));
assert.ok(workflowSource.includes('issues: write'));
assert.ok(workflowSource.includes('default: true'));
assert.ok(!workflowSource.includes('actions: write'));
assert.ok(!workflowSource.includes('contents: write'));
assert.ok(!workflowSource.includes('pull-requests: write'));
assert.ok(!runnerSource.includes('DATABASE_URL'));
assert.ok(!runnerSource.includes('NETLIFY_AUTH_TOKEN'));
assert.ok(!runnerSource.includes('GRAFANA_CLOUD_API_KEY'));
assert.ok(securitySource.includes('node scripts/test-sentinel-watchdog.js'));

const calls = [];
const failingFetch = async (url, options = {}) => {
  calls.push({ url, options });
  if (url.includes('/actions/workflows/effdesk-sentinel.yml/runs?')) {
    return response({ workflow_runs: [
      run({ id: 12346, conclusion: 'failure', updated_at: '2027-01-01T11:20:00.000Z' })
    ] });
  }
  if (url.includes('/issues?state=open')) return response([]);
  if (url.endsWith('/issues') && options.method === 'POST') {
    return response({ number: 777, html_url: 'https://github.com/judaro26/effdesk/issues/777' }, 201);
  }
  throw new Error('Unexpected fake GitHub API request: ' + url);
};
const created = await runSentinelWatchdog({ env, fetchImpl: failingFetch, now });
assert.equal(created.status, 'alert_created');
assert.equal(created.created[0].number, 777);
assert.equal(calls.length, 3);
assert.ok(calls.every(call => call.options.headers.authorization === 'Bearer test-only-token'));

const dryCalls = [];
const dryRun = await runSentinelWatchdog({
  env: { ...env, SENTINEL_WATCHDOG_DRY_RUN: 'true' },
  fetchImpl: async (url, options = {}) => {
    dryCalls.push({ url, options });
    if (url.includes('/actions/workflows/effdesk-sentinel.yml/runs?')) {
      return response({ workflow_runs: [run({ conclusion: 'timed_out' })] });
    }
    if (url.includes('/issues?state=open')) return response([]);
    throw new Error('Dry-run must not create GitHub issues.');
  },
  now
});
assert.equal(dryRun.mode, 'dry_run');
assert.equal(dryRun.created[0].dryRun, true);
assert.ok(dryCalls.every(call => call.options.method !== 'POST'));

const duplicateFingerprint = failed.finding.fingerprint;
const duplicate = await runSentinelWatchdog({
  env,
  fetchImpl: async url => {
    if (url.includes('/actions/workflows/effdesk-sentinel.yml/runs?')) {
      return response({ workflow_runs: [
        run({ id: 12346, conclusion: 'failure', updated_at: '2027-01-01T11:20:00.000Z' })
      ] });
    }
    if (url.includes('/issues?state=open')) {
      const item = createSentinelWatchdogIssue(failed.finding);
      assert.ok(item.body.includes(duplicateFingerprint));
      return response([{ body: item.body }]);
    }
    throw new Error('Unexpected duplicate-check request.');
  },
  now
});
assert.equal(duplicate.status, 'alert_already_open');
assert.equal(duplicate.duplicateCount, 1);
assert.equal(duplicate.created.length, 0);

const healthyCalls = [];
const healthyRun = await runSentinelWatchdog({
  env,
  fetchImpl: async (url, options = {}) => {
    healthyCalls.push({ url, options });
    if (url.includes('/actions/workflows/effdesk-sentinel.yml/runs?')) return response({ workflow_runs: [run()] });
    throw new Error('Healthy monitor must not query issues or create a report.');
  },
  now
});
assert.equal(healthyRun.status, 'healthy');
assert.equal(healthyRun.failureCount, 0);
assert.equal(healthyCalls.length, 1);

let nonMainCalls = 0;
const nonMain = await runSentinelWatchdog({
  env: { ...env, GITHUB_REF_NAME: 'feature/test' },
  fetchImpl: async () => { nonMainCalls++; return response({}); },
  now
});
assert.equal(nonMain.skipped, true);
assert.equal(nonMain.reason, 'non_main_ref');
assert.equal(nonMainCalls, 0);

await assert.rejects(
  () => runSentinelWatchdog({ env: { ...env, GITHUB_TOKEN: '' }, fetchImpl: failingFetch, now }),
  /GITHUB_TOKEN is required/
);
await assert.rejects(
  () => runSentinelWatchdog({ env: { ...env, GITHUB_REPOSITORY: 'other/repo' }, fetchImpl: failingFetch, now }),
  /restricted/
);
await assert.rejects(
  () => runSentinelWatchdog({ env, fetchImpl: async () => response({ incomplete: true }), now }),
  /incomplete Sentinel workflow-run response/
);
await assert.rejects(
  () => inspectSentinelSchedule([run({ status: 'unexpected' })], { now }),
  /incomplete Sentinel workflow-run metadata/
);

console.log('EffDesk Sentinel Watchdog tests passed.');
