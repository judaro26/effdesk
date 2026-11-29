import assert from 'node:assert/strict';
import { configuredDatabasePoolMax, databasePoolOptions } from '../src/db.js';

{
  const options = databasePoolOptions('postgres://user:pass@db.example.test/app?sslmode=require');
  assert.equal(options.max, 10);
  assert.equal(options.connectionTimeoutMillis, 5000);
  assert.equal(options.idleTimeoutMillis, 10000);
  assert.equal(options.connectionString, 'postgres://user:pass@db.example.test/app?sslmode=verify-full');
  assert.deepEqual(options.ssl, { rejectUnauthorized: true });
}

{
  const options = databasePoolOptions('postgres://localhost/app', 5);
  assert.equal(options.max, 5);
  assert.equal(options.connectionTimeoutMillis, 5000);
  assert.equal(options.ssl, false);
}

assert.equal(configuredDatabasePoolMax({}), 10);
assert.equal(configuredDatabasePoolMax({ DATABASE_POOL_MAX: '1' }), 1);
assert.equal(configuredDatabasePoolMax({ DATABASE_POOL_MAX: '10' }), 10);
assert.equal(configuredDatabasePoolMax({ DATABASE_POOL_MAX: '15' }), 15);
assert.equal(configuredDatabasePoolMax({ DATABASE_POOL_MAX: '' }), 10);
for (const value of ['0', '-1', '16', '1.5', 'ten', '']) {
  if (value === '') continue;
  assert.throws(
    () => configuredDatabasePoolMax({ DATABASE_POOL_MAX: value }),
    /DATABASE_POOL_MAX must be an integer between 1 and 15/
  );
}

console.log('Database pool acquisition timeout and bounded pool-size configuration tests passed.');
