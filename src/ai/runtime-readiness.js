// Pure operational policy checks for a future private Investigator runtime.
// This module does not start a server, contact a runtime, or enable inference.
const fail = error => ({ ok: false, error });
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0;

export function validatePrivateRuntimeOperationalConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return fail('Runtime configuration must be an object.');
  let endpoint;
  try { endpoint = new URL(String(config.endpoint || '')); } catch { return fail('A valid private runtime endpoint is required.'); }
  if (endpoint.protocol !== 'https:' || !endpoint.hostname || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    return fail('Runtime endpoint must use HTTPS and contain no credentials, query, or fragment.');
  }
  if (!nonEmpty(config.authToken) || config.authToken.length > 4096) return fail('A bounded runtime authentication token is required.');
  if (!integer(config.timeoutMs, 1000, 120000) ||
      !integer(config.maxConcurrentRequests, 1, 64) ||
      !integer(config.maxQueueDepth, 0, 256) ||
      !integer(config.maxPromptChars, 1000, 64000) ||
      !integer(config.maxResponseBytes, 1024, 32768) ||
      !integer(config.maxOutputTokens, 1, 4096)) return fail('Runtime timeout, concurrency, queue, or payload limits are invalid.');
  if (config.networkEgress !== 'allowlisted_only' || config.allowRedirects !== false ||
      config.requireTlsVerification !== true || config.requireAuth !== true ||
      config.auditLogging !== true || config.tenantIsolation !== true) {
    return fail('Restricted egress, no redirects, verified TLS, authentication, audit logging, and tenant isolation are mandatory.');
  }
  if (config.customerDataEnabled !== false || config.productionActivation !== false) {
    return fail('Customer-data processing and production activation must remain disabled in this readiness milestone.');
  }
  return {
    ok: true,
    policy: {
      endpointOrigin: endpoint.origin,
      timeoutMs: config.timeoutMs,
      maxConcurrentRequests: config.maxConcurrentRequests,
      maxQueueDepth: config.maxQueueDepth,
      maxPromptChars: config.maxPromptChars,
      maxResponseBytes: config.maxResponseBytes,
      maxOutputTokens: config.maxOutputTokens,
      networkEgress: config.networkEgress,
      allowRedirects: false,
      requireTlsVerification: true,
      requireAuth: true,
      auditLogging: true,
      tenantIsolation: true,
      customerDataEnabled: false,
      productionActivation: false
    }
  };
}

export function assessPrivateRuntimeHealth(snapshot, policy) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) ||
      !policy || typeof policy !== 'object') return fail('A runtime health snapshot and validated policy are required.');
  const checks = [
    ['process', snapshot.process === 'healthy'],
    ['model_loaded', snapshot.modelLoaded === true],
    ['authentication', snapshot.authentication === 'healthy'],
    ['tls', snapshot.tls === 'verified'],
    ['tenant_isolation', snapshot.tenantIsolation === 'verified'],
    ['audit_logging', snapshot.auditLogging === 'healthy'],
    ['network_egress', snapshot.networkEgress === 'allowlisted_only'],
    ['queue', integer(snapshot.queueDepth, 0, policy.maxQueueDepth)],
    ['concurrency', integer(snapshot.activeRequests, 0, policy.maxConcurrentRequests)],
    ['memory', Number.isFinite(snapshot.memoryMb) && snapshot.memoryMb > 0 && snapshot.memoryMb <= policy.maxMemoryMb],
    ['customer_data_disabled', snapshot.customerDataEnabled === false],
    ['production_activation_disabled', snapshot.productionActivation === false]
  ];
  const failedChecks = checks.filter(([, passed]) => !passed).map(([name]) => name);
  return {
    ok: true,
    status: failedChecks.length ? 'not_ready' : 'ready_for_synthetic_smoke_tests',
    checks: checks.map(([name, passed]) => ({ name, status: passed ? 'pass' : 'fail' })),
    failedChecks,
    inferenceEnabled: false,
    customerDataEnabled: false,
    productionActivation: false,
    note: 'Health readiness is not deployment approval. This report does not send inference requests or authorize customer data.'
  };
}

export function assessPrivateRuntimeCapacity(snapshot, policy) {
  if (!snapshot || typeof snapshot !== 'object' || !policy) return fail('Capacity snapshot and policy are required.');
  const values = ['p95LatencyMs', 'errorRate', 'queueDepth', 'activeRequests', 'memoryMb'];
  if (values.some(key => !Number.isFinite(snapshot[key]) || snapshot[key] < 0)) return fail('Capacity metrics must be finite non-negative numbers.');
  const thresholds = {
    p95LatencyMs: policy.maxP95LatencyMs,
    errorRate: policy.maxErrorRate,
    queueDepth: policy.maxQueueDepth,
    activeRequests: policy.maxConcurrentRequests,
    memoryMb: policy.maxMemoryMb
  };
  if (Object.values(thresholds).some(value => !Number.isFinite(value) || value < 0)) return fail('Capacity thresholds are invalid.');
  const exceeded = Object.keys(thresholds).filter(key => snapshot[key] > thresholds[key]);
  return {
    ok: true,
    status: exceeded.length ? 'capacity_limit_exceeded' : 'within_capacity_limits',
    exceeded,
    inferenceEnabled: false,
    note: 'Capacity assessment is descriptive and does not change runtime limits or enable inference.'
  };
}

export function assessPrivateRuntimeCircuitBreaker(state, metrics) {
  if (!['closed', 'open', 'half_open'].includes(state)) return fail('Circuit-breaker state is invalid.');
  if (!metrics || !integer(metrics.consecutiveFailures, 0, 100000) ||
      !integer(metrics.failureThreshold, 1, 100000) ||
      !integer(metrics.cooldownElapsedMs, 0, 86400000) ||
      !integer(metrics.cooldownMs, 1000, 86400000)) return fail('Circuit-breaker metrics are invalid.');
  let recommendation = 'remain_closed';
  if (state === 'open' && metrics.cooldownElapsedMs >= metrics.cooldownMs) recommendation = 'operator_review_before_half_open';
  else if (state === 'open') recommendation = 'remain_open';
  else if (state === 'half_open') recommendation = 'allow_one_probe_only';
  else if (metrics.consecutiveFailures >= metrics.failureThreshold) recommendation = 'open_circuit';
  return { ok: true, state, recommendation, automaticTransition: false, inferenceEnabled: false };
}
