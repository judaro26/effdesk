// Build a standards-compliant ZIP archive without buffering base64 or adding a runtime dependency.
import { deflateRawSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
const crc32 = bytes => {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const dosDateTime = date => {
  const d = date instanceof Date ? date : new Date();
  const year = Math.max(1980, d.getFullYear());
  return { date: ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2) };
};
const safePath = value => {
  const path = String(value || '').replace(/\\\\/g, '/').replace(/^\\/+/, '');
  if (!path || path.split('/').some(part => !part || part === '.' || part === '..') || /[\\u0000-\\u001f]/.test(path)) throw new Error('Invalid ZIP entry path.');
  return path;
};

// entries: [{ name, data }]. Data may be a string, Buffer, or Uint8Array.
export function createZip(entries, { date = new Date() } = {}) {
  if (!Array.isArray(entries) || entries.length > 65535) throw new Error('ZIP entry count exceeds the supported limit.');
  const local = [], central = [];
  let offset = 0;
  const names = new Set();
  for (const entry of entries) {
    const name = safePath(entry.name);
    if (names.has(name)) throw new Error('Duplicate ZIP entry path.');
    names.add(name);
    const nameBytes = Buffer.from(name, 'utf8');
    const input = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data ?? '');
    const compressed = deflateRawSync(input);
    if (input.length > 0xffffffff || compressed.length > 0xffffffff || offset > 0xffffffff) throw new Error('ZIP64 archives are not supported.');
    const crc = crc32(input), stamp = dosDateTime(date);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    header.writeUInt16LE(8, 8); // DEFLATE
    header.writeUInt16LE(stamp.time, 10);
    header.writeUInt16LE(stamp.date, 12);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(input.length, 22);
    header.writeUInt16LE(nameBytes.length, 26);
    header.writeUInt16LE(0, 28);
    const localRecord = Buffer.concat([header, nameBytes, compressed]);
    local.push(localRecord);

    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(0x0314, 4); // Unix, ZIP 2.0
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(8, 10);
    dir.writeUInt16LE(stamp.time, 12);
    dir.writeUInt16LE(stamp.date, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(compressed.length, 20);
    dir.writeUInt32LE(input.length, 24);
    dir.writeUInt16LE(nameBytes.length, 28);
    dir.writeUInt16LE(0, 30);
    dir.writeUInt16LE(0, 32);
    dir.writeUInt16LE(0, 34);
    dir.writeUInt16LE(0, 36);
    dir.writeUInt32LE(0, 38);
    dir.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([dir, nameBytes]));
    offset += localRecord.length;
  }
  const centralBytes = Buffer.concat(central);
  if (centralBytes.length > 0xffffffff || offset + centralBytes.length > 0xffffffff) throw new Error('ZIP64 archives are not supported.');
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...local, centralBytes, end]);
}
