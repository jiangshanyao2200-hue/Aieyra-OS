import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import api from '../../../核心/OS/Client/Desktop/host/edition.cjs';
import {
  linkAssetFile, linkWeb, scanStaticImports, syncInplace, transformIndexHtml, verifyStagedTree, verifyOfficialPayloads,
} from './stage-edition.mjs';

const recipes = fileURLToPath(new URL('../editions/', import.meta.url));
const desktop = '核心/OS/Client/Desktop/';

test('native browser host, preloads, icons and Navi default prompt follow the program', () => {
  const research = api.resolveEdition('research', recipes);
  const files = [
    '核心/OS/Client/Desktop/host/browser.cjs',
    '核心/OS/Client/Desktop/host/browser-bridge.cjs',
    '核心/OS/Client/Desktop/host/chat-browser.cjs',
    '核心/OS/Client/Desktop/src/browser-guard-preload.cjs',
    '核心/OS/Client/Desktop/src/browser-page-preload.cjs',
    '核心/OS/Client/Desktop/src/browser-runtime.cjs',
    '核心/OS/Client/Desktop/src/browser-shell-preload.cjs',
    '核心/OS/Client/Desktop/assets/programs/browser.ico',
    '核心/OS/Client/Desktop/assets/programs/browser.svg',
    '核心/OS/Agent/program/prompts/browser.txt',
    '核心/OS/Client/Desktop/ui/browser.css',
    '核心/OS/Client/Desktop/ui/browser.mjs',
  ];
  for (const name of files) {
    assert(research.files.includes(name) && !research.excludedFiles.has(name), name);
  }
});

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-edition-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function write(relative, contents) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  return { root, write };
}

