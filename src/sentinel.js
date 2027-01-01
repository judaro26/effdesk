// src/sentinel.js: deterministic, metadata-only engineering health monitor.
// Version 1 watches GitHub Actions runs on main. It never reads workflow logs,
// repository source, customer data, production systems, or deployment secrets.
import { createHash } from 'node:crypto';

export const SENTINEL_VERSION = '1.0.0';
export const SENTINEL_DEFAULTS = Object.freeze({
  branch: 'main',
  lookbackHours: 12,
  maxNewIssues: 3,
  maxWorkflowRuns: 100
});

const FAILURE_CONCLUSIONS = new Set(['failure', 'timed_out', 'startup_failure', 'action_required']);
const HEX_SHA = /^[a-f0-9]{7,64}$/i;

function boundedInteger(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

export function getSentinelConfig(env = {}) {
  const enabled = String(env.SENTINEL_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
  const dryRun = String(env.SENTINEL_DRY_RUN ?? 'false').trim().toLowerCase() === 'true';
  return Object.freeze({
    enabled,
    dryRun,
    branch: SENTINEL_DEFAULTS.branch,
    lookbackHours: boundedInteger(env.SENTINEL_LOOKBACK_HOURS, SENTINEL_DEFAULTS.lookbackHours, 6, 72),
    maxNewIssues: boundedInteger(env.SENTINEL_MAX_NEW_ISSUES, SENTINEL_DEFAULTS.maxNewIssues, 1, 10),
    maxWorkflowRuns: SENTINEL_DEFAULTS.maxWorkflowRuns,
    aiEnabled: false,
    productionAccess: false,
    codeWriteAccess: false,
    mergeAccess: false,
    deploymentAccess: false
  });
}

function safeText(value, max = 120) {
  return String(value ?? 'unknown')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max) || 'unknown';
}

function parseTimestamp(value) {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function normalizeSentinelRun(run, { branch = 'main', now = Date.now(), lookbackHours = 12 } = {}) {
  if (!run || typeof run !== 'object') return null;
  const runId = Number(run.id);
  const workflowId = Number(run.workflow_id);
  const headSha = String(run.head_sha || '').toLowerCase();
  const runBranch = String(run.head_branch || run.branch || '');
  const conclusion = String(run.conclusion || '').toLowerCase();
  const finishedAt = parseTimestamp(run.updated_at || run.created_at);
  const startedAt = parseTimestamp(run.run_started_at || run.created_at);
  if (!Number.isSafeInteger(runId) || runId <= 0) return null;
  if (!Number.isSafeInteger(workflowId) || workflowId <= 0) return null;
  if (!HEX_SHA.test(headSha) || runBranch !== branch || !FAILURE_CONCLUSIONS.has(conclusion)) return null;
  if (String(run.status || '') !== 'completed' || !Number.isFinite(finishedAt)) return null;
  const earliest = now - lookbackHours * 60 * 60 * 1000;
  if (finishedAt < earliest || finishedAt > now + 5 * 60 * 1000) return null;
  const runUrl = String(run.html_url || '');
  let safeRunUrl = null;
  try {
    const parsed = new URL(runUrl);
    if (parsed.protocol === 'https:' && parsed.hostname === 'github.com' &&
        parsed.pathname.startsWith('/judaro26/effdesk/actions/runs/')) safeRunUrl = parsed.toString();
  } catch { }
  if (!safeRunUrl) return null;
  const workflowName = safeText(run.name || run.display_title || ('Workflow ' + workflowId), 100);
  const event = safeText(run.event || 'unknown', 40);
  const fingerprint = createHash('sha256')
    .update(['effdesk-sentinel-v1', workflowId, headSha, conclusion].join(':'))
    .digest('hex');
  return Object.freeze({
    runId, workflowId, workflowName, branch: runBranch, headSha, conclusion,
    event, runUrl: safeRunUrl,
    startedAt: Number.isFinite(startedAt) ? new Date(startedAt).toISOString() : null,
    finishedAt: new Date(finishedAt).toISOString(),
    fingerprint
  });
}

export function buildSentinelReport({ runs = [], openIssues = [], now = Date.now(), lookbackHours = 12, maxNewIssues = 3, branch = 'main' } = {}) {
  const normalized = runs
    .map(run => normalizeSentinelRun(run, { branch, now, lookbackHours }))
    .filter(Boolean)
    .filter(run => run.workflowName !== 'EffDesk Sentinel');
  const unique = new Map();
  for (const run of normalized) {
    const previous = unique.get(run.fingerprint);
    if (!previous || Date.parse(run.finishedAt) > Date.parse(previous.finishedAt)) unique.set(run.fingerprint, run);
  }
  const findings = [...unique.values()].sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
  const known = new Set();
  for (const issue of openIssues) {
    if (!issue || issue.pull_request || typeof issue.body !== 'string') continue;
    const matches = issue.body.matchAll(/<!-- effdesk-sentinel:([a-f0-9]{64}) -->/g);
    for (const match of matches) known.add(match[1]);
  }
  const duplicates = findings.filter(item => known.has(item.fingerprint));
  const pending = findings.filter(item => !known.has(item.fingerprint));
  const selected = pending.slice(0, maxNewIssues);
  return Object.freeze({
    version: SENTINEL_VERSION,
    branch,
    lookbackHours,
    scannedRuns: runs.length,
    failureCount: findings.length,
    duplicateCount: duplicates.length,
    newFindingCount: pending.length,
    selectedCount: selected.length,
    deferredCount: Math.max(0, pending.length - selected.length),
    findings: Object.freeze(findings),
    selected: Object.freeze(selected)
  });
}

export function createSentinelIssue(finding) {
  const fingerprint = String(finding?.fingerprint || '');
  if (!/^[a-f0-9]{64}$/.test(fingerprint)) throw new Error('A valid Sentinel fingerprint is required.');
  const workflowName = safeText(finding.workflowName, 100);
  const title = '[Sentinel] Workflow failure: ' + workflowName;
  const body = [
    '<!-- effdesk-sentinel:' + fingerprint + ' -->',
    '## Automated engineering signal',
    '',
    'EffDesk Sentinel detected a completed failing GitHub Actions run on the protected monitoring branch.',
    '',
    '| Field | Value |',
    '|---|---|',
    '| Workflow | ' + workflowName.replace(/[|]/g, '\\|') + ' |',
    '| Conclusion | ' + safeText(finding.conclusion, 32) + ' |',
    '| Branch | `main` |',
    '| Event | ' + safeText(finding.event, 40) + ' |',
    '| Run ID | ' + Number(finding.runId) + ' |',
    '| Commit | `' + safeText(finding.headSha, 64) + '` |',
    '| Completed | ' + safeText(finding.finishedAt, 40) + ' |',
    '| Run | [Open GitHub Actions run](' + finding.runUrl + ') |',
    '',
    '## Scope and safety',
    '',
    '- This report was generated deterministically; **no AI inference was used**.',
    '- It contains GitHub Actions run metadata only. Sentinel does not download workflow logs or inspect source diffs.',
    '- No customer data, tenant records, production secrets, or database contents are included.',
    '- Sentinel cannot modify code, close issues, merge pull requests, or deploy software.',
    '',
    '## Recommended engineering response',
    '',
    '1. Review the linked workflow run and identify the failing job and step.',
    '2. Determine whether the failure is a product regression, infrastructure issue, or transient runner failure.',
    '3. Reproduce the failure before proposing a fix.',
    '4. If code changes are needed, create a reviewed pull request with a regression test.',
    '',
    '_This issue is deduplicated by workflow ID, commit SHA, and failure conclusion. Close it after the underlying failure has been investigated or resolved._'
  ].join('\n');
  return { title, body };
}
