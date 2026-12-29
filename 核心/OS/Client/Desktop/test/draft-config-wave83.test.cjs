'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const cfg = require('../src/config.cjs');
const sessionModel = require('../src/session-model.cjs');
const { createRecovery } = require('../src/connection-recovery.cjs');
const { createGroupDraftStore } = require('../host/group-draft.cjs');
const { createComposerDraft } = require('../host/composer-draft.cjs');

test('config.cjs rejects UNC and control-char paths cleanly before reading', () => {
  assert.throws(() => cfg.load('\\\\127.0.0.1\\share\\config.json'));
  assert.throws(() => cfg.load('/tmp/bad\x00/config.json'));
});

test('session-model.cjs rejects UNC/control config paths and oversized/non-file selections', () => {
  assert.throws(() => sessionModel.filename('\\\\127.0.0.1\\share\\config.json', 'sess1'), /配置路径无效/);
  assert.throws(() => sessionModel.filename('/tmp/config.json', 'bad\x7fsess'), /会话标识无效/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w83-sessmodel-'));
  try {
    const file = path.join(dir, 'config.json');
    const target = sessionModel.filename(file, 'sess-1');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, ' '.repeat(70 * 1024));
    assert.throws(() => sessionModel.read(file, 'sess-1'), /会话模型选择文件损坏/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('connection-recovery.cjs validates key_sha256 and profile.id/base_url strictly on load', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w83-connrec-'));
  try {
    const file = path.join(dir, 'config.json');
    const rec = createRecovery(file, () => ({ ok: true }));
    const target = file + '.connection-recovery.json';

    // Missing key_sha256 or profile.base_url must be rejected (prevents undefined===undefined match)
    fs.writeFileSync(
      target,
      JSON.stringify({
        schema: 1,
        at: new Date().toISOString(),
        connection_id: 'c1',
        profile: { model: 'm1' },
      })
    );
    assert.throws(() => rec.status(), /连接恢复记录无效/);

    // Valid recovery record loads cleanly
    fs.writeFileSync(
      target,
      JSON.stringify({
        schema: 1,
        at: new Date().toISOString(),
        connection_id: 'c1',
        key_sha256: crypto.createHash('sha256').update('sk-ok').digest('hex'),
        profile: { id: 'p1', base_url: 'https://api.example.com/v1', model: 'm1', api_protocol: 'responses' },
      })
    );
    const st = rec.status();
    assert.equal(st.ok, true);
    assert.equal(st.available, true);
    assert.equal(st.model, 'm1');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('group-draft and composer-draft reject UNC/control workdir and read/save cleanly via single-fd O_NOFOLLOW', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w83-drafts-'));
  try {
    const cfgDir = path.join(dir, 'Config');
    fs.mkdirSync(cfgDir, { recursive: true });
    const config = path.join(cfgDir, 'config.json');
    fs.writeFileSync(config, '{}');

    assert.throws(() => createComposerDraft(config, '\\\\127.0.0.1\\share\\work'), /工作目录无效/);
    assert.throws(() => createComposerDraft(config, path.join(dir, 'bad\x07dir')), /工作目录无效/);

    const groupStore = createGroupDraftStore(config);
    const gid = 'a'.repeat(32);
    const loaded = await groupStore.load(gid);
    assert.equal(loaded.revision, 'missing');
    const saved = await groupStore.save({ id: gid, text: 'hello group', expected_revision: 'missing' });
    assert.equal(saved.ok, true);
    const reloaded = await groupStore.load(gid);
    assert.equal(reloaded.text, 'hello group');
    assert.equal(reloaded.revision, saved.revision);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
