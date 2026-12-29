import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { queueFile, queueStatus, enqueue, tryEnter, leave } from './link-queue.mjs';

test('Wave 115: link-queue rejects UNC/NT/ctrl/.. bases, hardlinked sqlite/sidecar files, and survives corrupt observation JSON', () => {
  for (const badBase of [
    '\\\\evil.invalid\\share',
    '\\??\\C:\\Windows\\Temp',
    'C:\\Temp\\sub\\..\\other',
    'C:\\Temp\\bad\x1bdir',
  ]) {
    assert.throws(() => queueFile(undefined, badBase), /无法确认有效/);
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w115-lq-'));
  try {
    const dbFile = path.join(dir, 'queue.sqlite3');
    const ticket = enqueue(dbFile, 'replay', 'center');
    assert.equal(tryEnter(ticket), true);

    // Inject corrupt JSON directly into observations.detail; queueStatus must degrade cleanly instead of crashing
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
    const db = new DatabaseSync(dbFile);
    try {
      db.prepare('INSERT OR REPLACE INTO observations VALUES(?, ?)').run(ticket.seq, '{corrupt-json');
    } finally {
      db.close();
    }

    const st = queueStatus(dbFile);
    assert.equal(st.state, 'busy');
    assert.deepEqual(st.jobs[0].observation, { corrupt: true });
    assert.equal(leave(ticket, 'passed'), 1);

    // Hardlinked SQLite DB file must be rejected before opening
    const hl = path.join(dir, 'queue-hl.sqlite3');
    fs.linkSync(dbFile, hl);
    assert.throws(() => queueStatus(dbFile), /不能为链接或非普通文件/);
    fs.unlinkSync(hl);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
