import assert from 'node:assert/strict';
import { shouldSampleChatPollStages } from '../src/chat.js';

assert.equal(shouldSampleChatPollStages({}, () => 0), false, 'sampling is off by default');
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: '0' }, () => 0), false);
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: '1' }, () => 0.999), true);
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: '0.25' }, () => 0.2), true);
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: '0.25' }, () => 0.25), false);
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: 'invalid' }, () => 0), false);
assert.equal(shouldSampleChatPollStages({ PERFORMANCE_CHAT_POLL_STAGE_SAMPLE_RATE: '2' }, () => 0.999), true);
console.log('chat poll stage timing sample gate checks passed');
