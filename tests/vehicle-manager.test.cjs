const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('vehicle catalogue contains 334 uniquely hashed records', () => {
  const vehicles = JSON.parse(fs.readFileSync(require('node:path').join(__dirname, '..', 'vehicle-catalog.json'), 'utf8'));
  assert.equal(vehicles.length, 334);
  const hashes = vehicles.map(v => v.hash);
  assert.equal(new Set(hashes).size, hashes.length);
  for (const v of vehicles) {
    assert.match(v.hash, /^0x[0-9a-f]{8}$/);
    assert.ok(v.name && v.category);
    assert.ok(['garage_seen', 'garage_unseen', 'edition'].includes(v.evidence));
  }
});

test('vehicle manager module has valid JavaScript syntax', () => {
  const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'vehicle-manager.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source));
});

test('wardrobe manager module has valid JavaScript syntax', () => {
  const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'wardrobe-manager.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source));
});

test('save groups manager has valid JavaScript syntax', () => {
  const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'save-groups.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(source));
});
