'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const REPO_ROOT = path.resolve(__dirname, '../../../../..');
const { readOrder, writeOrder } = require('../../../Program/workspace/order-records.cjs');
const { createCharacterStore } = require('../../../Program/workspace/character-store.cjs');

function makeOrder(overrides = {}) {
  return {
    projectId: 'proj-w41',
    id: 'ord-1',
    prompt: 'A quiet lantern',
    state: 'running',
    started: 1000,
    changed: 1001,
    artifactId: 'art-1',
    coord: 'A1',
    owner: {
      project_id: 'proj-w41',
      actor_id: 'artist-default',
      session_id: 'sess-1',
      region_id: 'artist-default',
    },
    model: {
      profile_id: 'prof-1',
      model_id: 'img-1',
      config_revision: 'rev-1',
    },
    ...overrides,
  };
}

test('order-records quarantines damaged .safe copy and restores dual-write redundancy while refusing foreign .safe overwrite', async t => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'aieyra-w41-orders-'));
  t.after(() => fsp.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'ord-1.json');

  assert.equal(await writeOrder(file, makeOrder({ state: 'queued', changed: 1001 })), true);
  // Corrupt the secondary .safe file to simulate a power-loss bit flip.
  await fsp.writeFile(file + '.safe', '{corrupt-json', 'utf8');
  // Next commit must quarantine the damaged .safe and write a healthy updated .safe.
  assert.equal(await writeOrder(file, makeOrder({ state: 'completed', changed: 1002 })), true);
  const files = await fsp.readdir(dir);
  assert.ok(files.some(name => name.startsWith('ord-1.json.safe.damaged-')), 'damaged .safe was not quarantined');
  // Corrupt primary and confirm the newly restored .safe recovers state=completed.
  await fsp.writeFile(file, '{primary-broken', 'utf8');
  const recovered = await readOrder(file, 'proj-w41', 'ord-1');
  assert.equal(recovered.state, 'completed');

  // Counterexample: foreign-owner .safe must NOT be overwritten.
  const foreignFile = path.join(dir, 'ord-2.json');
  assert.equal(await writeOrder(foreignFile, makeOrder({ projectId: 'other-proj', id: 'ord-2', owner: { project_id: 'other-proj', actor_id: 'artist-default', session_id: 'sess-x', region_id: 'artist-default' } })), true);
  const foreignSafeBefore = await fsp.readFile(foreignFile + '.safe', 'utf8');
  assert.equal(await writeOrder(foreignFile, makeOrder({ id: 'ord-2', state: 'completed', changed: 1005 })), false);
  const foreignSafeAfter = await fsp.readFile(foreignFile + '.safe', 'utf8');
  assert.equal(foreignSafeAfter, foreignSafeBefore);
});

test('character-store ignores prototype-key coverIndex and honors valid integer coverIndex', async t => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'aieyra-w41-chars-'));
  t.after(() => fsp.rm(dir, { recursive: true, force: true }));
  const png1 = Buffer.from('png-sample-1');
  const png2 = Buffer.from('png-sample-2');
  const fakeStore = {
    async catalog() {
      return { current: 'proj-w41' };
    },
    async serial(fn) {
      return fn();
    },
    async scene() {
      return {
        projectId: 'proj-w41',
        placements: [
          { placementId: 'pl-1', containerId: 'grp-1', artifactId: 'art-1', activeVersionId: 'v-1', x: 0, y: 0, width: 100, height: 100 },
          { placementId: 'pl-2', containerId: 'grp-1', artifactId: 'art-2', activeVersionId: 'v-2', x: 120, y: 0, width: 100, height: 100 },
        ],
        artifacts: {
          'art-1': { name: 'a.png', versions: [{ versionId: 'v-1', file: 'a.png', prompt: 'p1', width: 100, height: 100, bytes: png1.length }] },
          'art-2': { name: 'b.png', versions: [{ versionId: 'v-2', file: 'b.png', prompt: 'p2', width: 100, height: 100, bytes: png2.length }] },
        },
        folders: [{ containerId: 'grp-1', name: 'Hero', ids: ['pl-1', 'pl-2'] }],
      };
    },
    async read(_projectId, file) {
      return file === 'a.png' ? png1 : png2;
    },
  };
  const chars = createCharacterStore({ store: fakeStore, dataRoot: dir });
  const prepared = await chars({ op: 'prepare', projectId: 'proj-w41', containerId: 'grp-1' });
  const badProto = await chars({
    op: 'archive',
    projectId: 'proj-w41',
    containerId: 'grp-1',
    signature: prepared.draft.signature,
    revision: 0,
    name: 'ProtoGuard',
    prompt: 'portrait',
    coverIndex: 'toString',
  });
  assert.ok(badProto.items[0].coverId, 'prototype-key coverIndex dropped coverId');
  assert.equal(badProto.items[0].coverId, badProto.items[0].samples[0].id);

  const validIdx = await chars({
    op: 'archive',
    projectId: 'proj-w41',
    containerId: 'grp-1',
    signature: prepared.draft.signature,
    revision: badProto.revision,
    name: 'ValidCover',
    prompt: 'portrait',
    coverIndex: 1,
  });
  assert.equal(validIdx.items[0].coverId, validIdx.items[0].samples[1].id);
});

