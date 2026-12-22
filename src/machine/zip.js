// Minimal zip reader / writer (stored + deflate) on the Compression Streams API, which both
// browsers and Node 18+ have built in. A machine package is one such zip.
const te = new TextEncoder();
const td = new TextDecoder();

let TABLE = null;
export function crc32(u8) {
  if (!TABLE) {
    TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function pipe(u8, transform) {
  const out = new Blob([u8]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

// Unpack one entry, stopping as soon as it grows past the size the zip claimed for it.
async function inflate(raw, size, name) {
  const out = new Uint8Array(size);
  let at = 0;
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > size) { reader.cancel().catch(() => {}); throw new Error(`${name} is bigger than the zip says`); }
    out.set(value, at);
    at += value.length;
  }
  if (at !== size) throw new Error(`${name} is smaller than the zip says`);
  return out;
}

const MAX_TOTAL = 96 * 1024 * 1024; // refuse absurd archives (zip bombs)

/** zip bytes → Map(path → Uint8Array). Directories are skipped. */
export async function unzip(input) {
  const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip file');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = new Map();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('corrupt zip directory');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true);
    const el = dv.getUint16(p + 30, true);
    const cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
    p += 46 + nl + el + cl;
    if (name.endsWith('/')) continue;
    if (name.startsWith('/') || name.split('/').includes('..')) throw new Error('unsafe path in zip: ' + name);
    total += usize;
    if (total > MAX_TOTAL) throw new Error('zip is too large');
    const dataAt = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    const raw = u8.subarray(dataAt, dataAt + csize);
    let data;
    if (method === 0) data = raw.slice();
    else if (method === 8) data = await inflate(raw, usize, name);
    else throw new Error(`unsupported zip compression (${method}) for ${name}`);
    if (files.has(name)) throw new Error(`${name} is in the zip twice`);
    files.set(name, data);
  }
  return files;
}

/** Map / object of path → Uint8Array | string → zip bytes. */
export async function zip(files) {
  const entries = files instanceof Map ? [...files] : Object.entries(files);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const parts = [];
  const dir = [];
  let offset = 0;
  for (const [name, value] of entries) {
    const data = typeof value === 'string' ? te.encode(value) : value;
    const nm = te.encode(name);
    const packed = await pipe(data, new CompressionStream('deflate-raw'));
    const store = packed.length >= data.length;
    const body = store ? data : packed;
    const crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x0800, true); // UTF-8 names
    head.setUint16(8, store ? 0 : 8, true);
    head.setUint16(10, 0, true);
    head.setUint16(12, 0x21, true); // fixed date so the same folder always packs to the same bytes
    head.setUint32(14, crc, true);
    head.setUint32(18, body.length, true);
    head.setUint32(22, data.length, true);
    head.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(head.buffer), nm, body);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, store ? 0 : 8, true);
    cd.setUint16(12, 0, true);
    cd.setUint16(14, 0x21, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, body.length, true);
    cd.setUint32(24, data.length, true);
    cd.setUint16(28, nm.length, true);
    cd.setUint32(42, offset, true);
    dir.push(new Uint8Array(cd.buffer), nm);
    offset += 30 + nm.length + body.length;
  }
  const dirSize = dir.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...dir, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let at = 0;
  for (const b of all) { out.set(b, at); at += b.length; }
  return out;
}
