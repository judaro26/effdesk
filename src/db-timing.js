// Privacy-conscious sampling for tenant transaction stage diagnostics.
export function shouldSampleDbTransaction(env = process.env, random = Math.random) {
  const raw = Number(env.PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE ?? 0.03);
  const rate = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.03;
  return rate > 0 && random() < rate;
}

export function dbTransactionTiming(sample) {
  const fields = ['acquire_ms', 'tenant_setup_ms', 'application_work_ms', 'commit_ms', 'release_ms', 'total_ms'];
  const out = { outcome: sample && sample.outcome === 'error' ? 'error' : 'success' };
  for (const field of fields) {
    const value = Number(sample && sample[field]);
    out[field] = Number.isFinite(value) ? Math.max(0, Math.min(2147483647, Math.round(value * 100) / 100)) : 0;
  }
  return out;
}
