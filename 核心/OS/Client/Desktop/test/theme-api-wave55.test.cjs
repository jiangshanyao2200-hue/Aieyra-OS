'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createThemeAssets } = require('../../../Theme/runtime/assets.cjs');
const { bytesOf } = require('../../../Theme/runtime/official-library.cjs');
const { catalog } = require('../../../Theme/contract/definition.mjs');

test('Theme assets server rejects prototype property paths and non-binary asset entries while serving valid Buffer assets', async () => {
  const digest = 'a'.repeat(64);
  const id = 'acme.theme';
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
  const baseManifest = {
    kind: 'theme',
    entrypoints: { theme: 'theme.json' },
  };

  // Case 1: valid asset served with expected security headers.
  const validTheme = JSON.stringify({
    schema: 'aieyra.theme/1',
    elements: catalog.version,
    assets: { bg: { path: 'assets/bg.png', mime: 'image/png' } },
  });
  const okServer = createThemeAssets({
    current: () => ({ id, digest }),
    resolve: async () => ({ id, digest, enabled: true, manifest: baseManifest }),
    readPackage: () => ({ 'theme.json': validTheme, 'assets/bg.png': validPng }),
  });
  const okRes = await okServer.serve({ method: 'GET', url: `aieyra-theme://assets/${id}/${digest}/bg` });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await okRes.arrayBuffer()), validPng);

  // Case 2: prototype property name (`toString`) or string value in package files must be rejected (404), never served.
  const protoTheme = JSON.stringify({
    schema: 'aieyra.theme/1',
    elements: catalog.version,
    assets: { bad: { path: 'assets/bad.png', mime: 'image/png' } },
  });
  const badServer = createThemeAssets({
    current: () => ({ id, digest }),
    resolve: async () => ({ id, digest, enabled: true, manifest: baseManifest }),
    readPackage: () => ({ 'theme.json': protoTheme, 'assets/bad.png': 'plain-string-not-bytes' }),
  });
  const badRes = await badServer.serve({ method: 'GET', url: `aieyra-theme://assets/${id}/${digest}/bad` });
  assert.equal(badRes.status, 404);

  const protoEntryServer = createThemeAssets({
    current: () => ({ id, digest }),
    resolve: async () => ({ id, digest, enabled: true, manifest: { kind: 'theme', entrypoints: { theme: 'toString' } } }),
    readPackage: () => ({}),
  });
  const protoRes = await protoEntryServer.serve({ method: 'GET', url: `aieyra-theme://assets/${id}/${digest}/bg` });
  assert.equal(protoRes.status, 404);
});

test('official-library bytesOf cancels response body on overflow or stale abort and handles null body cleanly', async () => {
  // Null body returns domain error instead of TypeError.
  await assert.rejects(() => bytesOf({ ok: true, status: 200, body: null, headers: new Headers() }, 1024), /主题图片为空/);

  // Overflow cancels stream body.
  let overflowCancelled = false;
  await assert.rejects(
    () =>
      bytesOf(
        {
          ok: true,
          status: 200,
          headers: new Headers(),
          body: {
            cancel: async () => { overflowCancelled = true; },
            async *[Symbol.asyncIterator]() {
              yield Buffer.alloc(600);
              yield Buffer.alloc(600);
            },
          },
        },
        1000
      ),
    /主题图片过大/
  );
  assert.equal(overflowCancelled, true, 'overflow must cancel response.body');

  // Mid-stream assertCurrent failure cancels stream body.
  let abortCancelled = false;
  await assert.rejects(
    () =>
      bytesOf(
        {
          ok: true,
          status: 200,
          headers: new Headers(),
          body: {
            cancel: async () => { abortCancelled = true; },
            async *[Symbol.asyncIterator]() {
              yield Buffer.from('chunk');
            },
          },
        },
        1024,
        () => { throw new Error('stale-epoch'); }
      ),
    /stale-epoch/
  );
  assert.equal(abortCancelled, true, 'stale abort must cancel response.body');
});
