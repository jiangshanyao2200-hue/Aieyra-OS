'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cfg = require('../src/config.cjs');
const resources = require('../src/resources.cjs');
const promptSections = require('../src/prompt-sections.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function tryFileSymlink(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath, 'file');
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

test('config.load / save / promptStatus reject non-regular files, invalid UTF-8, oversized config, and strip __proto__ pollution', (t) => {
  const root = makeTemp(t, 'cfg-w49-');
  const cfgDir = path.join(root, 'Config');
  fs.mkdirSync(cfgDir, { recursive: true });
  const cfgPath = path.join(cfgDir, 'config.json');

  // Prototype-pollution payload in raw config must never mutate unknown prototype or survive save.
  fs.writeFileSync(cfgPath, '{"__proto__":{"polluted":"yes"},"custom_ext":42,"temperature":0.5}');
  const loaded = cfg.load(cfgPath);
  assert.equal(Object.getPrototypeOf(loaded.unknown), Object.prototype);
  assert.equal(loaded.unknown.polluted, undefined);
  assert.equal(({}).polluted, undefined);
  assert.deepEqual(loaded.unknown, { custom_ext: 42 });
  assert.equal(Object.prototype.hasOwnProperty.call(loaded.settings, '__proto__'), false);

  // Round-trip save must preserve benign unknown keys and drop __proto__.
  const saved = cfg.save(cfgPath, { ...loaded.settings, temperature: 0.75 }, loaded.version);
  assert.equal(saved.settings.temperature, 0.75);
  const rawSaved = fs.readFileSync(cfgPath, 'utf8');
  assert.equal(rawSaved.includes('"__proto__"'), false);
  assert.equal(JSON.parse(rawSaved).custom_ext, 42);

  // Invalid UTF-8 bytes must be rejected rather than silently decoded as U+FFFD.
  const badUtf8 = path.join(cfgDir, 'bad-utf8.json');
  fs.writeFileSync(badUtf8, Buffer.from([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]));
  assert.throws(() => cfg.load(badUtf8), /16 MiB|UTF-8/);

  // Directory standing in for config.json must be rejected cleanly.
  const dirConfig = path.join(cfgDir, 'as-dir.json');
  fs.mkdirSync(dirConfig);
  assert.throws(() => cfg.load(dirConfig), /普通 UTF-8 文件/);
  assert.equal(cfg.mtime(dirConfig), 0);

  // Prompt directory with a subdirectory named 自我.txt must report error instead of succeeding.
  const pDir = path.join(root, 'Prompts');
  const dDir = path.join(root, 'Defaults');
  fs.mkdirSync(pDir, { recursive: true });
  fs.mkdirSync(dDir, { recursive: true });
  fs.mkdirSync(path.join(pDir, '自我.txt'));
  fs.writeFileSync(path.join(dDir, '工作.txt'), 'default work');
  const status = cfg.promptStatus(pDir, dDir);
  const selfLayer = status.layers.find((l) => l.id === 'self');
  const workLayer = status.layers.find((l) => l.id === 'work');
  assert.match(selfLayer.error, /读取失败/);
  assert.equal(selfLayer.body, '');
  assert.equal(workLayer.body, 'default work');

  // Symlink config and prompt files must be rejected when OS grants symlink creation.
  const outside = makeTemp(t, 'cfg-w49-out-');
  const secretCfg = path.join(outside, 'secret.json');
  fs.writeFileSync(secretCfg, '{"model":"escaped"}');
  const linkCfg = path.join(cfgDir, 'link.json');
  if (tryFileSymlink(secretCfg, linkCfg)) {
    assert.throws(() => cfg.load(linkCfg), /普通 UTF-8 文件/);
    assert.equal(cfg.mtime(linkCfg), 0);
  }
  const secretPrompt = path.join(outside, 'secret.txt');
  fs.writeFileSync(secretPrompt, 'TOP SECRET');
  const linkPrompt = path.join(pDir, '边界.txt');
  if (tryFileSymlink(secretPrompt, linkPrompt)) {
    const st2 = cfg.promptStatus(pDir, dDir);
    const boundary = st2.layers.find((l) => l.id === 'boundary');
    assert.match(boundary.error, /读取失败/);
    assert.equal(boundary.body, '');
  }
});

test('resources.read / prompt / promptPath block drive-relative, ADS, control chars, leading slashes, and symlinks', (t) => {
  const root = makeTemp(t, 'res-w49-');
  const cfgDir = path.join(root, 'Config');
  const promptDir = path.join(root, 'Prompt', 'Matrix');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.mkdirSync(promptDir, { recursive: true });
  fs.writeFileSync(path.join(cfgDir, 'ok.json'), '{"ok":true}');
  fs.writeFileSync(path.join(promptDir, 'hello.txt'), 'hello\r\nworld');

  assert.deepEqual(resources.read('ok.json', root), { ok: true });
  assert.equal(resources.prompt('Matrix/hello.txt', root), 'hello\nworld');

  for (const bad of [
    '',
    'C:ok.json',
    'ok.json:ads',
    'ok\x00.json',
    'ok\n.json',
    '/ok.json',
    '\\ok.json',
    './ok.json',
    'a//ok.json',
    '../ok.json',
    'a/..',
  ]) {
    assert.throws(() => resources.read(bad, root), /配置资源路径无效/, `read should reject ${JSON.stringify(bad)}`);
    assert.throws(() => resources.prompt(bad, root), /提示词资源路径无效/, `prompt should reject ${JSON.stringify(bad)}`);
  }

  // Directory masquerading as override file must be rejected by promptPath.
  const overrideDir = path.join(resources.runtimeOverrideRoot(root), 'Prompt', 'Matrix', 'hello.txt');
  fs.mkdirSync(overrideDir, { recursive: true });
  assert.throws(() => resources.promptPath('Matrix/hello.txt', root), /普通文件/);
  fs.rmSync(overrideDir, { recursive: true, force: true });

  // Symlinks inside Config or Prompt must be rejected when OS grants symlink creation.
  const outside = makeTemp(t, 'res-w49-out-');
  const secretJson = path.join(outside, 'secret.json');
  const secretTxt = path.join(outside, 'secret.txt');
  fs.writeFileSync(secretJson, '{"leaked":1}');
  fs.writeFileSync(secretTxt, 'secret prompt');

  const linkJson = path.join(cfgDir, 'link.json');
  if (tryFileSymlink(secretJson, linkJson)) {
    assert.throws(() => resources.read('link.json', root), /普通文件/);
  }
  const linkTxt = path.join(promptDir, 'link.txt');
  if (tryFileSymlink(secretTxt, linkTxt)) {
    assert.throws(() => resources.prompt('Matrix/link.txt', root), /普通文件/);
  }
});

test('prompt-sections validates changes array/items, rejects malformed sections/archive, and tolerates missing file on rollback', (t) => {
  const dir = makeTemp(t, 'ps-w49-');
  const sectionsFile = path.join(dir, 'Eyra.sections.json');
  const write = (f, data) => fs.writeFileSync(f, data);
  const lib = promptSections.library(dir, {
    protectDefaults: () => {},
    read: () => ({ text: 'legacy body', source: 'custom' }),
    readDefault: (id) => ({ text: `default-${id}`, version: `v-${id}` }),
    agreement: () => ({ exists: false, text: '' }),
    write,
  });

  // Non-array or malformed changes must fail fast with domain errors before touching disk.
  for (const bad of [null, undefined, 'str', 123, {}, [null], [['nested']]]) {
    assert.throws(() => lib.save(bad, () => ''), /变更/);
  }
  assert.equal(fs.existsSync(sectionsFile), false);

  // Malformed sections (array) or non-string archive on disk must be rejected.
  fs.writeFileSync(sectionsFile, JSON.stringify({ schema: 1, sections: [] }));
  assert.throws(() => lib.read(() => ''), /版本无法识别/);
  fs.writeFileSync(sectionsFile, JSON.stringify({
    schema: 1,
    sections: { self: { text: 'a' }, work: { text: 'b' }, boundary: { text: 'c' } },
    archive: { bad: true },
  }));
  assert.throws(() => lib.read(() => ''), /版本无法识别/);
  fs.unlinkSync(sectionsFile);

  // Non-string change.id/version must be rejected.
  const rows = lib.read(() => '');
  assert.throws(() => lib.save([{ id: 123, version: rows[0].version, text: 'x' }], () => ''), /提示词已变化/);

  // Valid first save + rollback succeeds cleanly (and rollback removes newly created file).
  const tx = lib.save([{ id: rows[0].id, version: rows[0].version, text: 'updated self' }], () => '');
  assert.equal(fs.existsSync(sectionsFile), true);
  tx.rollback();
  assert.equal(fs.existsSync(sectionsFile), false);
});
