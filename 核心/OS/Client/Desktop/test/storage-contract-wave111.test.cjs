'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ownership = require('../../../Contracts/storage/ownership.cjs');
const profile = require('../../../Contracts/storage/profile.cjs');
const migration = require('../../../Contracts/storage/migration.cjs');
const origins = require('../../../Contracts/storage/origins.cjs');

test('Wave 111: ownership.checkPath rejects NT \\??\\ prefix and all ASCII control chars', () => {
  const base = os.tmpdir();
  for (const bad of [
    '\\??\\C:\\Windows\\Temp\\cfg',
    '/??/C:/Windows/Temp/cfg',
    '\\??',
    path.join(base, 'ctrl\x07dir'),
    path.join(base, 'ctrl\x1bdir'),
    path.join(base, 'ctrl\x7fdir'),
    base + '\n',
    '\t' + base,
  ]) {
    assert.throws(() => ownership.checkPath(bad), /not allowed|Invalid/, `expected reject for ${JSON.stringify(bad)}`);
  }
});

test('Wave 111: profile.bind and migration.resolve reject raw .. traversal before path.resolve', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-w111-dotdot-'));
  try {
    const rawDotDot = dir + path.sep + 'sub' + path.sep + '..' + path.sep + 'config.json';
    assert.throws(() => profile.bind(rawDotDot), /Traversal segment/);
    assert.throws(() => migration.resolve(rawDotDot, profile.readMarker), /Traversal segment/);
    assert.throws(() => profile.bind('\\??\\C:\\Temp\\config.json'), /UNC or device/);
    assert.throws(() => migration.resolve('\\??\\C:\\Temp\\config.json', profile.readMarker), /UNC or device/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 111: profile/migration/origins reject hardlinked metadata files and unsafe migration paths', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-w111-hl-'));
  try {
    const id = '0123456789abcdef0123456789abcdef';
    const markerFile = path.join(dir, '.aieyra-userdata.json');
    fs.writeFileSync(markerFile, JSON.stringify({
      schema: 'aieyra.user-data/1',
      id,
      state: 'ready',
      config: 'Config/config.json',
    }));
    const markerLink = path.join(dir, 'marker-hl.json');
    fs.linkSync(markerFile, markerLink);
    assert.throws(() => profile.readMarker(dir), /Invalid or redirected/);
    fs.unlinkSync(markerLink);

    const originsFile = path.join(dir, '.aieyra-origins.json');
    fs.writeFileSync(originsFile, JSON.stringify({
      schema: 1,
      profile_id: id,
      mappings: [{ from: 'C:\\old\x1bdir', to: 'Data', directory: true, windows: true }],
    }));
    assert.throws(() => origins.read(dir, id), /Invalid migration path mapping/);

    fs.writeFileSync(originsFile, JSON.stringify({
      schema: 1,
      profile_id: id,
      mappings: [],
    }));
    const originsLink = path.join(dir, 'origins-hl.json');
    fs.linkSync(originsFile, originsLink);
    assert.throws(() => origins.read(dir, id), /Invalid migration path mapping file/);
    fs.unlinkSync(originsLink);

    // migration receipt with UNC destination must be rejected
    const receiptFile = path.join(dir, '.aieyra-migration-receipt.json');
    fs.writeFileSync(receiptFile, JSON.stringify({
      schema: 1,
      id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      state: 'complete',
      source_config: path.join(dir, 'Config', 'config.json'),
      source_root: dir,
      destination: '\\\\evil.host\\share\\dest',
      profile_id: id,
      inventory_sha: 'b'.repeat(64),
    }));
    assert.throws(() => migration.receivedProfile(dir, id), /Damaged migration metadata/);

    // Hardlinked receipt file must be rejected
    const destDir = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-w111-dest-'));
    try {
      fs.writeFileSync(receiptFile, JSON.stringify({
        schema: 1,
        id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        state: 'complete',
        source_config: path.join(dir, 'Config', 'config.json'),
        source_root: dir,
        destination: destDir,
        profile_id: id,
        inventory_sha: 'b'.repeat(64),
      }));
      const receiptLink = path.join(dir, 'receipt-hl.json');
      fs.linkSync(receiptFile, receiptLink);
      assert.throws(() => migration.receivedProfile(dir, id), /Invalid migration metadata/);
      fs.unlinkSync(receiptLink);
      assert.equal(migration.receivedProfile(dir, id), false);
    } finally {
      fs.rmSync(destDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 111: origins.relocate skips suffixes containing ASCII control characters while relocating clean paths', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-w111-rel-'));
  try {
    const mappings = [{ from: 'C:\\LegacyRoot', to: 'Data', directory: true, windows: true }];
    const evil = 'C:\\LegacyRoot\\file\x1b.txt';
    assert.equal(origins.relocate(root, mappings, evil), evil);
    assert.equal(origins.relocate(root, mappings, 'C:\\LegacyRoot\\file.txt'), path.join(root, 'Data', 'file.txt'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
