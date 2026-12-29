'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const reader = require('../../../Program/operations/reader.cjs');
const sshProfiles = require('../../../Program/operations/ssh-profiles.cjs');

test('Wave 116: Program/operations/reader.cjs rejects NT \\??\\, control chars, raw .., and hardlinked new-api.json', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-w116-reader-'));
  try {
    for (const bad of [
      '\\??\\C:\\Windows\\Temp',
      dir + path.sep + 'sub' + path.sep + '..' + path.sep + 'other',
      dir + '\x1b',
    ]) {
      const res = await reader.readPortfolio(bad);
      assert.equal(res.ok, false, `expected reject for ${JSON.stringify(bad)}`);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const validDoc = {
      name: 'New API',
      at: nowSec,
      quoted: nowSec,
      service: 'api.example.com',
      partial: false,
      maxBonus: 0,
      groups: [{
        name: 'default',
        kind: 'token',
        matched: 1,
        count: 1,
        missing: [],
        drift: [],
        requests: 1,
        buckets: [1, 0, 0, 0, 0, 0, 0, 0],
        failures: 0,
        lastFailure: 0,
        e404: 0,
        e502: 0,
        rate: 1,
        base: 1,
        cost: 1,
        credits: 1,
        input: 10,
        output: 5,
        cache: 0,
      }],
    };
    const file = path.join(dir, 'new-api.json');
    fs.writeFileSync(file, JSON.stringify(validDoc));
    const okRes = await reader.readPortfolio(dir);
    assert.equal(okRes.ok, true);

    const hl = path.join(dir, 'new-api-hl.json');
    fs.linkSync(file, hl);
    const hlRes = await reader.readPortfolio(dir);
    assert.equal(hlRes.ok, false, 'hardlinked new-api.json must be rejected');
    fs.unlinkSync(hl);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 116: Program/operations/ssh-profiles.cjs rejects NT \\??\\, control chars, raw .., and hardlinked SSH config files', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-w116-ssh-'));
  try {
    for (const bad of [
      '\\??\\C:\\Windows\\Temp\\config',
      dir + path.sep + 'sub' + path.sep + '..' + path.sep + 'config',
      path.join(dir, 'bad\x1bconfig'),
    ]) {
      const res = await sshProfiles.chooseProfiles(async () => ({ canceled: false, filePaths: [bad] }));
      assert.equal(res.ok, false, `expected reject for ${JSON.stringify(bad)}`);
    }

    const cfgFile = path.join(dir, 'ssh_config');
    fs.writeFileSync(cfgFile, 'Host prod\n  HostName 198.51.100.10\n  User deploy\n  Port 22\n');
    const okRes = await sshProfiles.chooseProfiles(async () => ({ canceled: false, filePaths: [cfgFile] }));
    assert.equal(okRes.ok, true);
    assert.equal(okRes.items.length, 1);

    const hl = path.join(dir, 'ssh_config_hl');
    fs.linkSync(cfgFile, hl);
    const hlRes = await sshProfiles.chooseProfiles(async () => ({ canceled: false, filePaths: [cfgFile] }));
    assert.equal(hlRes.ok, false, 'hardlinked ssh config must be rejected');
    fs.unlinkSync(hl);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
