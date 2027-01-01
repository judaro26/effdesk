// Deterministic watchdog for the scheduled EffDesk Sentinel workflow.
// Uses GitHub Actions run metadata only. No application, database, logs, or AI access.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const SENTINEL_WATCHDOG_DEFAULTS = Object.freeze({
  successMaxAgeMs: 6.5 * 60 * 60 * 1000,
  runningMaxAgeMs: 45 * 60 * 1000
});

const REPOSITORY = 'judaro26/effdesk';
const WORKFLOW_FILE = 'effdesk-sentinel.yml';
const API_VERSION = '2022-11-28';
const MAX_RESPONSE_BYTES = 2_000_000;
const ACTIVE_STATUSES = new Set(['queued', 'in_progress', 'requested', 'waiting', 'pending']);

function parseTimestamp(value) {
  const timestamp = Date.parse(value || '');
  return Number.isFinite(timestamp) ? timestamp : NaN;
}

function makeFinding(reason, latestRun, ageMs) {
  const runId = latestRun ? String(latestRun.id) : 'none';
  const state = latestRun ? latestRun.status + ':' + String(latestRun.conclusion || 'none') : 'none';
  const fingerprint = createHash('sha256')
    .update(['effdesk-sentinel-watchdog-v1', reason, runId, state].join(':'))
    .digest('hex');
  return Object.freeze({
    reason,
    fingerprint,
    latestRun,
    ageMs: Number.isFinite(ageMs) ? Math.max(0, ageMs) : null
  });
}

function safeRun(run, now) {
  if (!run || typeof run !== 'object' || Array.isArray(run)) {
    throw new Error('GitHub returned invalid Sentinel workflow-run metadata.');
  }
  if (String(run.event || '') !== 'schedule' || String(run.head_branch || '') !== 'main') return null;

  const id = Number(run.id);
  const createdAtMs = parseTimestamp(run.created_at);
  const status = String(run.status || '');
  const conclusion = run.conclusion == null ? null : String(run.conclusion);
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(createdAtMs) ||
      createdAtMs > now + 5 * 60 * 1000 ||
      (!ACTIVE_STATUSES.has(status) && status !== 'completed') ||
      (status === 'completed' && conclusion !== null && !/^[a-z_]{1,32}$/.test(conclusion))) {
    throw new Error('GitHub returned incomplete Sentinel workflow-run metadata.');
  }

  const updatedAtMs = parseTimestamp(run.updated_at || run.completed_at || run.created_at);
  if (!Number.isFinite(updatedAtMs) || updatedAtMs > now + 5 * 60 * 1000) {
    throw new Error('GitHub returned an invalid Sentinel workflow-run timestamp.');
  }

  return Object.freeze({
    id,
    status,
    conclusion,
    createdAt: new Date(createdAtMs).toISOString(),
    updatedAt: new Date(updatedAtMs).toISOString(),
    createdAtMs,
    updatedAtMs,
    url: 'https://github.com/' + REPOSITORY + '/actions/runs/' + id
  });
}

export function inspectSentinelSchedule(runs, {
  now = Date.now(),
  successMaxAgeMs = SENTINEL_WATCHDOG_DEFAULTS.successMaxAgeMs,
  runningMaxAgeMs = SENTINEL_WATCHDOG_DEFAULTS.runningMaxAgeMs
} = {}) {
  if (!Array.isArray(runs) || runs.length > 100) {
    throw new Error('GitHub returned an incomplete Sentinel workflow-run list.');
  }
  const normalized = runs.map(run => safeRun(run, now)).filter(Boolean)
    .sort((left, right) => right.createdAtMs - left.createdAtMs || right.id - left.id);
  const latest = normalized[0] || null;

  if (!latest) {
    const finding = makeFinding('no_scheduled_runs', null, null);
    return Object.freeze({ ok: false, pending: false, latestRun: null, ageMs: null, finding });
  }

  if (ACTIVE_STATUSES.has(latest.status)) {
    const ageMs = Math.max(0, now - latest.createdAtMs);
    if (ageMs > runningMaxAgeMs) {
      const finding = makeFinding('run_stuck', latest, ageMs);
      return Object.freeze({ ok: false, pending: false, latestRun: latest, ageMs, finding });
    }
    return Object.freeze({ ok: true, pending: true, latestRun: latest, ageMs, finding: null });
  }

  const ageMs = Math.max(0, now - latest.updatedAtMs);
  if (latest.conclusion !== 'success') {
    const reason = latest.conclusion ? 'latest_run_' + latest.conclusion : 'latest_run_without_conclusion';
    const finding = makeFinding(reason, latest, ageMs);
    return Object.freeze({ ok: false, pending: false, latestRun: latest, ageMs, finding });
  }
  if (ageMs > successMaxAgeMs) {
    const finding = makeFinding('schedule_overdue', latest, ageMs);
    return Object.freeze({ ok: false, pending: false, latestRun: latest, ageMs, finding });
  }
  return Object.freeze({ ok: true, pending: false, latestRun: latest, ageMs, finding: null });
}

