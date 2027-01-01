// Deterministic public liveness probe. Fixed target prevents SSRF and configuration drift.
import { createHash } from 'node:crypto';

export const SENTINEL_LIVENESS_URL = 'https://app.effdesk.com/api/liveness';
const MAX_LATENCY_MS = 5000;

export async function probeApplicationHealth({ fetchImpl = globalThis.fetch, now = () => Date.now(), url = SENTINEL_LIVENESS_URL } = {}) {
  if (url !== SENTINEL_LIVENESS_URL) throw new Error('Sentinel liveness target is fixed.');
  if (typeof fetchImpl !== 'function') throw new Error('Sentinel requires a fetch implementation.');
  const started = now();
  let response;
  try {
    response = await fetchImpl(SENTINEL_LIVENESS_URL, {
      method: 'GET',
      redirect: 'error',
      headers: { accept: 'application/json', 'user-agent': 'EffDesk-Sentinel/1.0.0' },
      signal: AbortSignal.timeout(10000)
    });
  } catch {
    return finding('unreachable', Math.max(0, now() - started), null);
  }
  const latencyMs = Math.max(0, now() - started);
  if (!response || response.status !== 200) return finding('http_' + Number(response?.status || 0), latencyMs, response?.status || null);
  let payload;
  try { payload = await response.json(); } catch { return finding('invalid_response', latencyMs, response.status); }
  if (!payload || payload.ok !== true || payload.service !== 'effdesk') return finding('invalid_response', latencyMs, response.status);
  if (latencyMs > MAX_LATENCY_MS) return finding('slow_response', latencyMs, response.status);
  return { ok: true, endpoint: SENTINEL_LIVENESS_URL, status: 200, latencyMs, finding: null };
}

function finding(reason, latencyMs, status) {
  const fingerprint = createHash('sha256').update(['effdesk-sentinel-liveness-v1', SENTINEL_LIVENESS_URL, reason].join(':')).digest('hex');
  return {
    ok: false,
    endpoint: SENTINEL_LIVENESS_URL,
    status,
    latencyMs,
    finding: Object.freeze({ reason, fingerprint, endpoint: SENTINEL_LIVENESS_URL, status, latencyMs })
  };
}

export function createApplicationHealthIssue(item) {
  if (!item || !/^[a-f0-9]{64}$/.test(String(item.fingerprint || ''))) throw new Error('A valid application-health fingerprint is required.');
  const reason = String(item.reason || '').replace(/[^a-z0-9_]/gi, '').slice(0, 40) || 'unknown';
  const status = Number.isInteger(item.status) ? item.status : 'unavailable';
  const latency = Math.max(0, Math.min(60000, Number(item.latencyMs) || 0));
  return {
    title: '[Sentinel] Application liveness check failed',
    body: [
      '<!-- effdesk-sentinel-health:' + item.fingerprint + ' -->',
      '## Automated application-health signal',
      '',
      'EffDesk Sentinel could not verify the public application liveness endpoint.',
      '',
      '| Field | Value |',
      '|---|---|',
      '| Endpoint | ' + SENTINEL_LIVENESS_URL + ' |',
      '| Result | ' + reason + ' |',
      '| HTTP status | ' + status + ' |',
      '| Probe latency | ' + latency + ' ms |',
      '',
      '## Scope and safety',
      '',
      '- Deterministic public HTTP probe; no AI inference.',
      '- The endpoint reports process liveness only and does not query the database.',
      '- No response body, customer data, tenant identifiers, logs, secrets, or database data are included.',
      '- Sentinel has no production credentials or deployment write access.',
      '',
      'Review the public endpoint and deployment health. Confirm the issue is resolved before closing this report.'
    ].join('\\n')
  };
}
