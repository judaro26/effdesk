// Deterministic, metadata-only incident investigation packets for EffDesk Sentinel.
// This prepares bounded evidence for a future gated Investigator; it never invokes AI.
import { createHash } from 'node:crypto';

const HEX_SHA = /^[a-f0-9]{7,64}$/i;
const FINGERPRINT = /^[a-f0-9]{64}$/;
const MAX_SIGNALS = 10;
const SAFE_NETLIFY = /^https:\/\/app\.netlify\.com\/sites\/[a-z0-9-]+\/deploys\/[a-z0-9-]+$/i;
const SAFE_ACTIONS = /^https:\/\/github\.com\/judaro26\/effdesk\/actions\/runs\/\d+$/;

const text = (value, max = 120) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const hash = value => createHash('sha256').update(value).digest('hex');

function projectSignal(signal) {
  if (!signal || typeof signal !== 'object' || !FINGERPRINT.test(String(signal.fingerprint || ''))) return null;

  if (signal.kind === 'workflow') {
    const runUrl = String(signal.runUrl || '');
    if (!SAFE_ACTIONS.test(runUrl) || !HEX_SHA.test(String(signal.headSha || ''))) return null;
    const runId = Number(signal.runId);
    const workflowId = Number(signal.workflowId);
    if (!Number.isSafeInteger(runId) || runId < 1 || !Number.isSafeInteger(workflowId) || workflowId < 1) return null;
    return {
      kind: 'workflow_failure',
      fingerprint: signal.fingerprint,
      evidence: {
        workflowName: text(signal.workflowName, 100),
        workflowId,
        runId,
        conclusion: text(signal.conclusion, 32),
        branch: 'main',
        event: text(signal.event, 40),
        commit: String(signal.headSha).toLowerCase(),
        completedAt: text(signal.finishedAt, 40),
        runUrl,
        jobEvidence: signal.jobEvidence && signal.jobEvidence.ok === true ? {
          status: 'available',
          classification: text(signal.jobEvidence.classification, 60),
          jobs: (Array.isArray(signal.jobEvidence.jobs) ? signal.jobEvidence.jobs : []).slice(0, 20).map(job => ({
            id: Number(job.id), name: text(job.name, 100), conclusion: text(job.conclusion, 32), status: text(job.status, 32)
          })).filter(job => Number.isSafeInteger(job.id) && job.id > 0),
          failedJobs: (Array.isArray(signal.jobEvidence.failedJobs) ? signal.jobEvidence.failedJobs : []).slice(0, 20).map(job => ({
            id: Number(job.id), name: text(job.name, 100), conclusion: text(job.conclusion, 32)
          })).filter(job => Number.isSafeInteger(job.id) && job.id > 0),
          failedSteps: (Array.isArray(signal.jobEvidence.failedSteps) ? signal.jobEvidence.failedSteps : []).slice(0, 30).map(step => ({
            job: text(step.job, 100), name: text(step.name, 100), number: Number(step.number), conclusion: text(step.conclusion, 32)
          })).filter(step => Number.isInteger(step.number) && step.number > 0)
        } : { status: 'unavailable', classification: 'metadata_unavailable', jobs: [], failedJobs: [], failedSteps: [] }
      }
    };
  }

  if (signal.kind === 'netlify' || signal.kind === 'netlify_pr_preview') {
    const targetUrl = String(signal.targetUrl || '');
    if (!SAFE_NETLIFY.test(targetUrl) || !HEX_SHA.test(String(signal.headSha || ''))) return null;
    const pr = signal.pullRequestNumber == null ? null : Number(signal.pullRequestNumber);
    if (pr !== null && (!Number.isSafeInteger(pr) || pr < 1)) return null;
    return {
      kind: signal.kind === 'netlify_pr_preview' ? 'netlify_preview_failure' : 'netlify_deployment_failure',
      fingerprint: signal.fingerprint,
      evidence: {
        context: text(signal.context, 100),
        state: text(signal.state, 24),
        commit: String(signal.headSha).toLowerCase(),
        pullRequestNumber: pr,
        targetUrl
      }
    };
  }

  if (signal.kind === 'application_health') {
    if (signal.endpoint !== 'https://app.effdesk.com/api/liveness') return null;
    const status = signal.status == null ? null : Number(signal.status);
    const latencyMs = Number(signal.latencyMs);
    if (status !== null && (!Number.isInteger(status) || status < 100 || status > 599)) return null;
    if (!Number.isFinite(latencyMs) || latencyMs < 0 || latencyMs > 60000) return null;
    return {
      kind: 'application_liveness_failure',
      fingerprint: signal.fingerprint,
      evidence: {
        endpoint: signal.endpoint,
        reason: text(signal.reason, 40),
        status,
        latencyMs: Math.round(latencyMs)
      }
    };
  }

  return null;
}

const QUESTIONS = Object.freeze({
  workflow_failure: [
    'Which workflow job and step failed, based on the linked run evidence?',
    'Does the failure indicate a code regression, test instability, or runner/infrastructure issue?',
    'What is the smallest reproducible validation needed before proposing a fix?'
  ],
  netlify_deployment_failure: [
    'Does the deployment status indicate a build, deploy, or provider-side failure?',
    'Is the failure isolated to this commit or repeated across recent deployments?',
    'What safe evidence should a human inspect before changing code or deployment settings?'
  ],
  netlify_preview_failure: [
    'Is the preview failure specific to this pull request or shared infrastructure?',
    'Does the linked deployment status align with the pull request head commit?',
    'What validation is required before the pull request can be considered healthy?'
  ],
  application_liveness_failure: [
    'Is the public process-liveness endpoint unavailable, invalid, or slower than its threshold?',
    'Do independent GitHub deployment signals corroborate the liveness finding?',
    'What non-invasive checks should an operator perform before considering remediation?'
  ]
});

export function buildSentinelInvestigationPackets(signals, { maxPackets = 5 } = {}) {
  const limit = Number.isInteger(maxPackets) && maxPackets >= 1 && maxPackets <= 10 ? maxPackets : 5;
  if (!Array.isArray(signals)) return { ok: false, status: 422, error: 'Sentinel signals must be an array.' };
  const unique = new Map();
  for (const signal of signals.slice(0, 100)) {
    const projected = projectSignal(signal);
    if (projected && !unique.has(projected.fingerprint)) unique.set(projected.fingerprint, projected);
  }
  const groups = new Map();
  for (const item of unique.values()) {
    const existing = groups.get(item.kind) || [];
    existing.push(item);
    groups.set(item.kind, existing);
  }
  const packets = [...groups.entries()].map(([kind, items]) => {
    const fingerprints = items.map(item => item.fingerprint).sort();
    return Object.freeze({
      packetId: hash('effdesk-sentinel-investigator-v1:' + kind + ':' + fingerprints.join(':')),
      signalType: kind,
      signalCount: items.length,
      evidence: Object.freeze(items.slice(0, 10).map(item => Object.freeze(item.evidence))),
      investigationQuestions: QUESTIONS[kind],
      mode: 'evidence_packet_only',
      inferenceEnabled: false,
      customerDataIncluded: false,
      productionAccess: false,
      databaseAccess: false,
      actionsTaken: Object.freeze([]),
      humanApprovalRequired: true
    });
  }).slice(0, limit);
  return {
    ok: true,
    mode: 'metadata_only',
    inputCount: signals.length,
    acceptedSignalCount: unique.size,
    rejectedSignalCount: Math.max(0, signals.length - unique.size),
    packetCount: packets.length,
    packets
  };
}
