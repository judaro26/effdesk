import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { collectWorkspaceExport } from '../src/workspace-export.js';

function unzipEntries(zip) {
  const entries = new Map();
  let offset = 0;
  while (offset < zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
    const size = zip.readUInt32LE(offset + 18), nameLength = zip.readUInt16LE(offset + 26), extraLength = zip.readUInt16LE(offset + 28);
    const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
    const start = offset + 30 + nameLength + extraLength;
    entries.set(name, inflateRawSync(zip.subarray(start, start + size)));
    offset = start + size;
  }
  return entries;
}

const calls = [];
const client = {
  escapeLiteral: value => "'" + String(value).replace(/'/g, "''") + "'",
  async query(sql, params = []) {
    calls.push({ sql, params });
    if (/^begin;/.test(sql) || sql === 'commit' || sql === 'rollback') return { rows: [], rowCount: 0 };
    if (sql.includes('from "organization"')) return { rows: [{ id: 'org-a', name: 'Acme', slug: 'acme', metadata: { environment: 'production' } }] };
    if (sql.includes('from member m')) return { rows: [{ id: 'member-1', role: 'owner', user_id: 'user-1', name: 'Owner', email: 'owner@example.test' }] };
    if (sql.includes('information_schema.tables')) return { rows: [
      { table_name: 'tickets', columns: JSON.stringify(['org_id', 'id', 'subject', 'access_token']) },
      { table_name: 'chat_messages', columns: JSON.stringify(['org_id', 'id', 'body', 'metadata']) },
      { table_name: 'integration_connections', columns: ['org_id', 'id', 'credentials_ciphertext'] }
    ] };
    if (sql.includes('from "tickets"')) return { rows: [{ org_id: 'org-a', id: 't1', subject: 'Help' }] };
    if (sql.includes('from "chat_messages"')) return { rows: [{ org_id: 'org-a', id: 'c1', body: 'Hello', metadata: { refresh_token: 'must-not-export', page: '/support' } }] };
    if (sql.includes('from attachments')) return { rows: [{ id: 'file-1', filename: '../unsafe.txt', content_type: 'text/plain', size: '4' }] };
    if (sql.includes('from help_images')) return { rows: [{ id: 'image-1', content_type: 'image/png', size: '3' }] };
    throw new Error('Unexpected SQL in test: ' + sql);
  },
  release() {}
};
const pool = { connect: async () => client };
const store = { get: async key => key === 'org-a/file-1' ? Buffer.from('file') : key === 'org-a/help/image-1' ? Buffer.from('png') : null };
const result = await collectWorkspaceExport(pool, store, 'org-a');
assert.equal(result.ok, true);
assert.match(result.filename, /acme-workspace-export\.zip$/);
const entries = unzipEntries(result.zip);
assert.ok(entries.has('data/tickets.json'));
assert.ok(entries.has('data/chat_messages.json'));
assert.ok(entries.has('files/attachments/file-1/_unsafe.txt'));
assert.ok(entries.has('files/help-center-images/image-1'));
assert.equal(entries.has('data/integration_connections.json'), false);
assert.equal(entries.get('data/tickets.json').toString().includes('access_token'), false);
const chat = JSON.parse(entries.get('data/chat_messages.json').toString());
assert.equal(chat[0].metadata.page, '/support');
assert.equal('refresh_token' in chat[0].metadata, false);
const manifest = JSON.parse(entries.get('workspace/manifest.json').toString());
assert.equal(manifest.included.attachments, 1);
assert.equal(manifest.included.helpImages, 1);
assert.ok(calls.some(x => x.sql.includes('from "chat_messages"')));
console.log('Workspace export: tenant records, Live Chat data, file bytes, and credential filtering passed.');
