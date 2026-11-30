// scripts/test-storage.js: shared storage adapter contract and paginated listing.
import assert from 'node:assert/strict';
import { createStoreAdapter, memoryStore } from '../src/storage.js';

const memory = memoryStore();
await memory.set('org-a/one.txt', Buffer.from('one'));
await memory.set('org-a/two.txt', Buffer.from('two'));
await memory.set('org-b/keep.txt', Buffer.from('keep'));
const memoryPages = [];
for await (const page of memory.list({ prefix: 'org-a/' })) memoryPages.push(page);
assert.deepEqual(memoryPages.flatMap(page => page.blobs.map(blob => blob.key)), [
  'org-a/one.txt',
  'org-a/two.txt'
]);
assert.equal((await memory.get('org-a/one.txt')).toString(), 'one');
await memory.delete('org-a/one.txt');
assert.deepEqual(memory._keys().sort(), ['org-a/two.txt', 'org-b/keep.txt']);

// Exercise the production adapter against a provider-shaped fake. In
// particular, ensure list options are passed through and every page is yielded.
const values = new Map([['tenant/one', Buffer.from('one')]]);
const expectedPages = [
  { blobs: [{ key: 'tenant/one' }], cursor: 'next-page' },
  { blobs: [{ key: 'tenant/two' }], cursor: null }
];
let receivedOptions = null;
let opens = 0;
let nativeStore = null;
const adapter = createStoreAdapter(async () => {
  if (nativeStore) return nativeStore;
  opens++;
  nativeStore = {
    async set(key, bytes) { values.set(key, Buffer.from(bytes)); },
    async get(key, options) {
      assert.deepEqual(options, { type: 'arrayBuffer' });
      const value = values.get(key);
      return value ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) : null;
    },
    async delete(key) { values.delete(key); },
    async *list(options) {
      receivedOptions = options;
      for (const page of expectedPages) yield page;
    }
  };
  return nativeStore;
});
const pages = [];
for await (const page of adapter.list({ prefix: 'tenant/', paginate: true })) pages.push(page);
assert.deepEqual(receivedOptions, { prefix: 'tenant/', paginate: true });
assert.deepEqual(pages, expectedPages);
assert.equal((await adapter.get('tenant/one')).toString(), 'one');
await adapter.set('tenant/three', Buffer.from('three'));
await adapter.delete('tenant/one');
assert.equal(values.has('tenant/one'), false);
assert.equal(values.get('tenant/three').toString(), 'three');
assert.equal(opens, 1, 'the provider store should be opened lazily and reused');

console.log('Storage adapter and listing tests passed.');
