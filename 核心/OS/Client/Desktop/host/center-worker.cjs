'use strict';

const path = require('node:path');
const {spawn} = require('node:child_process');

function createCenterWorker({root, profile, report = () => {}, graceMs = 5000, killMs = 2000}) {
  const executable = path.join(root, 'runtime', 'central', process.platform === 'win32' ? 'center-worker.exe' : 'center-worker');
  let child, exited, closing = false, retryAt = 0;
  const upgradeRestarts = [];

  function sample() {
    if (closing || Date.now() < retryAt) return;
    if (!child) {
      const next = spawn(executable, ['--root', root, '--data-root', profile], {
        cwd: root, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'],
      });
      child = next;
      next.stdin?.on('error', () => {});
      let done = false;
      exited = new Promise(resolve => {
        const settle = (upgraded = false) => {
          if (done) return;
          done = true;
          if (child === next) child = null;
          let allowImmediate = false;
          if (!closing && upgraded) {
            const now = Date.now();
            while (upgradeRestarts.length && now - upgradeRestarts[0] > 60000) upgradeRestarts.shift();
            upgradeRestarts.push(now);
            if (upgradeRestarts.length <= 3) {
              allowImmediate = true;
            } else {
              retryAt = now + 20000;
              report('center-worker-exited', 'upgrade-loop-75');
            }
          } else if (!closing) {
            retryAt = Date.now() + 20000;
          }
          resolve();
          if (allowImmediate) sample();
        };
        next.once('error', error => {
          report('center-worker', error.code || 'unavailable');
          settle(false);
        });
        next.once('close', (code, signal) => {
          const upgraded = !closing && !signal && code === 75;
          if (!closing && !upgraded) report('center-worker-exited', signal || String(code));
          settle(upgraded);
        });
      });
    }
    if (child?.stdin?.writable && !child.stdin.writableNeedDrain) child.stdin.write('sample\n');
  }

  async function close() {
    closing = true;
    const owned = child;
    const wait = exited;
    if (!owned || !wait) return;
    try { owned.stdin?.end(); } catch {}
    let termTimer, killTimer, capTimer;
    const capped = new Promise(resolve => {
      termTimer = setTimeout(() => { try { owned.kill(); } catch {} }, graceMs);
      killTimer = setTimeout(() => { try { owned.kill('SIGKILL'); } catch {} }, graceMs + killMs);
      capTimer = setTimeout(() => { if (child === owned) child = null; resolve(); }, graceMs + killMs + 1000);
      termTimer.unref?.(); killTimer.unref?.(); capTimer.unref?.();
    });
    try { await Promise.race([wait, capped]); }
    finally { clearTimeout(termTimer); clearTimeout(killTimer); clearTimeout(capTimer); }
  }
  return {sample, close};
}

module.exports = {createCenterWorker};
