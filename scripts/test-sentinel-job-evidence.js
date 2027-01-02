import assert from 'node:assert/strict';
import { normalizeSentinelJobEvidence } from '../src/sentinel-job-evidence.js';

const result = normalizeSentinelJobEvidence({
  jobs: [
    {
      id: 91, name: 'Unit tests', status: 'completed', conclusion: 'failure',
      steps: [
        { number: 1, name: 'Checkout', conclusion: 'success' },
        { number: 2, name: 'Run regression tests', conclusion: 'failure' }
      ]
    },
    {
      id: 92, name: 'Build application', status: 'completed', conclusion: 'failure',
      steps: [{ number: 1, name: 'Compile and bundle', conclusion: 'failure' }]
    }
  ]
});
assert.equal(result.ok, true);
assert.equal(result.failedJobs.length, 2);
assert.equal(result.failedSteps.length, 2);
assert.equal(result.classification, 'test_or_quality_check_failure');
assert.equal(result.failedSteps[0].name, 'Run regression tests');

const setup = normalizeSentinelJobEvidence({
  jobs: [{ id: 4, name: 'Install', status: 'completed', conclusion: 'failure',
    steps: [{ number: 1, name: 'Install dependencies', conclusion: 'failure' }] }]
});
assert.equal(setup.classification, 'dependency_or_setup_failure');

const unavailable = normalizeSentinelJobEvidence({ jobs: 'not-an-array' });
assert.equal(unavailable.ok, false);
assert.equal(unavailable.classification, 'metadata_unavailable');

const bounded = normalizeSentinelJobEvidence({
  jobs: Array.from({ length: 30 }, (_, i) => ({
    id: i + 1, name: 'Job ' + i, status: 'completed', conclusion: 'failure',
    steps: Array.from({ length: 40 }, (_, j) => ({ number: j + 1, name: 'Step ' + j, conclusion: 'failure' }))
  }))
});
assert.equal(bounded.jobs.length, 20);
assert.equal(bounded.failedSteps.length, 600);
assert.ok(bounded.failedSteps.every(step => step.name.length <= 100));
console.log('Sentinel job and step evidence tests passed.');
