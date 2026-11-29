import assert from 'node:assert/strict';
import { dropEntitlements, getEntitlements, onEntitlementsInvalidated } from '../src/billing.js';

const priorTtl = process.env.ENT_CACHE_MS;
process.env.ENT_CACHE_MS = '10000';
try {
  const invalidations = [];
  const unsubscribe = onEntitlementsInvalidated(orgId => invalidations.push(orgId));
  dropEntitlements('listener-org');
  dropEntitlements();
  assert.deepEqual(invalidations, ['listener-org', null], 'targeted and global invalidations notify dependent caches');
  unsubscribe();

  let finishFirst;
  const firstRead = new Promise(resolve => { finishFirst = resolve; });
  let queries = 0;
  const db = {
    query: async () => {
      queries += 1;
      if (queries === 1) return firstRead;
      return { rows: [{
        org_id: 'race-org', plan: 'suite', status: 'active', seats_paid: 5,
        seat_limit: null, mail_per_day: null, storage_mb: null, ai_monthly: null,
        features_on: [], features_off: [], suspended: false, suspended_reason: ''
      }] };
    }
  };

  const staleLookup = getEntitlements(db, 'race-org');
  await Promise.resolve();
  assert.equal(queries, 1, 'first entitlement lookup has started');
  dropEntitlements('race-org');
  finishFirst({ rows: [{
    org_id: 'race-org', plan: 'free', status: 'canceled', seats_paid: 0,
    seat_limit: null, mail_per_day: null, storage_mb: null, ai_monthly: null,
    features_on: [], features_off: [], suspended: false, suspended_reason: ''
  }] });
  const staleValue = await staleLookup;
  assert.equal(staleValue.plan, 'free', 'the in-flight caller receives the result of its own database read');

  const freshValue = await getEntitlements(db, 'race-org');
  assert.equal(freshValue.plan, 'suite', 'an invalidated in-flight result cannot repopulate the cache');
  assert.equal(queries, 2, 'the next lookup rereads after invalidation');
  const cachedValue = await getEntitlements(db, 'race-org');
  assert.equal(cachedValue.plan, 'suite');
  assert.equal(queries, 2, 'the fresh result is cached normally');

  console.log('entitlement invalidation checks passed');
} finally {
  if (priorTtl === undefined) delete process.env.ENT_CACHE_MS;
  else process.env.ENT_CACHE_MS = priorTtl;
}
