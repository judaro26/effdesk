// src/sentinel-deployments.js: read-only Netlify deployment signals surfaced by GitHub commit statuses.
import { createHash } from 'node:crypto';

function clean(value, max = 120) {
  return String(value ?? 'unknown').replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) || 'unknown';
}

export function normalizeNetlifyStatus(status, { headSha, now = Date.now(), lookbackHours = 12 } = {}) {
  if (!status || typeof status !== 'object') return null;
  const context = clean(status.context, 120);
  if (!/^netlify\//i.test(context)) return null;
  const state = String(status.state || '').toLowerCase();
  if (!['failure', 'error'].includes(state)) return null;
  const created = Date.parse(status.created_at || '');
  if (!Number.isFinite(created) || created < now - lookbackHours * 3600000 || created > now + 300000) return null;
  const sha = String(headSha || '').toLowerCase();
  if (!/^[a-f0-9]{7,64}$/.test(sha)) return null;
  let targetUrl;
  try {
    const parsed = new URL(String(status.target_url || ''));
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'app.netlify.com' || !/^\/sites\/[a-z0-9-]+\/deploys\/[a-z0-9-]+/i.test(parsed.pathname)) return null;
    targetUrl = parsed.origin + parsed.pathname;
  } catch { return null; }
  const fingerprint = createHash('sha256').update(['effdesk-sentinel-netlify-v1', context.toLowerCase(), sha, state].join(':')).digest('hex');
  return Object.freeze({ context, state, headSha: sha, targetUrl, createdAt: new Date(created).toISOString(), fingerprint });
}

export function buildNetlifyDeploymentFindings(statuses = [], { headSha, now = Date.now(), lookbackHours = 12, openIssues = [] } = {}) {
  const known = new Set();
  for (const issue of openIssues) {
    if (!issue || issue.pull_request || typeof issue.body !== 'string') continue;
    for (const match of issue.body.matchAll(/<!-- effdesk-sentinel-netlify:([a-f0-9]{64}) -->/g)) known.add(match[1]);
  }
  const unique = new Map();
  for (const status of statuses) {
    const finding = normalizeNetlifyStatus(status, { headSha, now, lookbackHours });
    if (finding) unique.set(finding.fingerprint, finding);
  }
  const findings = [...unique.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return Object.freeze({ findings: Object.freeze(findings), selected: Object.freeze(findings.filter(item => !known.has(item.fingerprint))), duplicateCount: findings.filter(item => known.has(item.fingerprint)).length });
}


export function buildNetlifyPullRequestFindings(pullRequests = [], statusesByPullRequest = [], { now = Date.now(), lookbackHours = 12, openIssues = [], maxPullRequests = 25 } = {}) {
  const known = new Set();
  for (const issue of openIssues) {
    if (!issue || issue.pull_request || typeof issue.body !== 'string') continue;
    for (const match of issue.body.matchAll(/<!-- effdesk-sentinel-netlify:([a-f0-9]{64}) -->/g)) known.add(match[1]);
  }
  const validPrs = new Map();
  for (const pr of pullRequests.slice(0, maxPullRequests)) {
    const number = Number(pr?.number);
    const sha = String(pr?.head?.sha || '').toLowerCase();
    if (Number.isSafeInteger(number) && number > 0 && /^[a-f0-9]{7,64}$/.test(sha)) validPrs.set(sha, number);
  }
  const unique = new Map();
  for (const entry of statusesByPullRequest) {
    const sha = String(entry?.sha || '').toLowerCase();
    const number = validPrs.get(sha);
    if (!number || !Array.isArray(entry.statuses)) continue;
    for (const status of entry.statuses) {
      const finding = normalizeNetlifyStatus(status, { headSha: sha, now, lookbackHours });
      if (finding) unique.set(finding.fingerprint, Object.freeze({ ...finding, pullRequestNumber: number }));
    }
  }
  const findings = [...unique.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return Object.freeze({ findings: Object.freeze(findings), selected: Object.freeze(findings.filter(item => !known.has(item.fingerprint))), duplicateCount: findings.filter(item => known.has(item.fingerprint)).length, pullRequestsScanned: validPrs.size });
}

export function createNetlifyDeploymentIssue(finding) {
  if (!/^[a-f0-9]{64}$/.test(String(finding?.fingerprint || ''))) throw new Error('A valid deployment fingerprint is required.');
  const context = clean(finding.context, 120).replace(/[|]/g, '\\|');
  const body = [
    '<!-- effdesk-sentinel-netlify:' + finding.fingerprint + ' -->',
    '## Automated deployment-health signal',
    '',
    'EffDesk Sentinel detected a failed Netlify deployment status reported by GitHub for a monitored commit.' + (finding.pullRequestNumber ? ' This commit belongs to open PR #' + finding.pullRequestNumber + '.' : ' This is the current main commit.'),
    '',
    '| Field | Value |', '|---|---|',
    '| Provider context | ' + context + ' |',
    '| State | ' + clean(finding.state, 20) + ' |',
    '| Commit | ' + clean(finding.headSha, 64) + ' |',
    ...(finding.pullRequestNumber ? ['| Pull request | #' + finding.pullRequestNumber + ' |'] : []),
    '| Reported | ' + clean(finding.createdAt, 40) + ' |',
    '| Deployment details | [Open Netlify deployment](' + finding.targetUrl + ') |',
    '',
    '## Safety and recommended response',
    '',
    '- This is a deterministic status signal; no AI inference or Netlify API credential was used.',
    '- Sentinel reads only GitHub commit-status metadata. It does not access deploy logs, environment variables, build artifacts, or customer data.',
    '- Review the deployment in Netlify, identify whether the failure is transient or reproducible, and validate any fix with a new deployment.',
    '- Sentinel cannot retry, cancel, modify, or promote deployments.',
    '',
    '_Deduplicated by Netlify context, commit SHA, and failure state._'
  ].join('\n');
  return { title: '[Sentinel] Netlify deployment failed: ' + clean(finding.context, 90), body };
}
