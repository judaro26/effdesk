// scripts/run-sentinel.js: scheduled, metadata-only GitHub Actions monitor.
// Requires only the job-scoped GITHUB_TOKEN. It never reads logs or source code.
import { pathToFileURL } from 'node:url';
import { getSentinelConfig, buildSentinelReport, createSentinelIssue } from '../src/sentinel.js';
import { buildNetlifyDeploymentFindings, buildNetlifyPullRequestFindings, createNetlifyDeploymentIssue } from '../src/sentinel-deployments.js';
import { probeApplicationHealth, createApplicationHealthIssue } from '../src/sentinel-health.js';
import { buildSentinelInvestigationPackets } from '../src/sentinel-investigator.js';
import { diagnoseSentinelInvestigation } from '../src/sentinel-investigator-diagnosis.js';
import { renderSentinelInvestigationReview } from '../src/sentinel-investigator-review.js';
import { normalizeSentinelJobEvidence } from '../src/sentinel-job-evidence.js';

const MAX_RESPONSE_BYTES = 2_000_000;
const API_VERSION = '2022-11-28';

function parseRepository(value) {
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/.exec(String(value || ''));
  if (!match || match[1] === '.' || match[2] === '.' || match[1] === '..' || match[2] === '..') {
    throw new Error('GITHUB_REPOSITORY must use owner/repository format.');
  }
  return match[1] + '/' + match[2];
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
        'user-agent': 'EffDesk-Sentinel/1.0.0',
        ...(body ? { 'content-type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error('GitHub API could not be reached; Sentinel stopped without making further changes.');
  }
  let raw;
  try { raw = await response.text(); } catch {
    throw new Error('GitHub API response could not be read; Sentinel stopped safely.');
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) {
    throw new Error('GitHub API response exceeded the Sentinel safety limit.');
  }
  if (!response.ok) {
    throw new Error('GitHub API request failed with HTTP ' + response.status + '; Sentinel stopped safely.');
  }
  try { return raw ? JSON.parse(raw) : {}; } catch {
    throw new Error('GitHub API returned invalid JSON; Sentinel stopped safely.');
  }
}

export async function runSentinel({ env = process.env, fetchImpl = globalThis.fetch, now = Date.now() } = {}) {
  const config = getSentinelConfig(env);
  if (!config.enabled) return { ok: true, skipped: true, reason: 'disabled_by_environment' };
  if (env.GITHUB_REF_NAME && env.GITHUB_REF_NAME !== 'main') {
    return { ok: true, skipped: true, reason: 'non_main_ref' };
  }
  if (typeof fetchImpl !== 'function') throw new Error('Sentinel requires a fetch implementation.');
  const token = String(env.GITHUB_TOKEN || '').trim();
  if (!token) throw new Error('GITHUB_TOKEN is required; Sentinel did not run.');
  const repository = parseRepository(env.GITHUB_REPOSITORY);
  const base = 'https://api.github.com/repos/' + repository;
  const runData = await githubJson(fetchImpl, base + '/actions/runs?branch=' + encodeURIComponent(config.branch) + '&per_page=' + config.maxWorkflowRuns, token);
  const statusData = await githubJson(fetchImpl, base + '/commits/' + config.branch + '/status', token);
  const pullRequestData = await githubJson(fetchImpl, base + '/pulls?state=open&per_page=25&sort=updated&direction=desc', token);
  const openIssueData = await githubJson(fetchImpl, base + '/issues?state=open&per_page=100&sort=updated&direction=desc', token);
  if (!runData || !Array.isArray(runData.workflow_runs) || !statusData || !Array.isArray(statusData.statuses) || !/^[a-f0-9]{7,64}$/i.test(String(statusData.sha || '')) || !Array.isArray(pullRequestData) || !Array.isArray(openIssueData)) {
    throw new Error('GitHub API returned an incomplete monitoring response; Sentinel stopped without creating reports.');
  }
  const runs = runData.workflow_runs;
  const issues = openIssueData;
  const deploymentReport = buildNetlifyDeploymentFindings(statusData.statuses, { headSha: statusData.sha, now, lookbackHours: config.lookbackHours, openIssues: issues });
  const pullRequests = pullRequestData.slice(0, 25);
  const prStatusResults = await Promise.all(pullRequests.map(async pr => {
    const sha = String(pr?.head?.sha || '').toLowerCase();
    if (!/^[a-f0-9]{7,64}$/.test(sha)) return { sha: '', statuses: [] };
    const data = await githubJson(fetchImpl, base + '/commits/' + sha + '/status', token);
    if (!data || !Array.isArray(data.statuses) || String(data.sha || '').toLowerCase() !== sha) {
      throw new Error('GitHub returned incomplete pull-request deployment status metadata; Sentinel stopped safely.');
    }
    return { sha, statuses: data.statuses };
  }));
  const pullRequestDeploymentReport = buildNetlifyPullRequestFindings(pullRequests, prStatusResults, {
    now, lookbackHours: config.lookbackHours, openIssues: issues, maxPullRequests: 25
  });
  const applicationHealth = await probeApplicationHealth({ fetchImpl });
  const healthFingerprint = applicationHealth.finding?.fingerprint;
  const healthDuplicate = !!healthFingerprint && issues.some(issue => typeof issue?.body === 'string' && issue.body.includes('<!-- effdesk-sentinel-health:' + healthFingerprint + ' -->'));
  const healthSelected = applicationHealth.finding && !healthDuplicate ? [applicationHealth.finding] : [];
  const report = buildSentinelReport({
    runs, openIssues: issues, now, lookbackHours: config.lookbackHours,
    maxNewIssues: config.maxNewIssues, branch: config.branch
  });
  const created = [];
  const pending = [
    ...report.selected.map(finding => ({ finding, build: createSentinelIssue, kind: 'workflow' })),
    ...deploymentReport.selected.map(finding => ({ finding, build: createNetlifyDeploymentIssue, kind: 'netlify' })),
    ...pullRequestDeploymentReport.selected.map(finding => ({ finding, build: createNetlifyDeploymentIssue, kind: 'netlify_pr_preview' })),
    ...healthSelected.map(finding => ({ finding, build: createApplicationHealthIssue, kind: 'application_health' }))
  ].slice(0, config.maxNewIssues);
  const enrichedSignals = await Promise.all(pending.map(async item => {
    if (item.kind !== 'workflow') return { ...item.finding, kind: item.kind };
    const jobsData = await githubJson(fetchImpl,
      base + '/actions/runs/' + encodeURIComponent(item.finding.runId) + '/jobs?per_page=100', token);
    const jobEvidence = normalizeSentinelJobEvidence(jobsData);
    return { ...item.finding, kind: item.kind, jobEvidence };
  }));
  const investigationPackets = buildSentinelInvestigationPackets(enrichedSignals);
  const diagnosis = diagnoseSentinelInvestigation(investigationPackets.packets || []);
  const investigationReview = renderSentinelInvestigationReview(diagnosis, investigationPackets.packets || []);
  for (const item of pending) {
    const finding = item.finding;
    const issue = item.build(finding);
    if (config.dryRun) {
      created.push({ dryRun: true, kind: item.kind, title: issue.title, fingerprint: finding.fingerprint });
      continue;
    }
    const result = await githubJson(fetchImpl, base + '/issues', token, { method: 'POST', body: issue });
    if (!Number.isSafeInteger(Number(result.number)) || typeof result.html_url !== 'string') {
      throw new Error('GitHub accepted an issue request but returned an incomplete issue; review the repository before retrying.');
    }
    created.push({ number: Number(result.number), url: result.html_url, kind: item.kind, title: issue.title, fingerprint: finding.fingerprint });
  }
  return {
    ok: true,
    skipped: false,
    mode: config.dryRun ? 'dry_run' : 'report_only',
    repository,
    lookbackHours: config.lookbackHours,
    scannedRuns: runs.length,
    apiRunsTruncated: Number(runData.total_count) > runs.length &&
      runs.length >= config.maxWorkflowRuns &&
      runs.length > 0 &&
      Math.min(...runs.map(run => Date.parse(run.updated_at || run.created_at)).filter(Number.isFinite)) >
        now - config.lookbackHours * 60 * 60 * 1000,
    failureCount: report.failureCount,
    duplicateCount: report.duplicateCount,
    newFindingCount: report.newFindingCount,
    deploymentFailureCount: deploymentReport.findings.length,
    deploymentDuplicateCount: deploymentReport.duplicateCount,
    deploymentNewFindingCount: deploymentReport.selected.length,
    pullRequestsScanned: pullRequestDeploymentReport.pullRequestsScanned,
    pullRequestDeploymentFailureCount: pullRequestDeploymentReport.findings.length,
    pullRequestDeploymentNewFindingCount: pullRequestDeploymentReport.selected.length,
    applicationHealth: { ok: applicationHealth.ok, status: applicationHealth.status, latencyMs: applicationHealth.latencyMs, failureCount: applicationHealth.finding ? 1 : 0, duplicateCount: healthDuplicate ? 1 : 0, newFindingCount: healthSelected.length },
    investigationPackets: { mode: investigationPackets.mode, packetCount: investigationPackets.packetCount, signalCount: investigationPackets.acceptedSignalCount, inferenceEnabled: false },
    investigationDiagnosis: { mode: diagnosis.mode, incidentCount: diagnosis.incidentCount, hypothesisCount: diagnosis.hypothesisCount, rootCauseConfirmed: false, inferenceEnabled: false },
    investigationReview: { available: investigationReview.ok, format: investigationReview.format || null, characterCount: investigationReview.characterCount || 0, report: investigationReview.report || null },
    deferredCount: Math.max(0, report.newFindingCount + deploymentReport.selected.length + pullRequestDeploymentReport.selected.length + healthSelected.length - pending.length),
    created
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await runSentinel();
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('EffDesk Sentinel stopped safely: ' + (error?.message || 'Unknown error'));
    process.exitCode = 1;
  }
}
