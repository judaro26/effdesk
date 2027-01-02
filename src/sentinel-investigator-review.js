// Human-readable, bounded review report for deterministic Sentinel diagnoses.
// Content is built only from validated evidence packets and fixed hypothesis text.
const MAX_REPORT_CHARS = 12000;
const SAFE_ACTIONS = /^https:\/\/github\.com\/judaro26\/effdesk\/actions\/runs\/\d+$/;
const SAFE_NETLIFY = /^https:\/\/app\.netlify\.com\/sites\/[a-z0-9-]+\/deploys\/[a-z0-9-]+$/i;
const SAFE_LIVENESS = 'https://app.effdesk.com/api/liveness';

const clean = (value, max = 120) => String(value ?? '')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/[|\[\]<>]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

function evidenceDescription(type, item) {
  if (!item || typeof item !== 'object') return null;
  if (type === 'workflow_failure' && SAFE_ACTIONS.test(String(item.runUrl || ''))) {
    return {
      summary: clean(item.workflowName || 'GitHub Actions workflow', 100),
      details: [
        'Run: ' + item.runId,
        'Conclusion: ' + clean(item.conclusion, 32),
        'Branch: main',
        'Commit: ' + clean(item.commit, 40),
        ...(item.jobEvidence?.status === 'available' ? [
          'Job classification: ' + clean(item.jobEvidence.classification, 60),
          'Failed jobs: ' + (item.jobEvidence.failedJobs?.length ? item.jobEvidence.failedJobs.map(job => clean(job.name, 100) + ' (' + clean(job.conclusion, 32) + ')').join(', ') : 'none reported'),
          'Failed steps: ' + (item.jobEvidence.failedSteps?.length ? item.jobEvidence.failedSteps.map(step => clean(step.job, 100) + ' / ' + clean(step.name, 100) + ' (' + clean(step.conclusion, 32) + ')').join('; ') : 'none reported')
        ] : ['Job/step metadata: unavailable'])
      ],
      url: item.runUrl
    };
  }
  if ((type === 'netlify_deployment_failure' || type === 'netlify_preview_failure') &&
      SAFE_NETLIFY.test(String(item.targetUrl || ''))) {
    return {
      summary: type === 'netlify_preview_failure' ? 'Netlify pull-request preview' : 'Netlify deployment',
      details: [
        'Status: ' + clean(item.state, 24),
        'Context: ' + clean(item.context, 100),
        'Commit: ' + clean(item.commit, 40),
        ...(Number.isSafeInteger(item.pullRequestNumber) ? ['Pull request: #' + item.pullRequestNumber] : [])
      ],
      url: item.targetUrl
    };
  }
  if (type === 'application_liveness_failure' && item.endpoint === SAFE_LIVENESS) {
    return {
      summary: 'Public application process-liveness probe',
      details: [
        'Reason: ' + clean(item.reason, 40),
        'HTTP status: ' + (Number.isInteger(item.status) ? item.status : 'unavailable'),
        'Latency: ' + (Number.isFinite(item.latencyMs) ? Math.round(item.latencyMs) + ' ms' : 'unavailable')
      ],
      url: SAFE_LIVENESS
    };
  }
  return null;
}

export function renderSentinelInvestigationReview(diagnosis, packets) {
  if (!diagnosis || diagnosis.ok !== true || !Array.isArray(diagnosis.incidents) ||
      !Array.isArray(packets)) {
    return { ok: false, status: 422, error: 'A valid Sentinel diagnosis and evidence packet list are required.' };
  }
  const packetMap = new Map(packets.filter(packet => packet && typeof packet.packetId === 'string')
    .map(packet => [packet.packetId, packet]));
  const lines = [
    '# EffDesk Sentinel — Human Investigation Review',
    '',
    '**Status:** Preliminary hypotheses only. No root cause has been confirmed.',
    '',
    '- Incidents: ' + diagnosis.incidentCount,
    '- Hypotheses: ' + diagnosis.hypothesisCount,
    '- Evidence packets: ' + diagnosis.acceptedPacketCount,
    '- AI inference: disabled',
    '- Customer data: not included',
    '- Production/database access: none',
    '- Actions taken: none',
    '',
    '> Correlation is not causation. This report summarizes bounded GitHub and public liveness metadata; inspect the linked source systems before deciding.',
    ''
  ];

  for (let i = 0; i < diagnosis.incidents.length; i++) {
    const incident = diagnosis.incidents[i];
    lines.push('## Incident ' + (i + 1));
    lines.push('');
    lines.push('- Incident reference: `' + clean(incident.incidentId, 64) + '`');
    lines.push('- Correlation: ' + clean(incident.correlation, 40));
    if (incident.commit) lines.push('- Commit: `' + clean(incident.commit, 40) + '`');
    lines.push('- Signals: ' + incident.signalTypes.map(value => clean(value, 48)).join(', '));
    lines.push('');

    for (let h = 0; h < incident.hypotheses.length; h++) {
      const hypothesis = incident.hypotheses[h];
      lines.push('### Hypothesis ' + (h + 1) + ': ' + clean(hypothesis.category, 80));
      lines.push('');
      lines.push(hypothesis.statement);
      lines.push('');
      lines.push('- Confidence: **' + clean(hypothesis.confidence, 20) + '**');
      lines.push('- Root cause confirmed: **No**');
      lines.push('- Hypothesis reference: `' + clean(hypothesis.hypothesisId, 64) + '`');
      lines.push('- Supporting evidence references: ' + (hypothesis.evidenceRefs.length ? hypothesis.evidenceRefs.map(ref => '`' + clean(ref, 100) + '`').join(', ') : 'None'));
      lines.push('');
      lines.push('**Evidence still needed**');
      for (const missing of hypothesis.missingEvidence) lines.push('- ' + clean(missing, 180));
      lines.push('');
    }

    lines.push('### Evidence index');
    lines.push('');
    let evidenceCount = 0;
    for (const ref of incident.evidenceRefs) {
      const split = String(ref).lastIndexOf(':');
      const packetId = String(ref).slice(0, split);
      const index = Number(String(ref).slice(split + 1));
      const packet = packetMap.get(packetId);
      const item = packet && Number.isInteger(index) ? packet.evidence?.[index] : null;
      const described = packet ? evidenceDescription(packet.signalType, item) : null;
      if (!described) continue;
      evidenceCount++;
      lines.push('- `' + clean(ref, 100) + '` — **' + described.summary + '**; ' + described.details.join('; ') + '. [Open source](' + described.url + ')');
    }
    if (!evidenceCount) lines.push('- No displayable evidence references were available.');
    lines.push('');
  }

  lines.push('## Reviewer decision');
  lines.push('');
  lines.push('A human reviewer must verify the linked evidence, record whether each hypothesis is supported or rejected, and identify any additional safe diagnostics required. This report does not authorize code changes, deployments, customer communication, or operational remediation.');
  let report = lines.join('\n');
  if (report.length > MAX_REPORT_CHARS) report = report.slice(0, MAX_REPORT_CHARS - 32) + '\n\n[Report truncated at safety limit.]';
  return { ok: true, format: 'markdown', report, characterCount: report.length, truncated: report.endsWith('[Report truncated at safety limit.]') };
}
