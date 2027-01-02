// Deterministic diagnosis over sanitized Sentinel evidence packets.
// Hypotheses are correlation hints, never asserted root causes; no AI or actions.
import { createHash } from 'node:crypto';

const HASH = /^[a-f0-9]{64}$/;
const SHA = /^[a-f0-9]{7,64}$/i;
const SAFE_ACTIONS = /^https:\/\/github\.com\/judaro26\/effdesk\/actions\/runs\/\d+$/;
const SAFE_NETLIFY = /^https:\/\/app\.netlify\.com\/sites\/[a-z0-9-]+\/deploys\/[a-z0-9-]+$/i;
const LIMITS = Object.freeze({ packets: 10, evidencePerPacket: 10, incidents: 10, refsPerHypothesis: 20 });

const hash = value => createHash('sha256').update(value).digest('hex');
const clean = (value, max = 100) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function validEvidence(type, item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  if (type === 'workflow_failure') {
    return Number.isSafeInteger(item.runId) && item.runId > 0 &&
      Number.isSafeInteger(item.workflowId) && item.workflowId > 0 &&
      SHA.test(String(item.commit || '')) && SAFE_ACTIONS.test(String(item.runUrl || '')) &&
      item.runUrl.endsWith('/' + item.runId);
  }
  if (type === 'netlify_deployment_failure' || type === 'netlify_preview_failure') {
    return SHA.test(String(item.commit || '')) && SAFE_NETLIFY.test(String(item.targetUrl || '')) &&
      ['failure', 'error'].includes(String(item.state || '').toLowerCase()) &&
      (item.pullRequestNumber == null || (Number.isSafeInteger(item.pullRequestNumber) && item.pullRequestNumber > 0));
  }
  if (type === 'application_liveness_failure') {
    return item.endpoint === 'https://app.effdesk.com/api/liveness' &&
      Number.isFinite(item.latencyMs) && item.latencyMs >= 0 && item.latencyMs <= 60000 &&
      (item.status == null || (Number.isInteger(item.status) && item.status >= 100 && item.status <= 599));
  }
  return false;
}

function normalizePackets(packets) {
  if (!Array.isArray(packets)) return null;
  const output = [];
  const seen = new Set();
  for (const packet of packets.slice(0, LIMITS.packets)) {
    if (!packet || typeof packet !== 'object' || !HASH.test(String(packet.packetId || '')) ||
        !Number.isInteger(packet.signalCount) || packet.signalCount < 1 ||
        !Array.isArray(packet.evidence) || !packet.evidence.length) continue;
    const type = String(packet.signalType || '');
    const evidence = packet.evidence.slice(0, LIMITS.evidencePerPacket).filter(item => validEvidence(type, item));
    if (!evidence.length || seen.has(packet.packetId)) continue;
    seen.add(packet.packetId);
    output.push({ packetId: packet.packetId, signalType: type, evidence });
  }
  return output;
}

function makeHypothesis({ category, statement, confidence, refs, missing }) {
  const evidenceRefs = [...new Set(refs)].slice(0, LIMITS.refsPerHypothesis);
  return Object.freeze({
    hypothesisId: hash(category + ':' + evidenceRefs.slice().sort().join(':')),
    category,
    statement,
    confidence,
    evidenceRefs: Object.freeze(evidenceRefs),
    missingEvidence: Object.freeze(missing),
    rootCauseConfirmed: false
  });
}

