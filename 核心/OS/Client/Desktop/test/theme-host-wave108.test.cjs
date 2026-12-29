'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const themeSettings = require('../../../Theme/runtime/settings.cjs');
const themePresets = require('../../../Theme/runtime/presets.cjs');
const modPackages = require('../host/mod-packages.cjs');
const centerRevisions = require('../host/center-revisions.cjs');
const { exportAgentTemplate } = require('../host/agent-template-export.cjs');
const { createOnboarding } = require('../host/onboarding.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Theme runtime blocks blob:/vbscript: CSS, hardlinked os-appearance.json, and DEL in preset names', (t) => {
  assert.equal(themeSettings.themeCssSafe(':root { --x: blob:https://a.invalid/1; }'), false);
  assert.equal(themeSettings.themeCssSafe(':root { --x: vbscript:msgbox(1); }'), false);
  assert.equal(themeSettings.themeCssSafe('body { color: #112233; }'), true);

  assert.throws(
    () => themePresets.parsePreset({
      schema: 'aieyra.theme-preset/1',
      name: 'Bad\x7fName',
      theme: { id: 'aieyra.demo', digest: 'a'.repeat(64), definition: { schema: 'aieyra.theme/1', elements: '1.0.0' } },
      values: {},
    }),
    /预设名称无效/
  );

  // Hardlinked os-appearance.json must be rejected cleanly by read()
  const dir = makeTemp(t, 'w108-theme-');
  const cfgPath = path.join(dir, 'config.json');
  fs.writeFileSync(cfgPath, '{}\n');
  const appearPath = path.join(dir, 'os-appearance.json');
  fs.writeFileSync(appearPath, JSON.stringify({ schema_version: 1 }) + '\n');
  const aliasPath = path.join(dir, 'os-appearance-link.json');
  fs.linkSync(appearPath, aliasPath);

  const store = themeSettings.createAppearanceStore(cfgPath);
  const res = store.read();
  assert.equal(res.ok, false);
  assert.equal(res.code, 'appearance_invalid');

  // Counterexample: after removing hardlink alias, read() succeeds
  fs.unlinkSync(aliasPath);
  const ok = store.read();
  assert.equal(ok.ok, true);
});

test('mod-packages readPackageFile rejects NT paths, dot segments, and hardlinked files while reading clean package files', (t) => {
  const dir = makeTemp(t, 'w108-modpkg-');
  const data = Buffer.from('{"ok":true}');
  const sha = crypto.createHash('sha256').update(data).digest('hex');
  const filePath = path.join(dir, 'entry.json');
  fs.writeFileSync(filePath, data);

  const validItem = {
    directory: dir,
    manifest: { files: { 'entry.json': { sha256: sha, size: data.length } } },
  };
  assert.deepEqual(modPackages.readPackageFile(validItem, 'entry.json'), data);

  assert.throws(() => modPackages.readPackageFile({ ...validItem, directory: '\\??\\C:\\Windows' }, 'entry.json'), /越界/);
  assert.throws(() => modPackages.readPackageFile({ ...validItem, directory: path.join(dir, 'a') + path.sep + '..' }, 'entry.json'), /越界/);
  assert.throws(() => modPackages.readPackageFile({
    directory: dir,
    manifest: { files: { 'sub/../entry.json': { sha256: sha, size: data.length } } },
  }, 'sub/../entry.json'), /越界/);

  const linkAlias = path.join(dir, 'entry-link.json');
  fs.linkSync(filePath, linkAlias);
  assert.throws(() => modPackages.readPackageFile(validItem, 'entry.json'), /链接/);
});

test('agent-template-export rejects NT paths, reserved Windows device names, and .. segments', async (t) => {
  const dir = makeTemp(t, 'w108-export-');
  const archive = Buffer.from('PK\x05\x06' + '\x00'.repeat(18));
  const sha = crypto.createHash('sha256').update(archive).digest('hex');
  const core = async () => ({
    package: 'mod:demo.agent@' + 'a'.repeat(64),
    filename: 'demo-1.0.0.zip',
    sha256: sha,
    archive: archive.toString('base64'),
  });
  for (const badPath of [
    '\\??\\C:\\Windows\\out.zip',
    path.join(dir, 'CON.zip'),
    path.join(dir, 'NUL .zip'),
    dir + path.sep + 'sub' + path.sep + '..' + path.sep + 'out.zip',
  ]) {
    await assert.rejects(
      () => exportAgentTemplate({
        core,
        dialog: { showSaveDialog: async () => ({ canceled: false, filePath: badPath }) },
        parent: null,
        id: 'ag1',
      }),
      /导出路径/
    );
  }
  const goodPath = path.join(dir, 'clean.zip');
  const res = await exportAgentTemplate({
    core,
    dialog: { showSaveDialog: async () => ({ canceled: false, filePath: goodPath }) },
    parent: null,
    id: 'ag1',
  });
  assert.equal(res.ok, true);
  assert.deepEqual(fs.readFileSync(goodPath), archive);
});

test('onboarding rejects control chars in api_key and center-revisions observes valid revisions safely', async (t) => {
  const dir = makeTemp(t, 'w108-onb-');
  const cfgPath = path.join(dir, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, JSON.stringify({ language: 'zh-CN' }) + '\n');

  const onb = createOnboarding(async () => ({ ok: true }), cfgPath);
  await assert.rejects(
    () => onb('onboarding_catalog', { base_url: 'https://api.example.com/v1', api_key: 'sk-bad\x1bkey' }, 'sess-1'),
    /请输入有效密钥/
  );

  // center-revisions recordChange + observeChanges work cleanly on valid config
  let ran = false;
  centerRevisions.recordChange(cfgPath, 'config', { before: 'a'.repeat(64), after: 'b'.repeat(64), reason: 'w108' }, () => { ran = true; return 'ok'; });
  assert.equal(ran, true);
  const obs = await centerRevisions.observeChanges(cfgPath);
  assert.equal(obs.config.retained, 1);
});
