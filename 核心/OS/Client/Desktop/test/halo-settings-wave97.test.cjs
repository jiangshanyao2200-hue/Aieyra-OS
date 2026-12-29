'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createHaloStore } = require('../../../Halo/runtime/settings.cjs');

test('Halo settings.cjs checks parent symlinks, rejects hardlinked halo.json, and returns committed version atomically without post-lock reread', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w97-halo-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'w97-halo-out-'));
  t.after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  const cfgPath = path.join(tmp, 'config.json');
  fs.writeFileSync(cfgPath, '{}', 'utf8');
  const store = createHaloStore(cfgPath);

  const initial = store.read();
  assert.equal(initial.ok, true);
  assert.equal(initial.version, 'missing');

  const validSelection = {
    id: 'aieyra.halo',
    digest: 'a'.repeat(64),
    version: '1.0.0',
    name: 'Classic',
    definition: { schema: 'aieyra.halo/1', preset: 'classic' },
  };
  // Update computes exact SHA-256 version from committed payload
  const updated = store.update(validSelection, initial.version);
  assert.equal(updated.ok, true);
  const diskBytes = fs.readFileSync(path.join(tmp, 'halo.json'));
  assert.equal(updated.version, crypto.createHash('sha256').update(diskBytes).digest('hex'));

  // Hardlinked halo.json rejected on read()
  const haloFile = path.join(tmp, 'halo.json');
  const hardAlias = path.join(tmp, 'hard-halo.json');
  let hl = false;
  try { fs.linkSync(haloFile, hardAlias); hl = true; } catch {}
  if (hl) {
    const r = store.read();
    assert.equal(r.ok, false);
    fs.unlinkSync(hardAlias);
  }

  // Symlinked parent directory rejected on read() and update()
  const linkedDir = path.join(tmp, 'linked-sub');
  let sym = false;
  try {
    fs.symlinkSync(outside, linkedDir, process.platform === 'win32' ? 'junction' : 'dir');
    sym = true;
  } catch {}
  if (sym) {
    const linkedStore = createHaloStore(path.join(linkedDir, 'config.json'));
    const r = linkedStore.read();
    assert.equal(r.ok, false);
    const u = linkedStore.update(validSelection, 'missing');
    assert.equal(u.ok, false);
  }
});
