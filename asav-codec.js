/* SEVEX6 ASAV codec — browser-side port of Save Garage's xboxsave.py.
 * ASAV container logic includes work adapted from gta6-ps5-to-victory by Noamb15 (MIT).
 * See LICENSE, NOTICE and CREDITS.md for the full provenance and licence notices.
 * No game keys are included in this file. Keys must be provided by the user and are verified by fingerprint.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SEVEXASAVCodec = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const HDR = 0x170;
  const TAG = 32;
  const SEED = 0x4bf672ed;
  const STORY_FLAGS = 0x180;
  const STORY_KIND = 1;
  const STORY_MODE = 3;
  const PS5 = 1;
  const XBOX = 2;
  const MAX_FILE = 32 * 1024 * 1024;
  const MAX_JSAV = 64 * 1024 * 1024;
  const MAX_KEY_FILE = 256 * 1024;
  const SGH_SIZE = 0x128;
  const SGH_VERSION = 6;
  const BLOB_DATA = "Save Game Data";
  const BLOB_HEADER = "Save Game Header";
  const SLOT_RE = /^SARC[0-9]{4}$/;
  const BODY_MAGIC = new TextEncoder().encode("{\"CodeSaveBlocks\":[");
  const KEYS_FINGERPRINT = "b988fa760a79070220eefecbf274a5fc549f49d4d983a1d54cb6ac878ec09ebb";
  const K256 = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);

  class XboxSaveError extends Error {
    constructor(code, detail) {
      super(code + (detail ? ": " + detail : ""));
      this.name = "XboxSaveError";
      this.code = code;
      this.detail = detail || "";
    }
  }

  function fail(code, detail) {
    throw new XboxSaveError(code, detail);
  }

  function asBytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    throw new TypeError("Expected bytes or an ArrayBuffer.");
  }

  function concatBytes() {
    const parts = Array.from(arguments, asBytes);
    const total = parts.reduce((n, p) => n + p.length, 0);
    const out = new Uint8Array(total);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  function hexBytes(value) {
    const s = String(value || "").replace(/\s+/g, "");
    if (!/^(?:[0-9a-fA-F]{2})+$/.test(s)) throw new Error("Invalid hexadecimal byte string.");
    const out = new Uint8Array(s.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function toHex(bytes) {
    return Array.from(asBytes(bytes), b => b.toString(16).padStart(2, "0")).join("");
  }

  function getCrypto() {
    if (!root.crypto || !root.crypto.subtle) throw new Error("WebCrypto non è disponibile: apri SEVEX6 in un contesto HTTPS aggiornato.");
    return root.crypto;
  }

  async function sha256(data) {
    return new Uint8Array(await getCrypto().subtle.digest("SHA-256", asBytes(data)));
  }

  function equalBytes(a, b) {
    a = asBytes(a); b = asBytes(b);
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  function joaatSigned(data, seed) {
    const bytes = asBytes(data);
    let x = seed === undefined ? SEED : seed >>> 0;
    for (let i = 0; i < bytes.length; i++) {
      const c = bytes[i] > 127 ? bytes[i] - 256 : bytes[i];
      x = (x + c) >>> 0;
      x = (x + (x << 10)) >>> 0;
      x ^= x >>> 6;
    }
    x = (x + (x << 3)) >>> 0;
    x ^= x >>> 11;
    x = (x + (x << 15)) >>> 0;
    return x >>> 0;
  }

  function headerChecksum(raw) {
    const bytes = asBytes(raw);
    if (bytes.length < HDR) fail("xbox_bad_header", "incomplete ASAV header");
    const header = bytes.slice(0, HDR);
    header.fill(0, 0x160, 0x164);
    return joaatSigned(header);
  }

  function parseHeader(raw) {
    const bytes = asBytes(raw);
    if (bytes.length < HDR || bytes[0] !== 0x41 || bytes[1] !== 0x53 || bytes[2] !== 0x41 || bytes[3] !== 0x56) {
      fail("xbox_not_a_save", "no ASAV header");
    }
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const titleBytes = bytes.subarray(0x28, 0x128);
    let title = new TextDecoder("utf-16le", { fatal: false }).decode(titleBytes);
    title = title.split("\0", 1)[0];
    let slot = "";
    const slotBytes = bytes.subarray(0x128, 0x150);
    let slotEnd = slotBytes.indexOf(0);
    if (slotEnd < 0) slotEnd = slotBytes.length;
    slot = new TextDecoder("ascii").decode(slotBytes.subarray(0, slotEnd));
    if (v.getUint32(20, true) !== HDR) fail("xbox_bad_header", "header size 0x" + v.getUint32(20, true).toString(16));
    const timeRaw = v.getBigUint64(0x20, true);
    return {
      version: v.getUint32(4, true),
      kind: v.getUint32(8, true),
      mode: v.getUint32(12, true),
      flags: v.getUint32(16, true),
      headerSize: v.getUint32(20, true),
      clear: v.getUint32(24, true),
      decoded: v.getUint32(28, true),
      time: Number(timeRaw),
      title,
      slot,
      autosave: v.getUint32(0x150, true),
      listParam: v.getUint32(0x154, true),
      percent: v.getFloat32(0x158, true),
      index: v.getUint32(0x15c, true),
      checksum: v.getUint32(0x160, true),
      end: v.getUint32(0x168, true),
      checksumOk: v.getUint32(0x160, true) === headerChecksum(bytes)
    };
  }

  function checkStoryHeader(h, rawLength, sizes) {
    const checkSizes = sizes !== false;
    if (h.version !== PS5 && h.version !== XBOX) fail("xbox_unknown_version", "ASAV version " + h.version);
    if (h.kind !== STORY_KIND || !SLOT_RE.test(h.slot)) {
      fail("xbox_not_story", "kind " + h.kind + ", slot " + JSON.stringify(h.slot) + ": only story saves are read");
    }
    if (h.flags !== STORY_FLAGS || h.mode !== STORY_MODE) {
      fail("xbox_unknown_flags", "flags 0x" + h.flags.toString(16) + ", mode " + h.mode);
    }
    if (!h.checksumOk) fail("xbox_bad_checksum", "the header checksum does not match");
    if (!checkSizes) return;
    if (h.headerSize !== HDR || h.end < HDR + 16 + TAG || (h.end - HDR - TAG) % 16 !== 0) {
      fail("xbox_bad_header", "invalid header or logical end");
    }
    if (rawLength !== undefined && h.end > rawLength) {
      fail("xbox_truncated", "the header says " + h.end + " bytes, the file has " + rawLength);
    }
    if (!(HDR < h.clear && h.clear <= h.end - TAG) || !(HDR < h.decoded && h.decoded <= HDR + MAX_JSAV)) {
      fail("xbox_bad_header", "invalid packed or decoded sizes");
    }
  }

  function parseKeyDocument(input) {
    const text = typeof input === "string" ? input : new TextDecoder().decode(asBytes(input));
    if (text.length > MAX_KEY_FILE) fail("xbox_keys_unknown", "file too big");
    try {
      const doc = JSON.parse(text);
      if (doc && typeof doc === "object" && !Array.isArray(doc)) {
        return {
          key: hexBytes(doc.key),
          counter: hexBytes(doc.counter),
          inner: Array.from(doc.inner || [], w => typeof w === "string" ? parseInt(w.replace(/^0x/i, ""), 16) : Number(w)),
          outer: Array.from(doc.outer || [], w => typeof w === "string" ? parseInt(w.replace(/^0x/i, ""), 16) : Number(w))
        };
      }
    } catch (e) {
      if (e instanceof XboxSaveError) throw e;
    }
    function pyHex(name) {
      const re = new RegExp("^" + name + "\\s*=\\s*bytes\\.fromhex\\(\\s*['\"]([0-9a-fA-F]+)['\"]\\s*\\)", "m");
      const m = text.match(re);
      if (!m) throw new Error("Missing " + name);
      return hexBytes(m[1]);
    }
    function pyWords(name) {
      const re = new RegExp("^" + name + "\\s*=\\s*\\(([^)]*)\\)", "m");
      const m = text.match(re);
      if (!m) throw new Error("Missing " + name);
      return Array.from(m[1].matchAll(/0[xX]([0-9a-fA-F]{1,8})\b/g), x => parseInt(x[1], 16));
    }
    try {
      return { key: pyHex("SAVE_KEY"), counter: pyHex("INITIAL_COUNTER"), inner: pyWords("INNER_STATE"), outer: pyWords("OUTER_STATE") };
    } catch (e) {
      fail("xbox_keys_unknown", "no key values found in the selected file");
    }
  }

  async function keysFingerprint(keys) {
    const words = new Uint8Array(64);
    const dv = new DataView(words.buffer);
    for (let i = 0; i < 8; i++) dv.setUint32(i * 4, keys.inner[i] >>> 0, false);
    for (let i = 0; i < 8; i++) dv.setUint32(32 + i * 4, keys.outer[i] >>> 0, false);
    const prefix = new TextEncoder().encode("save-garage xbox keys v1\0");
    return toHex(await sha256(concatBytes(prefix, keys.key, keys.counter, words)));
  }

  async function parseKeys(input, options) {
    const verify = !options || options.verify !== false;
    const k = parseKeyDocument(input);
    if (k.key.length !== 32 || k.counter.length !== 16 || k.inner.length !== 8 || k.outer.length !== 8 ||
        !k.inner.concat(k.outer).every(w => Number.isInteger(w) && w >= 0 && w <= 0xffffffff)) {
      fail("xbox_keys_unknown", "wrong key sizes");
    }
    const fingerprint = await keysFingerprint(k);
    if (verify && fingerprint !== KEYS_FINGERPRINT) fail("xbox_keys_unknown", "these are not the values the game uses");
    return Object.freeze({ key: k.key, counter: k.counter, inner: k.inner, outer: k.outer, fingerprint });
  }

  function requireKeys(keys) {
    if (!keys) fail("xbox_keys_missing", "the save is encrypted and no key file was given");
    if (keys.key.length !== 32 || keys.counter.length !== 16 || keys.inner.length !== 8 || keys.outer.length !== 8) {
      fail("xbox_keys_unknown", "wrong key sizes");
    }
    return keys;
  }

  async function ctrCrypt(keys, data) {
    keys = requireKeys(keys);
    const key = await getCrypto().subtle.importKey("raw", keys.key, { name: "AES-CTR" }, false, ["encrypt"]);
    const result = await getCrypto().subtle.encrypt(
      { name: "AES-CTR", counter: keys.counter, length: 128 },
      key,
      asBytes(data)
    );
    return new Uint8Array(result);
  }

  function pkcs7Pad(data) {
    const bytes = asBytes(data);
    const n = 16 - (bytes.length % 16);
    const out = new Uint8Array(bytes.length + n);
    out.set(bytes);
    out.fill(n, bytes.length);
    return out;
  }

  function pkcs7Unpad(data) {
    const bytes = asBytes(data);
    if (!bytes.length || bytes.length % 16) return null;
    const n = bytes[bytes.length - 1];
    if (n < 1 || n > 16) return null;
    for (let i = bytes.length - n; i < bytes.length; i++) if (bytes[i] !== n) return null;
    return bytes.slice(0, bytes.length - n);
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Blocks(state, data) {
    const bytes = asBytes(data);
    if (bytes.length % 64) throw new RangeError("SHA-256 compression input must be block-aligned.");
    let [a0,b0,c0,d0,e0,f0,g0,h0] = state.map(x => x >>> 0);
    for (let off = 0; off < bytes.length; off += 64) {
      const w = new Uint32Array(64);
      const dv = new DataView(bytes.buffer, bytes.byteOffset + off, 64);
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(i * 4, false);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3);
        const s1 = rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a=a0,b=b0,c=c0,d=d0,e=e0,f=f0,g=g0,h=h0;
      for (let i = 0; i < 64; i++) {
        const s1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
        const ch = g ^ (e & (f ^ g));
        const t1 = (h + s1 + ch + K256[i] + w[i]) >>> 0;
        const s0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
        const maj = (a & b) | (c & (a | b));
        const t2 = (s0 + maj) >>> 0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      a0=(a0+a)>>>0; b0=(b0+b)>>>0; c0=(c0+c)>>>0; d0=(d0+d)>>>0;
      e0=(e0+e)>>>0; f0=(f0+f)>>>0; g0=(g0+g)>>>0; h0=(h0+h)>>>0;
    }
    return [a0,b0,c0,d0,e0,f0,g0,h0];
  }

  function wordsToBytes(words) {
    const out = new Uint8Array(words.length * 4);
    const dv = new DataView(out.buffer);
    words.forEach((w, i) => dv.setUint32(i * 4, w >>> 0, false));
    return out;
  }

  function sha256Resume(state, message) {
    const bytes = asBytes(message);
    const total = 64 + bytes.length;
    const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    new DataView(padded.buffer).setBigUint64(paddedLength - 8, BigInt(total) * 8n, false);
    return wordsToBytes(sha256Blocks(state, padded));
  }

  function saveTag(keys, covered) {
    return sha256Resume(keys.outer, sha256Resume(keys.inner, covered));
  }

  function readU32LE(bytes, at) {
    return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  }

  function lz4Decompress(source, limit) {
    const src = asBytes(source);
    const max = limit === undefined ? MAX_JSAV : limit;
    if (!Number.isSafeInteger(max) || max < 0 || max > MAX_JSAV) fail("xbox_bad_lz4", "invalid output limit");
    const out = new Uint8Array(max);
    let i = 0, length = 0;
    function extendedLength(base) {
      let value = base;
      if (base === 15) {
        let b;
        do {
          if (i >= src.length) fail("xbox_bad_lz4", "the block ends in a length extension");
          b = src[i++];
          value += b;
          if (!Number.isSafeInteger(value) || value > max) fail("xbox_bad_lz4", "unpacks past the output limit");
        } while (b === 255);
      }
      return value;
    }
    while (i < src.length) {
      const token = src[i++];
      const literals = extendedLength(token >>> 4);
      if (i + literals > src.length) fail("xbox_bad_lz4", "literals run past the end");
      if (length + literals > max) fail("xbox_bad_lz4", "unpacks past the output limit");
      out.set(src.subarray(i, i + literals), length);
      length += literals;
      i += literals;
      if (i === src.length) break;
      if (i + 2 > src.length) fail("xbox_bad_lz4", "missing match offset");
      const offset = src[i] | (src[i + 1] << 8);
      i += 2;
      const match = extendedLength(token & 15) + 4;
      if (!offset || offset > length) fail("xbox_bad_lz4", "invalid match offset");
      if (length + match > max) fail("xbox_bad_lz4", "unpacks past the output limit");
      for (let j = 0; j < match; j++) out[length + j] = out[length - offset + j];
      length += match;
    }
    return out.slice(0, length);
  }

  function pushLength(out, value) {
    while (value >= 255) { out.push(255); value -= 255; }
    out.push(value);
  }

  function lz4Compress(source) {
    const src = asBytes(source);
    const n = src.length;
    const out = [];
    let anchor = 0, p = 0;
    const lastMatch = n - 12, endMatch = n - 5;
    const table = new Map();
    while (p < lastMatch) {
      const key = readU32LE(src, p);
      const candidate = table.get(key);
      table.set(key, p);
      if (candidate === undefined || p - candidate > 65535) { p++; continue; }
      let matchLength = 4;
      const cap = endMatch - p;
      while (matchLength < cap && src[candidate + matchLength] === src[p + matchLength]) matchLength++;
      const literalLength = p - anchor;
      out.push((Math.min(literalLength, 15) << 4) | Math.min(matchLength - 4, 15));
      if (literalLength >= 15) pushLength(out, literalLength - 15);
      for (let j = anchor; j < p; j++) out.push(src[j]);
      const offset = p - candidate;
      out.push(offset & 255, (offset >>> 8) & 255);
      if (matchLength - 4 >= 15) pushLength(out, matchLength - 19);
      p += matchLength;
      anchor = p;
      if (p - 2 < lastMatch) table.set(readU32LE(src, p - 2), p - 2);
    }
    const literals = n - anchor;
    out.push(Math.min(literals, 15) << 4);
    if (literals >= 15) pushLength(out, literals - 15);
    for (let j = anchor; j < n; j++) out.push(src[j]);
    return new Uint8Array(out);
  }

  function indexOfBytes(haystack, needle) {
    outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
      for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer;
      return i;
    }
    return -1;
  }

  function checkJsav(input) {
    const b = asBytes(input);
    if (b.length < 16 || b[0] !== 0x4a || b[1] !== 0x53 || b[2] !== 0x41 || b[3] !== 0x56) {
      fail("xbox_not_jsav", "the content is not JSAV");
    }
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const version = v.getUint32(4, true);
    const nCode = v.getUint32(8, true);
    const nScript = v.getUint32(12, true);
    if (version !== 3) fail("xbox_bad_jsav", "JSAV version " + version);
    const count = nCode + nScript;
    if (!count || count > 4096 || 16 + 20 * count > b.length) fail("xbox_bad_jsav", count + " index entries");
    for (let k = 0; k < count; k++) {
      const at = 16 + 20 * k;
      const hash = v.getUint32(at, true);
      const off = v.getUint32(at + 12, true);
      const size = v.getUint32(at + 16, true);
      if (off < 16 + 20 * count || off + size > b.length) fail("xbox_bad_jsav", "index entry " + k + " points outside the file");
      let block, first = null;
      try {
        block = JSON.parse(new TextDecoder().decode(b.subarray(off, off + size)));
        const outer = block && Object.keys(block)[0];
        const inner = outer && block[outer];
        first = inner && typeof inner === "object" ? Object.keys(inner)[0] : null;
      } catch (_) {}
      if (first !== "$0x" + hash.toString(16).padStart(8, "0")) {
        fail("xbox_bad_jsav", "section " + hash.toString(16) + " does not hold its own block");
      }
    }
    const bodyAt = indexOfBytes(b, BODY_MAGIC);
    if (bodyAt < 0) fail("xbox_bad_jsav", "no JSON body");
    let end = b.length;
    while (end > bodyAt && b[end - 1] === 0) end--;
    let doc;
    try { doc = JSON.parse(new TextDecoder().decode(b.subarray(bodyAt, end))); }
    catch (e) { fail("xbox_bad_jsav", "the JSON body does not parse"); }
    const code = Array.isArray(doc.CodeSaveBlocks) ? doc.CodeSaveBlocks.length : -1;
    const script = Array.isArray(doc.ScriptSaveBlocks) ? doc.ScriptSaveBlocks.length : -1;
    if (code !== nCode || script !== nScript) fail("xbox_bad_jsav", "the body and the index disagree");
    return { codeBlocks: nCode, scriptBlocks: nScript };
  }

  async function decode(input, keys, options) {
    const raw = asBytes(input);
    if (raw.length > MAX_FILE) fail("xbox_too_big", raw.length + " bytes");
    const h = parseHeader(raw);
    checkStoryHeader(h, raw.length, true);
    requireKeys(keys);
    const checkTag = !options || options.checkTag !== false;
    if (checkTag && !equalBytes(saveTag(keys, raw.subarray(0, h.end - TAG)), raw.subarray(h.end - TAG, h.end))) {
      fail("xbox_bad_tag", "the integrity trailer does not match");
    }
    const encrypted = raw.subarray(HDR, h.end - TAG);
    const unpacked = pkcs7Unpad(await ctrCrypt(keys, encrypted));
    if (!unpacked) fail("xbox_bad_padding", "the decrypted data has no valid padding");
    if (HDR + unpacked.length !== h.clear) fail("xbox_size_mismatch", "packed size does not match the header");
    const jsav = lz4Decompress(unpacked, h.decoded - HDR);
    if (HDR + jsav.length !== h.decoded) fail("xbox_size_mismatch", "unpacked size does not match the header");
    const counts = checkJsav(jsav);
    return { jsav, header: h, counts };
  }

  async function seal(header, ciphertext, keys) {
    const head = asBytes(header).slice(0, HDR);
    const ct = asBytes(ciphertext);
    const v = new DataView(head.buffer);
    v.setUint32(0x168, HDR + ct.length + TAG, true);
    v.setUint32(0x160, 0, true);
    v.setUint32(0x160, headerChecksum(head), true);
    const covered = concatBytes(head, ct);
    return concatBytes(covered, saveTag(keys, covered));
  }

  async function encode(jsavInput, templateInput, keys, version) {
    const jsav = asBytes(jsavInput);
    const template = asBytes(templateInput);
    if (template.length < HDR) fail("xbox_bad_header", "template header is incomplete");
    const th = parseHeader(template);
    checkStoryHeader(th, undefined, false);
    const targetVersion = version === undefined ? th.version : version;
    if (targetVersion !== PS5 && targetVersion !== XBOX) fail("xbox_unknown_version", "ASAV version " + targetVersion);
    checkJsav(jsav);
    if (jsav.length > MAX_JSAV) fail("xbox_too_big", jsav.length + " bytes");
    requireKeys(keys);
    const compressed = lz4Compress(jsav);
    const header = template.slice(0, HDR);
    const dv = new DataView(header.buffer);
    dv.setUint32(4, targetVersion, true);
    dv.setUint32(0x18, HDR + compressed.length, true);
    dv.setUint32(0x1c, HDR + jsav.length, true);
    const ciphertext = await ctrCrypt(keys, pkcs7Pad(compressed));
    const result = await seal(header, ciphertext, keys);
    const verified = await decode(result, keys, { checkTag: false });
    if (!equalBytes(verified.jsav, jsav) || verified.header.version !== targetVersion) {
      fail("xbox_verify_failed", "the new container did not give the save back");
    }
    return result;
  }

  function sghChain(header) {
    let x = 0;
    for (const [lo, hi] of [[0x10,0x18],[0x24,0x124],[0x18,0x1c],[0x1c,0x20],[0x20,0x24],[0x08,0x0c]]) {
      x = joaatSigned(asBytes(header).subarray(lo, hi), x);
    }
    return x;
  }

  function saveGameHeader(data) {
    const raw = asBytes(data);
    const h = parseHeader(raw);
    checkStoryHeader(h, raw.length, true);
    if (h.version !== XBOX || raw.length !== h.end) {
      fail("xbox_bad_header", "Save Game Header requires an Xbox container ending at its declared logical end");
    }
    const header = new Uint8Array(SGH_SIZE);
    const v = new DataView(header.buffer);
    v.setUint32(0, SGH_VERSION, true);
    v.setUint32(4, raw.length, true);
    v.setUint32(8, joaatSigned(raw, 0), true);
    header.set(raw.subarray(0x20,0x28), 0x10);
    header.set(raw.subarray(0x154,0x158), 0x18);
    header.set(raw.subarray(0x18,0x20), 0x1c);
    header.set(raw.subarray(0x28,0x128), 0x24);
    v.setUint32(0x0c, sghChain(header), true);
    return header;
  }

  function readSaveGameHeader(input) {
    const b = asBytes(input);
    if (b.length !== SGH_SIZE) fail("xbox_bad_header_blob", b.length + " bytes, not " + SGH_SIZE);
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const title = new TextDecoder("utf-16le").decode(b.subarray(0x24,0x124)).split("\\0",1)[0];
    return {
      version:v.getUint32(0,true), dataSize:v.getUint32(4,true), dataHash:v.getUint32(8,true),
      chain:v.getUint32(0x0c,true), time:Number(v.getBigUint64(0x10,true)),
      listParam:v.getUint32(0x18,true), clear:v.getUint32(0x1c,true), decoded:v.getUint32(0x20,true),
      title, chainOk:v.getUint32(0x0c,true)===sghChain(b)
    };
  }

  function checkSaveGameHeader(blob, data) {
    return equalBytes(blob, saveGameHeader(data));
  }

  function unwrapSlayer(input) {
    const b = asBytes(input);
    const magic = [0x53,0x4c,0x41,0x59,0x45,0x52,0x31,0x00];
    if (b.length < 12 || !magic.every((x,i)=>b[i]===x)) return null;
    let at = 12;
    const v = new DataView(b.buffer,b.byteOffset,b.byteLength);
    while (at + 4 <= b.length) {
      const nameLength = v.getUint32(at,true);
      at += 4;
      if (nameLength > b.length - at) return null;
      at += nameLength;
      if (at + 8 > b.length) return null;
      const sizeBig = v.getBigUint64(at,true);
      at += 8;
      if (sizeBig > BigInt(b.length - at)) return null;
      const size = Number(sizeBig);
      if (size >= 4 && b[at]===0x41 && b[at+1]===0x53 && b[at+2]===0x41 && b[at+3]===0x56) {
        return b.slice(at,at+size);
      }
      at += size;
    }
    return null;
  }

  function zipEntryName(slot) {
    if (!SLOT_RE.test(slot)) fail("xbox_bad_header", "invalid slot name");
    return slot;
  }

  function detect(input) {
    try {
      const h = parseHeader(input);
      checkStoryHeader(h, asBytes(input).length, true);
      return { recognized: true, header: h, platform: h.version === XBOX ? "xbox" : "ps5", slot: h.slot };
    } catch (error) {
      return { recognized: false, error: error instanceof XboxSaveError ? error.code : "xbox_not_a_save", detail: error.message };
    }
  }

  return Object.freeze({
    HDR, TAG, MAX_FILE, MAX_JSAV, KEYS_FINGERPRINT,
    XboxSaveError, parseHeader, headerChecksum, joaatSigned, checkStoryHeader,
    parseKeys, keysFingerprint, pkcs7Pad, pkcs7Unpad, lz4Compress, lz4Decompress,
    checkJsav, decode, encode, saveTag, saveGameHeader, readSaveGameHeader, checkSaveGameHeader, unwrapSlayer, detect, toHex, zipEntryName
  });
});