export function diagnoseSentinelInvestigation(packets) {
  if (!Array.isArray(packets)) return { ok: false, status: 422, error: 'Investigation packets must be an array.' };
  const normalized = normalizePackets(packets);
  const byCommit = new Map();
  const liveness = [];
  const packetRefs = new Map();

  for (const packet of normalized) {
    packetRefs.set(packet.packetId, []);
    packet.evidence.forEach((item, index) => {
      const ref = packet.packetId + ':' + index;
      packetRefs.get(packet.packetId).push(ref);
      if (packet.signalType === 'application_liveness_failure') {
        liveness.push({ packet, item, ref });
        return;
      }
      const commit = String(item.commit || '').toLowerCase();
      if (!byCommit.has(commit)) byCommit.set(commit, []);
      byCommit.get(commit).push({ packet, item, ref });
    });
  }

  const incidents = [];
  for (const [commit, entries] of byCommit) {
    const types = new Set(entries.map(entry => entry.packet.signalType));
    const refs = entries.map(entry => entry.ref);
    const hypotheses = [];
    if (types.has('workflow_failure') && (types.has('netlify_deployment_failure') || types.has('netlify_preview_failure'))) {
      hypotheses.push(makeHypothesis({
        category: 'same_commit_ci_and_deployment_failure',
        statement: 'A workflow failure and a Netlify deployment failure share this commit. A shared change or build pipeline issue is plausible, but the available metadata does not establish causation.',
        confidence: 'moderate',
        refs,
        missing: ['Detailed test output and runner diagnostics', 'Build/deploy logs and provider error classification', 'Comparison with the last successful commit']
      }));
    } else if (types.has('workflow_failure')) {
      hypotheses.push(makeHypothesis({
        category: 'workflow_validation_failure',
        statement: 'A GitHub Actions workflow failed on this commit. The signal does not identify whether the cause is a code regression, test failure, or runner issue.',
        confidence: 'low',
        refs,
        missing: ['Detailed test output and runner diagnostics', 'Runner/infrastructure diagnostics', 'Comparison with a successful run']
      }));
    } else {
      hypotheses.push(makeHypothesis({
        category: 'deployment_status_failure',
        statement: 'GitHub reports a failed Netlify status for this commit. The status alone cannot distinguish build, deploy, configuration, or provider causes.',
        confidence: 'low',
        refs,
        missing: ['Netlify deploy log and error classification', 'Build artifact outcome', 'Comparison with the previous successful deployment']
      }));
    }
    incidents.push(Object.freeze({
      incidentId: hash('sentinel-incident-v1:' + commit + ':' + refs.slice().sort().join(':')),
      correlation: 'shared_commit_sha',
      commit,
      evidenceRefs: Object.freeze(refs),
      signalTypes: Object.freeze([...types].sort()),
      hypotheses: Object.freeze(hypotheses)
    }));
  }

  for (const entry of liveness) {
    const reason = clean(entry.item.reason, 40) || 'unknown';
    const refs = [entry.ref];
    incidents.push(Object.freeze({
      incidentId: hash('sentinel-incident-v1:liveness:' + entry.packet.packetId + ':' + reason),
      correlation: 'single_liveness_signal',
      commit: null,
      evidenceRefs: Object.freeze(refs),
      signalTypes: Object.freeze(['application_liveness_failure']),
      hypotheses: Object.freeze([makeHypothesis({
        category: 'application_process_availability',
        statement: 'The public process-liveness probe failed or exceeded its latency threshold. This does not establish database, tenant, or end-to-end application health.',
        confidence: 'low',
        refs,
        missing: ['Independent repeat probe and regional/network comparison', 'Recent deployment status and platform incident status', 'Application-level diagnostics from an approved source']
      })])
    }));
  }

  incidents.sort((a, b) => a.incidentId.localeCompare(b.incidentId));
  const bounded = incidents.slice(0, LIMITS.incidents);
  const hypotheses = bounded.flatMap(incident => incident.hypotheses);
  return Object.freeze({
    ok: true,
    mode: 'deterministic_metadata_diagnosis',
    incidentCount: bounded.length,
    hypothesisCount: hypotheses.length,
    acceptedPacketCount: normalized.length,
    rejectedPacketCount: Math.max(0, Math.min(packets.length, LIMITS.packets) - normalized.length),
    incidents: Object.freeze(bounded),
    review: Object.freeze({
      inferenceEnabled: false,
      rootCauseConfirmed: false,
      customerDataIncluded: false,
      productionAccess: false,
      databaseAccess: false,
      actionsTaken: Object.freeze([]),
      humanApprovalRequired: true,
      limitation: 'Correlation is not causation. Evidence is limited to validated Sentinel metadata; inspect the linked source systems before deciding.'
    })
  });
}
