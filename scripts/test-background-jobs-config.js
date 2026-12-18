import assert from 'node:assert/strict';
import { backgroundJobsEnabled } from '../src/background-jobs-config.js';

assert.equal(backgroundJobsEnabled({}), true, 'worker remains enabled by default');
assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS_ENABLED: 'true' }), true);
assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS_ENABLED: 'false' }), false);
assert.equal(backgroundJobsEnabled({ BACKGROUND_JOBS_ENABLED: ' FALSE ' }), false);
console.log('background job enablement configuration tests passed');
