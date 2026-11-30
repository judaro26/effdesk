// src/storage.js: WHERE FILE BYTES LIVE. Production: Netlify Blobs (no extra account; set up by Netlify itself). Tests: memory. Both expose the same set/get/delete/list interface.
export function memoryStore() {
  const m = new Map();
  return {
    async set(key, bytes) { m.set(key, Buffer.from(bytes)); },
    async get(key) { return m.has(key) ? m.get(key) : null; },
    async delete(key) { m.delete(key); },
    async *list({ prefix = '' } = {}) {
      const blobs = [...m.keys()]
        .filter(key => key.startsWith(String(prefix)))
        .sort()
        .map(key => ({ key }));
      yield { blobs };
    },
    _keys: () => [...m.keys()]
  };
}

// Keep the app's storage contract independent of the provider SDK so the
// production adapter and its pagination behavior can be tested without Netlify.
export function createStoreAdapter(open) {
  return {
    async set(key, bytes) { await (await open()).set(key, bytes); },
    async get(key) {
      const value = await (await open()).get(key, { type: 'arrayBuffer' });
      return value == null ? null : Buffer.from(value);
    },
    async delete(key) { await (await open()).delete(key); },
    async *list(options = {}) {
      const store = await open();
      for await (const page of store.list(options)) yield page;
    }
  };
}

export function blobStore(name = 'attachments') {
  let s = null;
  const open = async () => s || (s = (await import('@netlify/blobs')).getStore({ name, consistency: 'strong' })); // opened on first use, so pages that never touch files do not load it
  return createStoreAdapter(open);
}
