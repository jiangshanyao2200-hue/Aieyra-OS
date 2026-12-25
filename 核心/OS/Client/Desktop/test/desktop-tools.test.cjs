'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const desktop = path.join(__dirname, '..');
const pkg = require('../package.json');

function run(entry, mode, env = {}) {
  return spawnSync(process.execPath, [entry, mode], {
    env: {...process.env, ...env}, encoding: 'utf8', windowsHide: true, timeout: 10000
  });
}

function temporary(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desktop-tools-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  return dir;
}

test('desktop script names resolve to actual checks', () => {
  for (const name of ['ensure', 'config_path', 'selftest', 'syntax', 'typecheck']) {
    const cmd = pkg.scripts[name];
    assert.match(cmd, /^node tools\/check\.cjs (runtime|config-path|syntax|typecheck|test)$/);
    assert.ok(fs.statSync(path.join(desktop, cmd.split(' ')[1])).isFile());
  }
});

test('config-path honors the resource root without initializing a profile', t => {
  const root = temporary(t);
  const cfg = path.join(root, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfg));
  fs.writeFileSync(cfg, '{}');
  const result = run(path.join(desktop, 'tools', 'check.cjs'), 'config-path', {AIEYRA_RESOURCE_ROOT:root});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), cfg);
  assert.deepEqual(fs.readdirSync(root), ['Config']);
  assert.equal(fs.readFileSync(cfg, 'utf8'), '{}');
});

test('missing Electron is reported before workspace startup without installing anything', t => {
  const dir = temporary(t);
  const entry = path.join(dir, 'tools', 'check.cjs');
  fs.mkdirSync(path.dirname(entry));
  fs.copyFileSync(path.join(desktop, 'tools', 'check.cjs'), entry);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({devDependencies:pkg.devDependencies}));
  const result = run(entry, 'runtime');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Setup-Aieyra\.ps1/);
  assert.equal(fs.existsSync(path.join(dir, 'node_modules')), false);
});

test('Windows runtime checks Link assets even with a matching Electron version', {skip:process.platform !== 'win32'}, t => {
  const dir = temporary(t);
  const entry = path.join(dir, 'tools', 'check.cjs');
  const dist = path.join(dir, 'node_modules', 'electron', 'dist');
  fs.mkdirSync(path.dirname(entry));
  fs.copyFileSync(path.join(desktop, 'tools', 'check.cjs'), entry);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({devDependencies:pkg.devDependencies}));
  fs.mkdirSync(path.join(dist, 'resources'), {recursive:true});
  fs.writeFileSync(path.join(dist, 'version'), pkg.devDependencies.electron);
  fs.writeFileSync(path.join(dist, 'electron.exe'), 'mock');
  for (const empty of [false, true]) {
    if (empty) fs.writeFileSync(path.join(dist, 'resources', 'default_app.asar'), '');
    const result = run(entry, 'runtime');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /default_app\.asar/);
  }
});