function writeAgentFixture(write) {
  const base='核心/OS/Agent/official/Eyra/',id='aieyra.eyra',version='1.0.0';
  const files={};
  for (const [name,data] of Object.entries({'definition.json':JSON.stringify({id,version}),'context/memory.go':'budget = 1500'})) {
    write(base+name,data);
    files[name]={size:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')};
  }
  write(base+'manifest.json',JSON.stringify({id,version,kind:'agent',files}));
}

test('an agent budget edit and unlisted source fail the preflight before native tools disappear', t => {
  const {root,write}=fixture(t);
  write('核心/OS/Program/official/catalog.json','[]');
  write('核心/OS/Tool/catalog.json','[]');
  writeAgentFixture(write);
  assert.deepEqual(verifyOfficialPayloads(root),[]);
  write('核心/OS/Agent/official/Eyra/context/memory.go','budget = 3000');
  write('核心/OS/Agent/official/Eyra/context/unlisted.go','package context');
  const issues=verifyOfficialPayloads(root);
  assert(issues.some(item=>item.includes('context/memory.go')));
  assert(issues.some(item=>item.includes('context/unlisted.go')));
});

test('a same-size tool stylesheet change must be caught before Aria loses native tools', t => {
  const { root, write } = fixture(t);
  writeAgentFixture(write);
  const base = '核心/OS/Tool/', folder = 'base/official/apply_patch', id = 'aieyra.tool.apply_patch';
  const css = 'presentation/desktop.css', before = 'a{margin:5px}';
  write('核心/OS/Program/official/catalog.json', '[]');
  write(base + 'catalog.json', JSON.stringify([{ folder, id }]));
  write(base + folder + '/manifest.json', JSON.stringify({id, files: {
    [css]: {size: Buffer.byteLength(before), sha256: createHash('sha256').update(before).digest('hex')},
  }}));
  write(base + folder + '/' + css, before);
  assert.deepEqual(verifyOfficialPayloads(root), []);
  write(base + folder + '/' + css, 'a{margin:3px}');
  assert.deepEqual(verifyOfficialPayloads(root), ['官方工具 ' + folder + ' 的 ' + css + ' 与发行清单不符，请核对版本和摘要']);
});

test('Link follows its URL map, but only within the selected edition', t => {
  const { root, write } = fixture(t);
  const web = linkWeb + 'main.mjs';
  const asset = '中枢/UI/shared.mjs';
  write(web, "import './shared.mjs?v=1'; import '/shared.mjs';");
  write(asset, 'export const shared = true;');
  write(linkAssetFile, JSON.stringify({ '/shared.mjs': asset }));
  assert.deepEqual(scanStaticImports(root), []);
  const excluded = scanStaticImports(root, new Set([web, linkAssetFile]));
  assert.ok(excluded.some(p => p.kind === 'route' && p.target.includes(asset)));
  assert.equal(excluded.filter(p => p.kind === 'import').length, 2);
  assert.ok(scanStaticImports(root, new Set([web, asset])).some(p => p.target === linkAssetFile));
  write('中枢/UI/other.mjs', "import './missing.mjs';");
  assert.deepEqual(scanStaticImports(root).map(p => p.target), ['中枢/UI/missing.mjs']);
});

test('a directory URL must refer to the root or a directory in this edition', t => {
  const { root, write } = fixture(t);
  const file = '中枢/AIDEBUG/test-dir.mjs';
  write(file, `new URL('../../', import.meta.url);
    new URL('../UI/', import.meta.url);
    new URL('./missing/', import.meta.url);
    new URL('../../../', import.meta.url);`);
  write('中枢/UI/lib.mjs', '');
  assert.deepEqual(scanStaticImports(root).map(p => p.line), [3, 4]);
  assert.deepEqual(scanStaticImports(root, new Set([file])).map(p => p.line), [2, 3, 4]);
});

test('the retired product cannot overwrite the in-place manifest or page', t => {
  const { root, write } = fixture(t);
  fs.cpSync(recipes, path.join(root, '中枢/Core/editions'), { recursive: true });
  write(desktop + 'ui/index.html', '<body></body>');
  syncInplace('research', root);
  const readFiles = () => ['host/edition.json', 'host/module-catalog.json', 'ui/index.html']
    .map(file => fs.readFileSync(path.join(root, desktop, file), 'utf8'));
  const before = readFiles();
  assert.throws(() => syncInplace('user', root), /未知版本配方/);
  assert.deepEqual(readFiles(), before);
});

test('the installed product rejects mixed manifests, menus, pages and runtime configuration', t => {
  const { root, write } = fixture(t);
  const research = api.resolveEdition('research', recipes);
  const files = r => ({
    [desktop + 'host/edition.json']: JSON.stringify(api.toRuntimeManifest(r), null, 2) + '\n',
    [desktop + 'host/module-catalog.json']: JSON.stringify(r.dockCatalog, null, 2) + '\n',
    [desktop + 'ui/index.html']: transformIndexHtml('<body></body>', r),
    '核心/OS/Config/运行参数.json': JSON.stringify(r.config),
  });
  const good = files(research);
  for (const [name, content] of Object.entries(good)) write(name, content);
  for (const row of research.dockCatalog) if (row.page) write(desktop + 'ui/' + row.page, '');
  verifyStagedTree(root, research);
  for (const name of Object.keys(good)) {
    write(name, '{}');
    assert.throws(() => verifyStagedTree(root, research), /装配完整性校验失败/, name);
    write(name, good[name]);
  }
  write(desktop + 'ui/not-shipped.mjs', '');
  assert.throws(() => verifyStagedTree(root, { ...research, excludedFiles: new Set([desktop + 'ui/not-shipped.mjs']) }), /未装配模块/);
});

test('only the current product can start, even with a stale launcher', () => {
  assert.deepEqual(api.listEditions(recipes), ['research']);
  assert.throws(() => api.readRuntimeEdition({build:{edition:'user'}}), /不支持/);
  const active = api.resolveEdition('research', recipes);
  assert(!active.modules.includes('updates'));
  assert(active.modules.includes('official-programs') && active.modules.includes('hub-dev'));
});

test('verifyOfficialPayloads isolates per-package failures so later tampered packages are still reported', t => {
  const { root, write } = fixture(t);
  writeAgentFixture(write);
  write('核心/OS/Program/official/catalog.json', '[]');
  const base = '核心/OS/Tool/';
  const first = 'base/official/broken_first', second = 'base/official/tampered_second';
  write(base + 'catalog.json', JSON.stringify([
    { folder: first, id: 'aieyra.tool.broken_first' },
    { folder: second, id: 'aieyra.tool.tampered_second' },
  ]));
  // First package is missing its declared file; second package has a hash mismatch.
  write(base + first + '/manifest.json', JSON.stringify({
    id: 'aieyra.tool.broken_first',
    files: { 'missing.js': { size: 4, sha256: '0'.repeat(64) } },
  }));
  write(base + second + '/manifest.json', JSON.stringify({
    id: 'aieyra.tool.tampered_second',
    files: { 'ok.js': { size: 4, sha256: '1'.repeat(64) } },
  }));
  write(base + second + '/ok.js', 'test');
  const issues = verifyOfficialPayloads(root);
  assert.ok(issues.some(msg => msg.includes(first) && msg.includes('missing.js')), JSON.stringify(issues));
  assert.ok(issues.some(msg => msg.includes(second) && msg.includes('ok.js')), JSON.stringify(issues));
});

test('verifyOfficialPayloads rejects redirected ancestor directory and verifyStagedTree rejects dock page traversal', async t => {
  const { execFileSync } = await import('node:child_process');
  const { root, write } = fixture(t);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-ed-out-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  writeAgentFixture(write);
  write('核心/OS/Program/official/catalog.json', '[]');
  const base = '核心/OS/Tool/', folder = 'base/official/redirected_pkg', id = 'aieyra.tool.redirected_pkg';
  const payload = 'redirected payload';
  fs.writeFileSync(path.join(outside, 'f.js'), payload);
  write(base + 'catalog.json', JSON.stringify([{ folder, id }]));
  write(base + folder + '/manifest.json', JSON.stringify({
    id,
    files: { 'sub/f.js': { size: Buffer.byteLength(payload), sha256: createHash('sha256').update(payload).digest('hex') } },
  }));
  const linkSub = path.join(root, base + folder, 'sub');
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/C', 'mklink', '/J', linkSub, outside], { stdio: 'ignore' });
  } else {
    fs.symlinkSync(outside, linkSub, 'dir');
  }
  const issues = verifyOfficialPayloads(root);
  assert.ok(issues.some(msg => msg.includes('sub/f.js')), JSON.stringify(issues));

  // Dock page traversal outside Desktop/ui must fail verifyStagedTree.
  const research = api.resolveEdition('research', recipes);
  const files = {
    [desktop + 'host/edition.json']: JSON.stringify(api.toRuntimeManifest(research), null, 2) + '\n',
    [desktop + 'host/module-catalog.json']: JSON.stringify(research.dockCatalog, null, 2) + '\n',
    [desktop + 'ui/index.html']: transformIndexHtml('<body></body>', research),
    '核心/OS/Config/运行参数.json': JSON.stringify(research.config),
    '核心/OS/Client/Desktop/escape.html': 'outside ui',
  };
  for (const [name, content] of Object.entries(files)) write(name, content);
  for (const row of research.dockCatalog) if (row.page) write(desktop + 'ui/' + row.page, '');
  const tamperedDock = research.dockCatalog.map((row, idx) => (idx === 0 ? { ...row, page: '../escape.html' } : row));
  assert.throws(
    () => verifyStagedTree(root, { ...research, dockCatalog: tamperedDock }),
    /不存在或越界/,
  );
});
