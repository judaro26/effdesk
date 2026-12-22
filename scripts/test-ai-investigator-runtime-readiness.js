import assert from 'node:assert/strict';
import { validatePrivateRuntimeOperationalConfig, assessPrivateRuntimeHealth, assessPrivateRuntimeCapacity, assessPrivateRuntimeCircuitBreaker } from './ai-investigator-runtime-readiness.js';

const config = {
  endpoint: 'https://inference.internal.example', authToken: 'synthetic-test-token',
  timeoutMs: 30000, maxConcurrentRequests: 4, maxQueueDepth: 16,
  maxPromptChars: 14000, maxResponseBytes: 32768, maxOutputTokens: 1200,
  networkEgress: 'allowlisted_only', allowRedirects: false, requireTlsVerification: true,
  requireAuth: true, auditLogging: true, tenantIsolation: true,
  customerDataEnabled: false, productionActivation: false
};
const validated = validatePrivateRuntimeOperationalConfig(config);
assert.equal(validated.ok, true);
assert.equal('authToken' in validated.policy, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, endpoint: 'http://inference.internal' }).ok, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, endpoint: 'https://user:pass@inference.internal' }).ok, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, allowRedirects: true }).ok, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, networkEgress: 'unrestricted' }).ok, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, customerDataEnabled: true }).ok, false);
assert.equal(validatePrivateRuntimeOperationalConfig({ ...config, maxConcurrentRequests: 1000 }).ok, false);

const policy = { ...validated.policy, maxMemoryMb: 8192, maxP95LatencyMs: 5000, maxErrorRate: 0.02 };
const healthy = {
  process: 'healthy', modelLoaded: true, authentication: 'healthy', tls: 'verified',
  tenantIsolation: 'verified', auditLogging: 'healthy', networkEgress: 'allowlisted_only',
  queueDepth: 2, activeRequests: 1, memoryMb: 4096,
  customerDataEnabled: false, productionActivation: false
};
const health = assessPrivateRuntimeHealth(healthy, policy);
assert.equal(health.status, 'ready_for_synthetic_smoke_tests');
assert.equal(health.inferenceEnabled, false);
assert.equal(assessPrivateRuntimeHealth({ ...healthy, tenantIsolation: 'unverified' }, policy).status, 'not_ready');
assert.equal(assessPrivateRuntimeHealth({ ...healthy, customerDataEnabled: true }, policy).status, 'not_ready');
assert.equal(assessPrivateRuntimeHealth({ ...healthy, queueDepth: 17 }, policy).status, 'not_ready');

const metrics = { p95LatencyMs: 1200, errorRate: 0.001, queueDepth: 2, activeRequests: 1, memoryMb: 4096 };
assert.equal(assessPrivateRuntimeCapacity(metrics, policy).status, 'within_capacity_limits');
assert.equal(assessPrivateRuntimeCapacity({ ...metrics, p95LatencyMs: 9000 }, policy).status, 'capacity_limit_exceeded');
assert.equal(assessPrivateRuntimeCapacity({ ...metrics, errorRate: 1 }, policy).status, 'capacity_limit_exceeded');

assert.equal(assessPrivateRuntimeCircuitBreaker('closed', { consecutiveFailures: 5, failureThreshold: 5, cooldownElapsedMs: 0, cooldownMs: 10000 }).recommendation, 'open_circuit');
assert.equal(assessPrivateRuntimeCircuitBreaker('open', { consecutiveFailures: 5, failureThreshold: 5, cooldownElapsedMs: 10000, cooldownMs: 10000 }).automaticTransition, false);
assert.equal(assessPrivateRuntimeCircuitBreaker('half_open', { consecutiveFailures: 0, failureThreshold: 5, cooldownElapsedMs: 10000, cooldownMs: 10000 }).recommendation, 'allow_one_probe_only');
assert.equal(assessPrivateRuntimeCircuitBreaker('bad', {}).ok, false);
console.log('Investigator private runtime readiness tests passed.');
