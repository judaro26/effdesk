import assert from 'node:assert/strict';
import { createSingleFlightTtlCache } from '../src/single-flight-cache.js';

let now = 1000;
const cache = createSingleFlightTtlCache({ ttlMs: 50, maxEntries: 10, now: () => now });
let calls = 0;
let release;
const gate = new Promise(resolve => { release = resolve; });
const loader = async () => { calls += 1; await gate; return { orgId: 7, enabled: true }; };

const first = cache.get('workspace', loader);
const second = cache.get('workspace', loader);
await Promise.resolve();
assert.equal(calls, 1, 'concurrent cold requests run one loader');
release();
const [a, b] = await Promise.all([first, second]);
assert.equal(a.status, 'miss');
assert.equal(b.status, 'shared');
assert.deepEqual(a.value, b.value);
assert.equal((await cache.get('workspace', async () => { throw new Error('must not load'); })).status, 'hit');

now += 51;
const expired = await cache.get('workspace', async () => { calls += 1; return { orgId: 7, enabled: false }; });
assert.equal(expired.status, 'miss');
assert.equal(expired.value.enabled, false);

cache.invalidate(value => value.orgId === 7);
const refreshed = await cache.get('workspace', async () => { calls += 1; return { orgId: 7, enabled: true }; });
assert.equal(refreshed.status, 'miss');
assert.equal(refreshed.value.enabled, true);

// An invalidation during an in-flight load must prevent that stale result being cached.
let finishStale;
const staleGate = new Promise(resolve => { finishStale = resolve; });
const staleLoad = cache.get('workspace', async () => { await staleGate; return { orgId: 7, enabled: false }; });
await Promise.resolve();
cache.invalidate(value => value.orgId === 7);
finishStale();
await staleLoad;
const afterInvalidation = await cache.get('workspace', async () => ({ orgId: 7, enabled: true }));
assert.equal(afterInvalidation.status, 'miss');
assert.equal(afterInvalidation.value.enabled, true);

console.log('single-flight TTL cache checks passed');
