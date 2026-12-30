"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { inspectAsav, headerChecksum, HEADER_SIZE } = require("../asav-validator.js");

function buildStorySave(options = {}) {
  const end = options.end ?? (HEADER_SIZE + 16 + 32);
  const bytes = new Uint8Array(HEADER_SIZE);
  const view = new DataView(bytes.buffer);
  bytes.set([0x41, 0x53, 0x41, 0x56], 0);
  view.setUint32(0x04, options.version ?? 2, true);
  view.setUint32(0x08, options.kind ?? 1, true);
  view.setUint32(0x0c, options.mode ?? 3, true);
  view.setUint32(0x10, options.flags ?? 0x180, true);
  view.setUint32(0x14, HEADER_SIZE, true);
  view.setUint32(0x18, options.clearEnd ?? (HEADER_SIZE + 15), true);
  view.setUint32(0x1c, options.decodedEnd ?? (HEADER_SIZE + 256), true);
  view.setBigUint64(0x20, 1790000000n, true);
  const title = "SEVEX6 Test Save";
  for (let i = 0; i < title.length; i++) view.setUint16(0x28 + i * 2, title.charCodeAt(i), true);
  const slot = options.slot ?? "SARC0003";
  for (let i = 0; i < slot.length; i++) bytes[0x128 + i] = slot.charCodeAt(i);
  view.setUint32(0x150, options.autosaveMarker ?? 0, true);
  view.setUint32(0x154, 7, true);
  view.setFloat32(0x158, 75.5, true);
  view.setUint32(0x15c, options.slotIndex ?? 3, true);
  view.setUint32(0x168, end, true);
  const sum = headerChecksum(bytes);
  view.setUint32(0x160, options.badChecksum ? (sum ^ 1) >>> 0 : sum, true);
  return bytes;
}

test("recognizes and validates a structurally consistent Xbox ASAV story header", () => {
  const bytes = buildStorySave();
  const report = inspectAsav(bytes, HEADER_SIZE + 48);
  assert.equal(report.recognized, true);
  assert.equal(report.valid, true);
  assert.equal(report.header.version, 2);
  assert.equal(report.header.slot, "SARC0003");
  assert.equal(report.header.completion, 75.5);
  assert.equal(report.checks.find(x => x.code === "padding").status, "pass");
  assert.equal(report.bodyDecrypted, false);
  assert.equal(report.integrityTrailerVerified, false);
});

test("rejects a mismatched header checksum", () => {
  const report = inspectAsav(buildStorySave({ badChecksum: true }), HEADER_SIZE + 48);
  assert.equal(report.valid, false);
  assert.equal(report.checks.find(x => x.code === "checksum").status, "fail");
});

test("rejects a declared logical end beyond the physical file", () => {
  const bytes = buildStorySave({ end: HEADER_SIZE + 64 });
  const report = inspectAsav(bytes, HEADER_SIZE + 48);
  assert.equal(report.valid, false);
  assert.equal(report.checks.find(x => x.code === "file_bounds").status, "fail");
});

test("accepts a fixed-size file with trailing bytes after a valid logical end", () => {
  const bytes = buildStorySave();
  const report = inspectAsav(bytes, 2 * 1024 * 1024);
  assert.equal(report.valid, true);
  assert.equal(report.checks.find(x => x.code === "trailing_bytes").status, "warning");
});

test("rejects a slot/index mismatch", () => {
  const report = inspectAsav(buildStorySave({ slotIndex: 4 }), HEADER_SIZE + 48);
  assert.equal(report.valid, false);
  assert.equal(report.checks.find(x => x.code === "slot_index").status, "fail");
});

test("rejects a truncated header", () => {
  const report = inspectAsav(new Uint8Array(64), 64);
  assert.equal(report.recognized, false);
  const partial = new Uint8Array(12);
  partial.set([0x41, 0x53, 0x41, 0x56], 0);
  assert.equal(inspectAsav(partial, 12).checks[0].code, "header_truncated");
});

test("does not mistake an unknown ASAV version for a supported platform", () => {
  const report = inspectAsav(buildStorySave({ version: 99 }), HEADER_SIZE + 48);
  assert.equal(report.valid, false);
  assert.equal(report.checks.find(x => x.code === "version").status, "fail");
});


test("limits the deep container profile to story-save records", () => {
  const report = inspectAsav(buildStorySave({ kind: 2, flags: 0, mode: 1 }), HEADER_SIZE + 48);
  assert.equal(report.recognized, true);
  assert.equal(report.valid, true);
  assert.equal(report.encryptedPayload, false);
  assert.equal(report.integrityTrailerDeclared, false);
  assert.equal(report.checks.find(x => x.code === "story_container_validation").status, "warning");
  assert.equal(report.checks.some(x => x.code === "logical_end_alignment"), false);
});


test("index and service-worker JavaScript parse without syntax errors", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script(?![^>]*type=["\x27]importmap["\x27])[^>]*>([\\s\\S]*?)<\\/script>/gi)];
  assert.ok(scripts.length >= 2, "expected the validator import and the application script");
  for (let i = 0; i < scripts.length; i++) {
    new vm.Script(scripts[i][1], { filename: "index-inline-" + i + ".js" });
  }
  const worker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  new vm.Script(worker, { filename: "sw.js" });
});