export function createSentinelWatchdogIssue(finding) {
  if (!finding || !/^[a-f0-9]{64}$/.test(String(finding.fingerprint || ''))) {
    throw new Error('A valid Sentinel Watchdog fingerprint is required.');
  }
  const reason = String(finding.reason || 'unknown').replace(/[^a-z0-9_]/gi, '').slice(0, 48) || 'unknown';
  const latest = finding.latestRun || null;
  const runAgeMinutes = Number.isFinite(finding.ageMs) ? Math.floor(finding.ageMs / 60000) : null;
  const body = [
    '<!-- effdesk-sentinel-watchdog:' + finding.fingerprint + ' -->',
    '## Automated Sentinel self-monitoring alert',
    '',
    'The Sentinel Watchdog detected that the scheduled EffDesk Sentinel monitor is not completing successfully on time.',
    '',
    '| Field | Value |',
    '|---|---|',
    '| Signal | ' + reason + ' |',
    '| Latest scheduled run | ' + (latest ? '#' + latest.id : 'No scheduled run found') + ' |',
    '| Run status | ' + (latest ? latest.status : 'unavailable') + ' |',
    '| Run conclusion | ' + (latest ? String(latest.conclusion || 'not completed') : 'unavailable') + ' |',
    '| Time since latest run update | ' + (runAgeMinutes === null ? 'unavailable' : runAgeMinutes + ' minutes') + ' |',
    ...(latest ? ['| Actions run | [Open scheduled Sentinel run](' + latest.url + ') |'] : []),
    '',
    '## Scope and safety',
    '',
    '- Deterministic GitHub Actions metadata check; no AI inference.',
    '- Reads only scheduled run metadata for the fixed EffDesk Sentinel workflow on main.',
    '- Does not read workflow logs, application logs, customer data, tenant records, secrets, or database contents.',
    '- Can create this report issue only; it cannot change workflows, code, permissions, or deployments.',
    '',
    'Review the scheduled monitor and GitHub Actions availability. Close this report after confirming a subsequent scheduled Sentinel run completed successfully.'
  ].join('\n');
  return {
    title: '[Sentinel Watchdog] Scheduled monitor needs attention',
    body
  };
}

