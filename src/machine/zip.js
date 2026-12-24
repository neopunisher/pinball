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

// Unpack one file, stopping as soon as it grows past the size the zip claims for it.
async function inflate(raw, size) {
  const out = new Uint8Array(size);
  let at = 0;
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return at === size ? out : null;
    if (at + value.length > size) { reader.cancel().catch(() => {}); return null; }
    out.set(value, at);
    at += value.length;
  }
}

const MAX_TOTAL = 96 * 1024 * 1024; // refuse absurd archives (zip bombs)
const DAMAGED = 'is damaged. Download the zip again, or pack it again if it is yours';

/** What is in the zip, from the directory at its end: [{ name, method, crc, size, raw }]. */
function directory(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let end = u8.length - 22;
  while (end >= Math.max(0, u8.length - 65557) && dv.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0 || dv.getUint32(end, true) !== 0x06054b50) {
    if (!u8.length) throw new Error('the file is empty');
    throw new Error(td.decode(u8.subarray(0, 2)) === 'PK' ? 'the end of the zip is missing. Download it again, or pack it again if it is yours' : 'this file is not a zip');
  }
  const list = [];
  let total = 0;
  let p = dv.getUint32(end + 16, true);
  for (let n = dv.getUint16(end + 10, true); n > 0; n--) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new RangeError('no entry here');
    const [flags, method] = [dv.getUint16(p + 8, true), dv.getUint16(p + 10, true)];
    const [crc, packed, size] = [16, 20, 24].map((o) => dv.getUint32(p + o, true));
    const [nameLen, extra, comment] = [28, 30, 32].map((o) => dv.getUint16(p + o, true));
    const from = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, '/');
    p += 46 + nameLen + extra + comment;
    if (name.endsWith('/')) continue; // a folder
    if (name.startsWith('/') || name.split('/').includes('..')) throw new Error(`${name} would land outside of the machine's folder`);
    if (list.some((f) => f.name === name)) throw new Error(`${name} is in the zip twice`);
    if (flags & 1) throw new Error('the zip has a password. Pack it again without one');
    if (method !== 0 && method !== 8) throw new Error(`${name} is packed in a way this game cannot read (${method}). Pack it again as a normal zip`);
    if ((total += size) > MAX_TOTAL) throw new Error(`the zip is too large: a machine can have ${MAX_TOTAL / 1024 / 1024} MB unpacked`);
    const at = from + 30 + dv.getUint16(from + 26, true) + dv.getUint16(from + 28, true);
    list.push({ name, method, crc, size, raw: u8.subarray(at, at + packed) });
  }
  return list;
}

/** zip bytes → Map(path → Uint8Array), without the folders, and if you say which paths you want, only those. */
export async function unzip(input, only = /./) {
  let list;
  try {
    list = directory(input instanceof Uint8Array ? input : new Uint8Array(input));
  } catch (e) {
    throw e instanceof RangeError ? new Error(`this zip ${DAMAGED}`) : e; // it points at places it does not have
  }
  return new Map(await Promise.all(list.filter((f) => only.test(f.name)).map(async ({ name, method, crc, size, raw }) => {
    const data = method ? await inflate(raw, size).catch(() => null) : raw.slice();
    if (!data || crc32(data) !== crc) throw new Error(`${name} ${DAMAGED}`);
    return [name, data];
  })));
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
