import assert from 'node:assert/strict';
import { shouldSampleDbTransaction, dbTransactionTiming } from '../src/db-timing.js';

assert.equal(shouldSampleDbTransaction({ PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE: '1' }, () => 0.5), true);
assert.equal(shouldSampleDbTransaction({ PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE: '0' }, () => 0), false);
assert.equal(shouldSampleDbTransaction({ PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE: '2' }, () => 0.99), true);
assert.equal(shouldSampleDbTransaction({ PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE: '-1' }, () => 0), false);
assert.equal(shouldSampleDbTransaction({ PERFORMANCE_DB_TRANSACTION_SAMPLE_RATE: 'invalid' }, () => 0.02), true);
assert.deepEqual(dbTransactionTiming({ acquire_ms: 12.345, tenant_setup_ms: -4, application_work_ms: 8, commit_ms: 2, release_ms: 0.4, total_ms: 25, outcome: 'error', org_id: 'must-not-be-copied' }), {
  outcome: 'error', acquire_ms: 12.35, tenant_setup_ms: 0, application_work_ms: 8, commit_ms: 2, release_ms: 0.4, total_ms: 25
});
assert.equal(Object.hasOwn(dbTransactionTiming({ org_id: 'private' }), 'org_id'), false);
console.log('Database transaction timing sampling and privacy tests passed.');
