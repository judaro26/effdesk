// Small async TTL cache that coalesces concurrent misses for the same key.
// Invalidation advances a generation so an already-running loader cannot repopulate
// the cache with a value that was invalidated while it was in flight.
export function createSingleFlightTtlCache({ ttlMs, maxEntries = 2000, now = Date.now } = {}) {
  const ttl = Math.max(0, Number(ttlMs) || 0), limit = Math.max(1, Number(maxEntries) || 2000);
  const entries = new Map(), pending = new Map();
  let generation = 0;
  return {
    async get(key, loader) {
      const cached = entries.get(key);
      if (cached && cached.expiresAt > now()) return { value: cached.value, status: 'hit' };
      if (cached) entries.delete(key);
      const existing = pending.get(key);
      if (existing) return { value: await existing.promise, status: 'shared' };
      const startedAtGeneration = generation;
      const task = Promise.resolve().then(loader);
      const record = { promise: task };
      pending.set(key, record);
      try {
        const value = await task;
        if (generation === startedAtGeneration && pending.get(key) === record) {
          if (entries.size >= limit) entries.clear();
          entries.set(key, { value, expiresAt: now() + ttl });
        }
        return { value, status: 'miss' };
      } finally {
        if (pending.get(key) === record) pending.delete(key);
      }
    },
    invalidate(predicate = () => true) {
      generation += 1;
      for (const [key, entry] of entries) if (predicate(entry.value, key)) entries.delete(key);
    },
    clear() { generation += 1; entries.clear(); },
    get size() { return entries.size; }
  };
}
