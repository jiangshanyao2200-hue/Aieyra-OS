'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const EventEmitter = require('node:events');

const ROOT = path.resolve(__dirname, '../../..');
const { createThemePreviews } = require(path.join(ROOT, 'Theme/runtime/preview.cjs'));
const { themeCssSafe, fields } = require(path.join(ROOT, 'Theme/runtime/settings.cjs'));

test('Stage113: createThemePreviews rejects prototype-chain and non-Uint8Array asset values', async () => {
  const validDef = {
    schema: 'aieyra.theme/1',
    elements: '1.0.0',
    assets: {
      bg: { path: 'assets/bg.png', mime: 'image/png' },
    },
  };
  const inheritedFiles = Object.create({
    'assets/bg.png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  });

  for (const [label, def, files] of [
    ['string payload', validDef, { 'assets/bg.png': 'not-a-buffer' }],
    ['inherited prototype property', validDef, inheritedFiles],
    ['plain array payload', validDef, { 'assets/bg.png': [1, 2, 3] }],
  ]) {
    const owner = new EventEmitter();
    owner.isDestroyed = () => false;
    const previews = createThemePreviews({
      load: async () => ({
        id: 'acme.theme',
        digest: 'a'.repeat(64),
        version: '1.0.0',
        name: 'Bad',
        definition: def,
        files,
      }),
    });
    await assert.rejects(
      () => previews.open(owner, { preview_id: 'p1' }),
      /预览资源超出限制/,
      `expected rejection for ${label}`
    );
    previews.close();
  }

  // Legitimate Uint8Array asset still succeeds and serves with sandbox headers.
  const okOwner = new EventEmitter();
  okOwner.isDestroyed = () => false;
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const previews = createThemePreviews({
    load: async () => ({
      id: 'acme.theme',
      digest: 'b'.repeat(64),
      version: '1.0.0',
      name: 'Good',
      definition: validDef,
      files: { 'assets/bg.png': pngBytes },
    }),
  });
  const res = await previews.open(okOwner, { preview_id: 'p2' });
  assert.equal(res.ok, true);
  const served = previews.serve({ method: 'GET', url: `aieyra-theme://preview/${res.selection.preview_token}/bg` });
  assert.equal(served.status, 200);
  previews.close();
});

test('Stage113: regionStyle falls back cleanly on unknown or missing font IDs', async () => {
  const { regionStyle } = await import(pathToFileURL(path.join(ROOT, 'Theme/runtime/appearance.mjs')).href);
  const styled = regionStyle({ font_latin: 'deleted-font', font_cjk: 'future-cjk', size: 15 }, fields);
  assert.equal(typeof styled.font, 'string');
  assert.ok(styled.font.length > 0);
  assert.equal(styled.size, '15px');

  const emptyStyled = regionStyle({}, fields);
  assert.equal(typeof emptyStyled.font, 'string');
  assert.equal(emptyStyled.size, '16px');
});

test('Stage113: themeCssSafe blocks cross-fade/element/paint/attr/env while keeping gradients with var()', () => {
  for (const bad of [
    '.x { background-image: cross-fade(50% red, blue); }',
    '.x { background-image: element(#secret); }',
    '.x { background-image: paint(worklet); }',
    '.x { color: attr(data-secret); }',
    '.x { color: env(safe-area-inset-top); }',
  ]) {
    assert.equal(themeCssSafe(bad), false, `expected blocked CSS: ${bad}`);
  }
  assert.equal(
    themeCssSafe('.x { background-image: linear-gradient(180deg, var(--accent), transparent); color: #ffffff; }'),
    true
  );
});
