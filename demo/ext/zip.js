/* A small ZIP writer: files are stored as they are (videos and photos are already compressed). No library, no network. */
(function (root) {
  'use strict';
  const TABLE = new Uint32Array(256).map((x, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  const record = (size, fields) => {
    const v = new DataView(new ArrayBuffer(size));
    let at = 0;
    for (const [bytes, value] of fields) { if (bytes === 2) v.setUint16(at, value, true); else v.setUint32(at, value, true); at += bytes; }
    return new Uint8Array(v.buffer);
  };

  /** files: [{name, blob}] -> Blob of the .zip */
  async function zip(files, when) {
    const d = when || new Date(), enc = new TextEncoder(), used = new Set(), parts = [], central = [];
    const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = Math.max(0, d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    let offset = 0, dir = 0;
    for (const f of files) {
      let name = f.name;
      for (let i = 2; used.has(name.toLowerCase()); i++) name = f.name.replace(/(\.\w+)?$/, (x) => '-' + i + x);
      used.add(name.toLowerCase());
      const n = enc.encode(name), size = f.blob.size, crc = crc32(new Uint8Array(await f.blob.arrayBuffer()));
      // 0x0800: names are UTF-8. Method 0: stored.
      const common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, size], [4, size], [2, n.length], [2, 0]];
      parts.push(record(30, [[4, 0x04034b50]].concat(common)), n, f.blob);
      const entry = record(46, [[4, 0x02014b50], [2, 20]].concat(common, [[2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]));
      central.push(entry, n);
      offset += 30 + n.length + size;
      dir += entry.length + n.length;
    }
    const end = record(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dir], [4, offset], [2, 0]]);
    return new Blob(parts.concat(central, end), { type: 'application/zip' });
  }

  const api = { zip, crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WOFZip = api;
})(typeof self !== 'undefined' ? self : globalThis);
