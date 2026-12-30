"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
if (!globalThis.crypto) globalThis.crypto = crypto.webcrypto;

const codec = require("../asav-codec.js");
const enc = new TextEncoder();

function makeJsav() {
  const block = enc.encode(JSON.stringify({ block: { "$0x12345678": { value: 1 } } }));
  const body = enc.encode(JSON.stringify({ CodeSaveBlocks: [{}], ScriptSaveBlocks: [] }));
  const offset = 36;
  const out = new Uint8Array(offset + block.length + body.length);
  out.set(enc.encode("JSAV"), 0);
  const v = new DataView(out.buffer);
  v.setUint32(4, 3, true);
  v.setUint32(8, 1, true);
  v.setUint32(12, 0, true);
  v.setUint32(16, 0x12345678, true);
  v.setUint32(20, 0, true);
  v.setUint32(24, 0, true);
  v.setUint32(28, offset, true);
  v.setUint32(32, block.length, true);
  out.set(block, offset);
  out.set(body, offset + block.length);
  return out;
}

function makeKeys() {
  return {
    key: new Uint8Array(32).map((_, i) => (i * 13 + 7) & 255),
    counter: new Uint8Array(16).map((_, i) => (i * 5 + 3) & 255),
    inner: [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],
    outer: [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]
  };
}

function makeTemplate() {
  const out = new Uint8Array(codec.HDR);
  out.set(enc.encode("ASAV"), 0);
  const v = new DataView(out.buffer);
  v.setUint32(4, 2, true);
  v.setUint32(8, 1, true);
  v.setUint32(12, 3, true);
  v.setUint32(16, 0x180, true);
  v.setUint32(20, codec.HDR, true);
  v.setUint32(24, codec.HDR + 100, true);
  v.setUint32(28, codec.HDR + 200, true);
  v.setBigUint64(32, 1790000000n, true);
  const title = "SEVEX6 Test Save";
  for (let i = 0; i < title.length; i++) v.setUint16(0x28 + i * 2, title.charCodeAt(i), true);
  out.set(enc.encode("SARC0003"), 0x128);
  v.setUint32(0x150, 0, true);
  v.setUint32(0x154, 7, true);
  v.setFloat32(0x158, 75.5, true);
  v.setUint32(0x15c, 3, true);
  v.setUint32(0x168, codec.HDR + 48, true);
  v.setUint32(0x160, codec.headerChecksum(out), true);
  return out;
}

test("LZ4 compress/decompress round-trips empty, short, repetitive and mixed data", () => {
  const samples = [
    new Uint8Array(),
    enc.encode("SEVEX6"),
    new Uint8Array(8192).fill(65),
    Uint8Array.from({ length: 32768 }, (_, i) => (i * 31 + (i >>> 4)) & 255)
  ];
  for (const sample of samples) {
    const packed = codec.lz4Compress(sample);
    assert.deepEqual(codec.lz4Decompress(packed, Math.max(sample.length, 1)), sample);
  }
});

test("rejects malformed LZ4 extensions and out-of-range match offsets", () => {
  assert.throws(() => codec.lz4Decompress(Uint8Array.from([0xf0]), 64), e => e.code === "xbox_bad_lz4");
  assert.throws(() => codec.lz4Decompress(Uint8Array.from([0x00,0x01,0x00]), 64), e => e.code === "xbox_bad_lz4");
});

test("encodes and decodes an Xbox ASAV save entirely in memory", async () => {
  const jsav = makeJsav();
  const keys = makeKeys();
  const template = makeTemplate();
  const encoded = await codec.encode(jsav, template, keys, 2);
  const decoded = await codec.decode(encoded, keys);
  assert.deepEqual(decoded.jsav, jsav);
  assert.equal(decoded.header.version, 2);
  assert.equal(decoded.header.slot, "SARC0003");
  assert.equal(decoded.header.title, "SEVEX6 Test Save");
  assert.deepEqual(decoded.counts, { codeBlocks: 1, scriptBlocks: 0 });
  assert.equal(codec.detect(encoded).recognized, true);
});

