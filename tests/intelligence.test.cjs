const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Intelligence database is local, sourced and marks uncertain reports', () => {
  const source = fs.readFileSync(new URL('../intelligence.js', 'file://' + __filename), 'utf8');
  const sandbox = { window: {}, document: { addEventListener() {} }, localStorage: { getItem(){return '[]';}, setItem(){} }, Date, JSON, String };
  vm.runInNewContext(source, sandbox);
  const db = sandbox.window.SEVEX6Intelligence.database;
  assert.equal(db.game, 'GTA VI');
  assert.equal(db.structure.chapters, 5);
  assert.equal(db.checkpoints[0].id, 'sunset-raul');
  assert.equal(db.checkpoints[0].choices.length, 2);
  assert.equal(db.communityReports[0].status, 'unverified-community-report');
  assert.ok(db.checkpoints[0].choices.every(x => x.sources.length > 0));
});