test('board.mjs flush catches rejected prior writing lock before draining dirty edits', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, '核心/OS/Program/workspace/board.mjs'), 'utf8');
  assert.match(src, /async function flush\(\)\s*\{\s*clearTimeout\(saveTimer\);\s*if\s*\(writing\)\s*\{\s*try\s*\{\s*await writing;\s*\}\s*catch\s*\{\s*\}\s*\}/);
});

test('chat-tool-stream restricts image thumbnails to base64 raster data URLs', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, '中枢/UI/chat-tool-stream.mjs'), 'utf8');
  const match = src.match(/const src = (\/\^data:image\\\/\(\?:png\|jpeg\|webp\|gif\|bmp\);base64,\[A-Za-z0-9\+\/=\\s\]\+\$\/i)\.test\(rawSrc\)/);
  assert.ok(match, 'missing raster data-url allowlist in chat-tool-stream.mjs');
  const re = /^data:image\/(?:png|jpeg|webp|gif|bmp);base64,[A-Za-z0-9+/=\s]+$/i;
  assert.equal(re.test('https://attacker.example/leak.png'), false);
  assert.equal(re.test('file:///C:/Windows/win.ini'), false);
  assert.equal(re.test('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), false);
  assert.equal(re.test('data:image/png;base64,iVBORw0KGgo='), true);
});

test('stage-edition transformIndexHtml peels nested module blocks cleanly', async () => {
  const mod = await import(pathToFileURL(path.join(REPO_ROOT, '中枢/Core/tools/stage-edition.mjs')).href);
  const html = [
    '<body>',
    '<!-- module:outer:start -->',
    '<div>outer-top</div>',
    '<!-- module:inner:start -->',
    '<span>inner-keep</span>',
    '<!-- module:inner:end -->',
    '<!-- module:drop:start -->',
    '<span>drop-me</span>',
    '<!-- module:drop:end -->',
    '<div>outer-bottom</div>',
    '<!-- module:outer:end -->',
    '</body>',
  ].join('\n');
  const out = mod.transformIndexHtml(html, {
    id: 'research',
    product: 'Aieyra OS',
    brandHtml: 'Aieyra <b>OS</b>',
    modules: ['outer', 'inner'],
    moduleSet: new Set(['outer', 'inner']),
  });
  assert.ok(out.includes('outer-top') && out.includes('inner-keep') && out.includes('outer-bottom'));
  assert.ok(!out.includes('drop-me'), 'excluded nested block leaked');
  assert.ok(!out.includes('<!-- module:'), 'nested module markers leaked into staged HTML');
});

test('os-growth-sync rejects inner-repo mirrors and unsafe git remotes (ext::, leading dash, file://)', async t => {
  const { exportSanitizedBaseline } = await import(pathToFileURL(path.join(REPO_ROOT, '中枢/Core/tools/os-growth-sync.mjs')).href);
  const tmpBase = await fsp.mkdtemp(path.join(os.tmpdir(), 'aieyra-w41-growth-'));
  t.after(() => fsp.rm(tmpBase, { recursive: true, force: true }));
  await fsp.writeFile(path.join(tmpBase, 'README.md'), '# fixture\n', 'utf8');
  await fsp.mkdir(path.join(tmpBase, 'sub'), { recursive: true });

  // Mirror inside protected source/.git directories must be rejected.
  assert.throws(
    () => exportSanitizedBaseline({ root: tmpBase, gitMirror: path.join(tmpBase, '核心', 'mirror') }),
    /受保护源码|根目录/,
  );
  assert.throws(
    () => exportSanitizedBaseline({ root: tmpBase, gitMirror: path.join(tmpBase, '.git', 'mirror') }),
    /受保护源码|根目录/,
  );

  // Unsafe remote protocols / option injection must be rejected before running git remote/push.
  const externalMirror = await fsp.mkdtemp(path.join(os.tmpdir(), 'aieyra-w41-extmirror-'));
  t.after(() => fsp.rm(externalMirror, { recursive: true, force: true }));
  for (const badRemote of ['ext::sh -c id', '--upload-pack=evil', 'file:///tmp/repo', 'https://example.com/repo evil']) {
    assert.throws(
      () => exportSanitizedBaseline({ root: tmpBase, gitMirror: externalMirror, push: true, remote: badRemote }),
      /不安全的 --remote/,
      `accepted unsafe remote: ${badRemote}`,
    );
  }
});

test('build-resources.ps1 validates 16-bit version bounds, rejects RC injection, and stages .rc outside source tree', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, '中枢/Core/tools/build-resources.ps1'), 'utf8');
  assert.match(src, /\[int64\]\$vp -gt 65535/);
  assert.match(src, /\$name -match '\[\x5cx00-\x5cx1f"\\\\\]'/);
  assert.match(src, /\$sourcePath=Join-Path \$out "\$kind\.rc"/);
});
