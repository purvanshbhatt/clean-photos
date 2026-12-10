// Clean Photos core: read what a JPEG or PNG reveals, strip it without re-compressing, and zip the results.
// Works on Uint8Array bytes. No DOM, no network.
(function (root) {
  const u16 = (b, o, le) => le ? b[o] | b[o + 1] << 8 : b[o] << 8 | b[o + 1];
  const u32 = (b, o, le) => (le ? b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24 : b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
  const ascii = (b, o, n) => { let s = ''; for (let i = 0; i < n && o + i < b.length; i++) { const c = b[o + i]; if (!c) break; s += String.fromCharCode(c); } return s.trim(); };
  const startsWith = (b, o, str) => str.split('').every((c, i) => b[o + i] === c.charCodeAt(0));

  // ---------- EXIF (TIFF) ----------
  const TAGS = { 0x010F: 'make', 0x0110: 'model', 0x0131: 'software', 0x0132: 'modified', 0x0112: 'orientation', 0x013B: 'artist', 0x8298: 'copyright',
    0x9003: 'taken', 0xA434: 'lens', 0xA431: 'serial', 0xA420: 'imageId', 0x9010: 'offset' };
  function readTiff(b, t) { // t = offset of the TIFF header inside b
    const le = b[t] === 0x49; // 'II' little-endian, 'MM' big-endian
    if (u16(b, t + 2, le) !== 42) return {};
    const out = {}, seen = new Set();
    const val = (type, count, at) => {
      const size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][type] || 1, p = size * count > 4 ? t + u32(b, at, le) : at;
      if (p + size * count > b.length) return null;
      if (type === 2) return ascii(b, p, count);
      if (type === 3) return count === 1 ? u16(b, p, le) : Array.from({ length: count }, (_, i) => u16(b, p + 2 * i, le));
      if (type === 4) return u32(b, p, le);
      if (type === 5) return Array.from({ length: count }, (_, i) => u32(b, p + 8 * i, le) / (u32(b, p + 8 * i + 4, le) || 1));
      return null;
    };
    const ifd = (off, kind) => {
      if (!off || seen.has(off) || t + off + 2 > b.length) return; // guard against loops and truncation
      seen.add(off);
      const n = u16(b, t + off, le);
      for (let i = 0; i < n; i++) {
        const e = t + off + 2 + i * 12; if (e + 12 > b.length) return;
        const tag = u16(b, e, le), type = u16(b, e + 2, le), count = u32(b, e + 4, le);
        if (count > 1e5) continue;
        if (kind === 'gps') { out.gps = out.gps || {}; out.gps[tag] = val(type, count, e + 8); continue; }
        if (tag === 0x8769) ifd(u32(b, e + 8, le), 'exif');
        else if (tag === 0x8825) ifd(u32(b, e + 8, le), 'gps');
        else if (TAGS[tag]) out[TAGS[tag]] = val(type, count, e + 8);
      }
    };
    ifd(u32(b, t + 4, le), 'main');
    if (out.gps) {
      const g = out.gps, deg = v => Array.isArray(v) && v.length === 3 ? v[0] + v[1] / 60 + v[2] / 3600 : null;
      const lat = deg(g[2]), lon = deg(g[4]);
      out.location = lat == null || lon == null || (lat === 0 && lon === 0) ? null : { lat: g[1] === 'S' ? -lat : lat, lon: g[3] === 'W' ? -lon : lon, altitude: Array.isArray(g[6]) ? g[6][0] : null };
      delete out.gps;
    }
    return out;
  }

  // ---------- JPEG ----------
  function jpegSegments(b) {
    if (b[0] !== 0xFF || b[1] !== 0xD8) throw new Error('Not a JPEG file');
    const segs = []; let o = 2;
    while (o + 4 <= b.length) {
      if (b[o] !== 0xFF) throw new Error('Damaged JPEG');
      const m = b[o + 1];
      if (m === 0xFF) { o++; continue; } // fill byte
      if (m === 0xDA) { segs.push({ m, start: o, end: b.length }); break; } // start of scan: the rest is image data
      if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 0x01) { o += 2; continue; }
      const len = u16(b, o + 2);
      segs.push({ m, start: o, end: o + 2 + len });
      o += 2 + len;
    }
    return segs;
  }
  function readJpeg(b) {
    const info = { format: 'JPEG', extras: [] };
    for (const s of jpegSegments(b)) {
      const d = s.start + 4;
      if (s.m === 0xE1 && startsWith(b, d, 'Exif\0\0')) Object.assign(info, readTiff(b, d + 6));
      else if (s.m === 0xE1 && startsWith(b, d, 'http://ns.adobe.com/xap')) info.extras.push('XMP editing data');
      else if (s.m === 0xED) info.extras.push('IPTC caption and credit data');
      else if (s.m === 0xFE) info.extras.push('Comment');
      else if (s.m >= 0xC0 && s.m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(s.m)) { info.height = u16(b, d + 1); info.width = u16(b, d + 3); }
    }
    return info;
  }
  // A tiny EXIF block holding only the rotation, so stripped photos still display the right way up.
  function orientationApp1(o) {
    const t = [0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0, 0, 0];
    const body = [...'Exif\0\0'].map(c => c.charCodeAt(0)).concat(t), len = body.length + 2;
    return Uint8Array.from([0xFF, 0xE1, len >> 8, len & 255, ...body]);
  }
  // Remove EXIF, XMP, IPTC, comments and maker blocks without touching the compressed image.
  // Keeps JFIF (APP0), colour profiles (APP2 ICC) and Adobe colour info (APP14), which hold nothing personal.
  function stripJpeg(b) {
    const info = readJpeg(b), keep = [b.subarray(0, 2)];
    if (info.orientation > 1 && info.orientation <= 8) keep.push(orientationApp1(info.orientation));
    for (const s of jpegSegments(b)) {
      const drop = s.m === 0xE1 || s.m === 0xFE || (s.m >= 0xE3 && s.m <= 0xED) || s.m === 0xEF || (s.m === 0xE2 && !startsWith(b, s.start + 4, 'ICC_PROFILE'));
      if (!drop) keep.push(b.subarray(s.start, s.end));
    }
    const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
    let o = 0; for (const k of keep) { out.set(k, o); o += k.length; }
    return out;
  }

  // ---------- PNG ----------
  const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  function pngChunks(b) {
    if (!PNG_SIG.every((v, i) => b[i] === v)) throw new Error('Not a PNG file');
    const out = []; let o = 8;
    while (o + 12 <= b.length) {
      const len = u32(b, o), type = ascii(b, o + 4, 4);
      out.push({ type, start: o, end: o + 12 + len, data: o + 8, len });
      o += 12 + len;
      if (type === 'IEND') break;
    }
    return out;
  }
  const PNG_META = { tEXt: 'Text notes', iTXt: 'Text notes', zTXt: 'Compressed text notes', eXIf: 'EXIF data', tIME: 'Last-modified time' };
  function readPng(b) {
    const info = { format: 'PNG', extras: [] };
    for (const c of pngChunks(b)) {
      if (c.type === 'IHDR') { info.width = u32(b, c.data); info.height = u32(b, c.data + 4); }
      if (c.type === 'eXIf') Object.assign(info, readTiff(b, c.data));
      if (c.type === 'tEXt' || c.type === 'iTXt') { const k = ascii(b, c.data, 79); info.extras.push(`Text note "${k}"`); if (/^(Software|Author|Comment|Description)$/i.test(k)) info[k.toLowerCase()] = ascii(b, c.data + k.length + 1, Math.min(c.len - k.length - 1, 120)); }
      else if (PNG_META[c.type]) info.extras.push(PNG_META[c.type]);
    }
    return info;
  }
  function stripPng(b) {
    const keep = [b.subarray(0, 8), ...pngChunks(b).filter(c => !PNG_META[c.type]).map(c => b.subarray(c.start, c.end))];
    const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
    let o = 0; for (const k of keep) { out.set(k, o); o += k.length; }
    return out;
  }

  const kind = b => b[0] === 0xFF && b[1] === 0xD8 ? 'jpeg' : PNG_SIG.every((v, i) => b[i] === v) ? 'png' : null;
  const read = b => kind(b) === 'jpeg' ? readJpeg(b) : kind(b) === 'png' ? readPng(b) : null;
  const strip = b => kind(b) === 'jpeg' ? stripJpeg(b) : kind(b) === 'png' ? stripPng(b) : null;

  // What a stranger could learn, in plain words, most serious first.
  function findings(info) {
    if (!info) return [];
    const f = [];
    if (info.location) f.push({ level: 'bad', label: 'Exact location', value: `${info.location.lat.toFixed(5)}, ${info.location.lon.toFixed(5)}` });
    if (info.serial) f.push({ level: 'bad', label: 'Camera serial number', value: info.serial });
    if (info.artist) f.push({ level: 'warn', label: 'Owner name', value: info.artist });
    if (info.copyright) f.push({ level: 'warn', label: 'Copyright name', value: info.copyright });
    if (info.taken || info.modified) f.push({ level: 'warn', label: 'Date and time taken', value: (info.taken || info.modified).replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3') });
    if (info.make || info.model) f.push({ level: 'info', label: 'Phone or camera', value: [info.make, info.model].filter(Boolean).join(' ').replace(/^(\w+) \1/i, '$1') });
    if (info.lens) f.push({ level: 'info', label: 'Lens', value: info.lens });
    if (info.software) f.push({ level: 'info', label: 'Software', value: info.software });
    for (const e of info.extras || []) f.push({ level: 'info', label: 'Hidden extra', value: e });
    return f;
  }

  // ---------- ZIP (stored, no compression: photos are already compressed) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    const le16 = v => [v & 255, v >> 8 & 255], le32 = v => [v & 255, v >> 8 & 255, v >> 16 & 255, v >>> 24 & 255];
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.bytes), n = f.bytes.length;
      const common = [...le16(20), ...le16(0x0800), ...le16(0), ...le16(0), ...le16(0x21), ...le32(crc), ...le32(n), ...le32(n), ...le16(name.length), ...le16(0)];
      const local = Uint8Array.from([...le32(0x04034b50), ...common]);
      parts.push(local, name, f.bytes);
      central.push(Uint8Array.from([...le32(0x02014b50), ...le16(20), ...common, ...le16(0), ...le16(0), ...le16(0), ...le32(0), ...le32(off)]), name);
      off += local.length + name.length + n;
    }
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const end = Uint8Array.from([...le32(0x06054b50), 0, 0, 0, 0, ...le16(files.length), ...le16(files.length), ...le32(cdSize), ...le32(off), 0, 0]);
    const all = [...parts, ...central, end], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
    return out;
  }

  const CP = { read, strip, kind, findings, zip, crc32, readJpeg, stripJpeg, readPng, stripPng, jpegSegments };
  if (typeof module !== 'undefined') module.exports = CP; else root.CP = CP;
})(this);