async function githubJson(fetchImpl, url, token, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        accept: 'application/vnd.github+json',
        authorization: 'Bearer ' + token,
        'x-github-api-version': API_VERSION,
        'user-agent': 'EffDesk-Sentinel-Watchdog/1.0.0',
        ...(body ? { 'content-type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error('GitHub API could not be reached; Sentinel Watchdog stopped safely.');
  }
  let raw;
  try { raw = await response.text(); } catch {
    throw new Error('GitHub API response could not be read; Sentinel Watchdog stopped safely.');
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) {
    throw new Error('GitHub API response exceeded the Watchdog safety limit.');
  }
  if (!response.ok) {
    throw new Error('GitHub API request failed with HTTP ' + response.status + '; Sentinel Watchdog stopped safely.');
  }
  try { return raw ? JSON.parse(raw) : {}; } catch {
    throw new Error('GitHub API returned invalid JSON; Sentinel Watchdog stopped safely.');
  }
}

export async function runSentinelWatchdog({ env = process.env, fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  if (String(env.SENTINEL_WATCHDOG_ENABLED ?? 'true').trim().toLowerCase() === 'false') {
    return { ok: true, skipped: true, reason: 'disabled_by_environment' };
  }
  if (env.GITHUB_REF_NAME && env.GITHUB_REF_NAME !== 'main') {
    return { ok: true, skipped: true, reason: 'non_main_ref' };
  }
  if (typeof fetchImpl !== 'function') throw new Error('Sentinel Watchdog requires a fetch implementation.');
  const token = String(env.GITHUB_TOKEN || '').trim();
  if (!token) throw new Error('GITHUB_TOKEN is required; Sentinel Watchdog did not run.');
  const repository = String(env.GITHUB_REPOSITORY || '');
  if (repository !== REPOSITORY) throw new Error('Sentinel Watchdog is restricted to ' + REPOSITORY + '.');
  const dryRun = String(env.SENTINEL_WATCHDOG_DRY_RUN ?? 'false').trim().toLowerCase() === 'true';
  const base = 'https://api.github.com/repos/' + REPOSITORY;
  const runsData = await githubJson(
    fetchImpl,
    base + '/actions/workflows/' + WORKFLOW_FILE + '/runs?branch=main&event=schedule&per_page=20',
    token
  );
  if (!runsData || !Array.isArray(runsData.workflow_runs)) {
    throw new Error('GitHub returned an incomplete Sentinel workflow-run response.');
  }
  const report = inspectSentinelSchedule(runsData.workflow_runs, { now });
  if (!report.finding) {
    return {
      ok: true,
      skipped: false,
      mode: dryRun ? 'dry_run' : 'report_only',
      status: report.pending ? 'run_in_progress' : 'healthy',
      latestRunId: report.latestRun?.id ?? null,
      ageMinutes: report.ageMs === null ? null : Math.floor(report.ageMs / 60000),
      failureCount: 0,
      duplicateCount: 0,
      newFindingCount: 0,
      created: []
    };
  }

  const issuesData = await githubJson(
    fetchImpl,
    base + '/issues?state=open&per_page=100&sort=updated&direction=desc',
    token
  );
  if (!Array.isArray(issuesData)) {
    throw new Error('GitHub returned an incomplete open-issues response.');
  }
  if (issuesData.length === 100) {
    throw new Error('Open issue list reached its page limit; Watchdog stopped to avoid duplicate reporting.');
  }
  const marker = '<!-- effdesk-sentinel-watchdog:' + report.finding.fingerprint + ' -->';
  const duplicate = issuesData.some(issue =>
    issue && !issue.pull_request && typeof issue.body === 'string' && issue.body.includes(marker)
  );
  const created = [];
  if (duplicate) {
    return {
      ok: true,
      skipped: false,
      mode: dryRun ? 'dry_run' : 'report_only',
      status: 'alert_already_open',
      latestRunId: report.latestRun?.id ?? null,
      ageMinutes: report.ageMs === null ? null : Math.floor(report.ageMs / 60000),
      failureCount: 1,
      duplicateCount: 1,
      newFindingCount: 0,
      created
    };
  }

  const issue = createSentinelWatchdogIssue(report.finding);
  if (dryRun) {
    created.push({ dryRun: true, title: issue.title, fingerprint: report.finding.fingerprint });
  } else {
    const result = await githubJson(fetchImpl, base + '/issues', token, { method: 'POST', body: issue });
    if (!Number.isSafeInteger(Number(result.number)) || typeof result.html_url !== 'string') {
      throw new Error('GitHub accepted a Watchdog issue request but returned incomplete issue metadata; review before retrying.');
    }
    created.push({ number: Number(result.number), url: result.html_url, title: issue.title, fingerprint: report.finding.fingerprint });
  }
  return {
    ok: true,
    skipped: false,
    mode: dryRun ? 'dry_run' : 'report_only',
    status: 'alert_created',
    latestRunId: report.latestRun?.id ?? null,
    ageMinutes: report.ageMs === null ? null : Math.floor(report.ageMs / 60000),
    failureCount: 1,
    duplicateCount: 0,
    newFindingCount: 1,
    created
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runSentinelWatchdog();
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('EffDesk Sentinel Watchdog stopped safely: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
