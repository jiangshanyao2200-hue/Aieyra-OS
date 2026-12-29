'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const cfgFile = require('../../../Core/platform/config-file.cjs');

test('config-file.cjs rejects hardlinked config files on version() and hardlinked temp files on replaceConfigFile()', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w100-cfgf-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const file = path.join(tmp, 'config.json');
  fs.writeFileSync(file, '{"ok":true}\n', 'utf8');
  const v = cfgFile.version(file);
  assert.match(v, /^[a-f0-9]{64}$/);

  const hardAlias = path.join(tmp, 'hard-config.json');
  let hl = false;
  try { fs.linkSync(file, hardAlias); hl = true; } catch {}
  if (hl) {
    assert.throws(() => cfgFile.version(file), err => err.code === 'config_symlink');
    fs.unlinkSync(hardAlias);

    const staged = path.join(tmp, 'staged.tmp');
    const stagedAlias = path.join(tmp, 'staged-hard.tmp');
    fs.writeFileSync(staged, '{"ok":2}\n', 'utf8');
    fs.linkSync(staged, stagedAlias);
    assert.throws(() => cfgFile.replaceConfigFile(staged, file, v), err => err.code === 'config_symlink');
    fs.unlinkSync(stagedAlias);
    fs.unlinkSync(staged);
  }
});
