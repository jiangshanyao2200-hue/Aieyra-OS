'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const origins = require('../../../Contracts/storage/origins.cjs');

test('origins.cjs rejects Windows ADS/NUL suffixes, unknown fields, and sorts by canonical from length', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'origins-w64-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const id = 'profile-w64';

  // Unknown document or mapping field must be rejected (Go parity).
  fs.writeFileSync(path.join(root, origins.file), JSON.stringify({
    schema: 1, profile_id: id, extra: 1, mappings: [],
  }));
  assert.throws(() => origins.read(root, id), /Invalid migration path mapping/);

  fs.writeFileSync(path.join(root, origins.file), JSON.stringify({
    schema: 1, profile_id: id,
    mappings: [{ from: 'C:\\Old', to: 'Data', directory: true, windows: true, extra: 1 }],
  }));
  assert.throws(() => origins.read(root, id), /Invalid migration path mapping/);

  // Uncleaned longer parent must not shadow shorter child; ADS/NUL/CRLF rejected on Windows.
  fs.writeFileSync(path.join(root, origins.file), JSON.stringify({
    schema: 1, profile_id: id,
    mappings: [
      { from: 'C:\\a\\.\\.\\.\\b', to: 'Parent', directory: true, windows: true },
      { from: 'C:\\a\\b\\c', to: 'Child', directory: true, windows: true },
      { from: 'C:\\Old\\Data', to: 'Data', directory: true, windows: true },
    ],
  }));
  const loaded = origins.read(root, id);
  assert.equal(origins.relocate(root, loaded.mappings, 'C:\\a\\b\\c\\x.txt'), path.join(root, 'Child', 'x.txt'));
  for (const attack of [
    'C:\\Old\\Data\\notes.txt:hidden',
    'C:\\Old\\Data\\D:\\escape',
    'C:\\Old\\Data\\a\x00b',
    'C:\\Old\\Data\\a\nb',
  ]) {
    assert.equal(origins.relocate(root, loaded.mappings, attack), attack);
  }
  assert.equal(origins.relocate(root, loaded.mappings, 'C:\\Old\\Data\\sub\\ok.txt'), path.join(root, 'Data', 'sub', 'ok.txt'));
});
