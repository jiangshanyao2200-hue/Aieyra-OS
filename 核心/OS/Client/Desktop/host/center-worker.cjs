'use strict';

const path = require('node:path');
const {spawn} = require('node:child_process');

function createCenterWorker({root, profile, report = () => {}}) {
  const executable = path.join(root, 'runtime', 'central', process.platform === 'win32' ? 'center-worker.exe' : 'center-worker');
  let child, exited, closing = false, retryAt = 0;

  function sample() {
    if (closing || Date.now() < retryAt) return;
    if (!child) {
      const next = spawn(executable, ['--root', root, '--data-root', profile], {
        cwd: root, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'],
      });
      child = next;
      next.stdin.on('error', () => {});
      next.on('error', error => report('center-worker', error.code || 'unavailable'));
      exited = new Promise(resolve => next.once('close', (code, signal) => {
        const upgraded = !closing && !signal && code === 75;
        if (!closing && !upgraded) {
          retryAt = Date.now() + 20000;
          report('center-worker-exited', signal || String(code));
        }
        child = null;
        resolve();
        if (upgraded) sample();
      }));
    }
    if (child.stdin.writable && !child.stdin.writableNeedDrain) child.stdin.write('sample\n');
  }

  async function close() {
    closing = true;
    if (!child) return;
    const owned = child;
    owned.stdin.end();
    const timer = setTimeout(() => owned.kill(), 5000);
    try { await exited; } finally { clearTimeout(timer); }
  }
  return {sample, close};
}

module.exports = {createCenterWorker};