test("can encode the same JSAV for the PS5 container version", async () => {
  const encoded = await codec.encode(makeJsav(), makeTemplate(), makeKeys(), 1);
  const decoded = await codec.decode(encoded, makeKeys());
  assert.equal(decoded.header.version, 1);
});

test("detects payload tampering through the integrity trailer", async () => {
  const encoded = await codec.encode(makeJsav(), makeTemplate(), makeKeys(), 2);
  const changed = encoded.slice();
  changed[codec.HDR + 2] ^= 0x40;
  await assert.rejects(() => codec.decode(changed, makeKeys()), e => e.code === "xbox_bad_tag");
});

test("rejects invalid key dimensions and bad JSAV indexes", async () => {
  await assert.rejects(
    () => codec.encode(makeJsav(), makeTemplate(), { key: new Uint8Array(8), counter: new Uint8Array(16), inner: [], outer: [] }, 2),
    e => e.code === "xbox_keys_unknown"
  );
  const invalid = makeJsav();
  new DataView(invalid.buffer).setUint32(28, invalid.length + 10, true);
  assert.throws(() => codec.checkJsav(invalid), e => e.code === "xbox_bad_jsav");
});

test("creates and validates the Xbox Save Game Header companion blob", async () => {
  const encoded = await codec.encode(makeJsav(), makeTemplate(), makeKeys(), 2);
  const header = codec.saveGameHeader(encoded);
  const parsed = codec.readSaveGameHeader(header);
  assert.equal(header.length, 0x128);
  assert.equal(parsed.version, 6);
  assert.equal(parsed.dataSize, encoded.length);
  assert.equal(parsed.title, "SEVEX6 Test Save");
  assert.equal(parsed.chainOk, true);
  assert.equal(codec.checkSaveGameHeader(header, encoded), true);
});

test("extracts an ASAV container from a SLAYER archive", async () => {
  const encoded = await codec.encode(makeJsav(), makeTemplate(), makeKeys(), 2);
  const name = enc.encode("SARC0003");
  const archive = new Uint8Array(12 + 4 + name.length + 8 + encoded.length);
  archive.set(enc.encode("SLAYER1\0"), 0);
  const v = new DataView(archive.buffer);
  v.setUint32(8, 1, true);
  v.setUint32(12, name.length, true);
  archive.set(name, 16);
  v.setBigUint64(16 + name.length, BigInt(encoded.length), true);
  archive.set(encoded, 24 + name.length);
  assert.deepEqual(codec.unwrapSlayer(archive), encoded);
});

test("parses a user-supplied JSON key file without persisting it", async () => {
  const keys = makeKeys();
  const doc = JSON.stringify({
    key: codec.toHex(keys.key),
    counter: codec.toHex(keys.counter),
    inner: keys.inner.map(x => x.toString(16).padStart(8, "0")),
    outer: keys.outer.map(x => x.toString(16).padStart(8, "0"))
  });
  const parsed = await codec.parseKeys(doc, { verify: false });
  assert.deepEqual(parsed.key, keys.key);
  assert.match(parsed.fingerprint, /^[0-9a-f]{64}$/);
});

test("the PWA loads and caches the local ASAV codec", () => {
  const root = require("node:path").join(__dirname, "..");
  const html = require("node:fs").readFileSync(require("node:path").join(root, "index.html"), "utf8");
  const worker = require("node:fs").readFileSync(require("node:path").join(root, "sw.js"), "utf8");
  assert.match(html, /<script src="\.\/asav-codec\.js"><\/script>/);
  assert.match(html, /id="asavDecode"/);
  assert.match(html, /unwrapSlayer\(all\)/);
  assert.match(html, /currentAsavBytes\|\|new Uint8Array/);
  assert.match(html, /keyFile\.size>256\*1024/);
  assert.match(html, /keys\.key\.fill\(0\)/);
  assert.match(html, /await currentAsavReady/);
  assert.match(worker, /"\.\/asav-codec\.js"/);
  assert.match(worker, /"\.\/wardrobe-manager\.js"/);
  assert.match(worker, /"\.\/save-groups\.js"/);
  assert.match(worker, /"\.\/vehicle-3d\.js"/);
  assert.match(worker, /sevex6-v13/);
});
