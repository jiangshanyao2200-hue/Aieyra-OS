import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { exportSanitizedBaseline } from './os-growth-sync.mjs';

test('os-growth-sync rejects protected root/source mirrors case-insensitively on Windows and skips symlinked directories', (t) => {
  const realTmp = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(realTmp, 'growth-sync-s120-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const uiDir = path.join(dir, '中枢', 'UI');
  fs.mkdirSync(uiDir, { recursive: true });
  fs.writeFileSync(path.join(uiDir, 'clean.mjs'), 'export const ok = 1;\n', 'utf8');

  // Dry run collects the clean file
  const dry = exportSanitizedBaseline({ root: dir, dryRun: true });
  assert.equal(dry.ok, true);
  assert.equal(dry.files, 1);

  // Attempting to mirror into protected baseRoot or 中枢/ 核心 (including opposite case on Windows) MUST throw
  assert.throws(
    () => exportSanitizedBaseline({ root: dir, gitMirror: dir }),
    /禁止将 --git-mirror 指向源码仓库根目录/
  );
  if (process.platform === 'win32') {
    const toggledCase = dir.replace(/^[A-Za-z]:/, m => (m[0] === m[0].toUpperCase() ? m.toLowerCase() : m.toUpperCase()));
    assert.throws(
      () => exportSanitizedBaseline({ root: dir, gitMirror: toggledCase }),
      /禁止将 --git-mirror 指向源码仓库根目录/
    );
    assert.throws(
      () => exportSanitizedBaseline({ root: dir, gitMirror: path.join(toggledCase, '中枢', 'UI') }),
      /禁止将 --git-mirror 指向源码仓库根目录/
    );
  }

  // Symlinked file inside ALLOWED_ROOTS must never be exported
  const outside = path.join(dir, 'outside-secret.mjs');
  fs.writeFileSync(outside, 'export const leaked = true;\n', 'utf8');
  const linkPath = path.join(uiDir, 'linked.mjs');
  let linked = false;
  try { fs.symlinkSync(outside, linkPath, 'file'); linked = true; } catch {}
  if (linked) {
    const res = exportSanitizedBaseline({ root: dir, dryRun: true });
    assert.equal(res.files, 1, 'symlinked file must be skipped during baseline collection');
  }
});
