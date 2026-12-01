import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { createZip } from '../src/zip.js';

const zip = createZip([
  { name: 'workspace/manifest.json', data: JSON.stringify({ ok: true }) },
  { name: 'attachments/example.txt', data: Buffer.from('EffDesk export ✓', 'utf8') }
]);
assert.equal(zip.readUInt32LE(0), 0x04034b50);
let offset = 0, found = [];
while (offset < zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
  const compressedSize = zip.readUInt32LE(offset + 18);
  const nameLength = zip.readUInt16LE(offset + 26);
  const extraLength = zip.readUInt16LE(offset + 28);
  const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
  const dataStart = offset + 30 + nameLength + extraLength;
  const data = inflateRawSync(zip.subarray(dataStart, dataStart + compressedSize));
  found.push([name, data.toString('utf8')]);
  offset = dataStart + compressedSize;
}
assert.deepEqual(found, [
  ['workspace/manifest.json', '{"ok":true}'],
  ['attachments/example.txt', 'EffDesk export ✓']
]);
assert.equal(zip.readUInt32LE(offset), 0x02014b50);
assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
assert.throws(() => createZip([{ name: '../escape.txt', data: 'no' }]), /Invalid ZIP entry path/);
assert.throws(() => createZip([{ name: 'same.txt', data: 'a' }, { name: 'same.txt', data: 'b' }]), /Duplicate ZIP entry/);
console.log('ZIP writer: UTF-8 names, DEFLATE payloads, directory records, and path validation passed.');
