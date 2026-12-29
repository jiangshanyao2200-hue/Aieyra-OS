'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { createChatLayerPreferences } = require('../host/chat-layer-preferences.cjs');
const { ServiceHost, health } = require('../../../Program/official/link/product/desktop/service-host.cjs');
const officeProcess = require('../../../Program/official/link/product/desktop/office-process.cjs');
const { publishOffice } = require('../../../Program/official/link/product/desktop/public-office.cjs');
const windowStatus = require('../../../Program/official/link/product/desktop/window-status.cjs');

test('chat-layer-preferences reads back saved preferences on subsequent calls (status=valid regression)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-chatlayer-'));
  try {
    const file = path.join(dir, 'chat-layer.json');
    const prefs = createChatLayerPreferences(file);

    const first = prefs.call({ key: 'home:main', open: true, position: { x: 0.25, y: 0.75 } });
    assert.equal(first.ok, true);
    assert.equal(first.open, true);
    assert.deepEqual(first.position, { x: 0.25, y: 0.75 });

    // Second call previously threw "对话显示偏好暂不可读" because inspected.status is 'valid', not 'ok'
    const second = prefs.call({ key: 'home:main' });
    assert.equal(second.ok, true);
    assert.equal(second.open, true);
    assert.deepEqual(second.position, { x: 0.25, y: 0.75 });

    // New instance cold-reading existing file also works
    const reloaded = createChatLayerPreferences(file);
    const third = reloaded.call({ key: 'home:main', open: false });
    assert.equal(third.ok, true);
    assert.equal(third.open, false);

    // Rejects UNC / control-char file paths
    assert.throws(() => createChatLayerPreferences('\\\\server\\share\\x.json').call({ key: 'home:main' }), /路径无效/);
    assert.throws(() => createChatLayerPreferences(path.join(dir, 'bad\x00.json')).call({ key: 'home:main' }), /路径无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser.cjs checks inspectJson status === valid for both config language and portal bounds', () => {
  const src = fs.readFileSync(path.join(__dirname, '../host/browser.cjs'), 'utf8');
  assert.doesNotMatch(src, /parsed\.status\s*===\s*['"]ok['"]/);
  assert.match(src, /parsed\.status\s*===\s*['"]valid['"]/);
  assert.match(src, /inspected\.status\s*===\s*['"]valid['"]/);
});

test('ServiceHost blocks case-variant Windows containment bypass and health enforces body size limit', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-svchost-'));
  try {
    const linkRoot = path.join(dir, 'LinkSoftware');
    const insideData = path.join(linkRoot, 'sub', 'data');
    const runtimeRoot = path.join(dir, 'runtime');
    const caseVariantData =
      process.platform === 'win32'
        ? insideData[0].toLowerCase() + insideData.slice(1)
        : insideData;
    assert.throws(
      () => new ServiceHost({ linkRoot, dataRoot: caseVariantData, runtimeRoot }),
      /private_data_must_be_outside_software/
    );

    // health() rejects oversized body cleanly
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('x'.repeat(10000));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const origin = `http://127.0.0.1:${server.address().port}`;
      await assert.rejects(() => health(origin, 'a'.repeat(64)), /invalid_health_response/);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('office-process readRecord rejects oversized/UNC/control paths and reads valid JSON', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-officeproc-'));
  try {
    const okFile = path.join(dir, 'office.json');
    fs.writeFileSync(okFile, JSON.stringify({ state: 'ready', port: 17936 }));
    const parsed = await officeProcess.readRecord(okFile);
    assert.deepEqual(parsed, { state: 'ready', port: 17936 });

    const missing = await officeProcess.readRecord(path.join(dir, 'missing.json'));
    assert.equal(missing, null);

    const hugeFile = path.join(dir, 'huge.json');
    fs.writeFileSync(hugeFile, 'a'.repeat(70000));
    await assert.rejects(() => officeProcess.readRecord(hugeFile), /invalid_record_file/);

    await assert.rejects(() => officeProcess.readRecord('\\\\server\\share\\office.json'), /invalid_record_path/);
    await assert.rejects(() => officeProcess.readRecord(path.join(dir, 'bad\x07.json')), /invalid_record_path/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('public-office rejects non-absolute or UNC keyFile cleanly via report', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-puboff-'));
  try {
    fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'runtime'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'config', 'public-office.json'),
      JSON.stringify({
        endpoint: 'https://example.invalid/api/v1/together/office',
        keyFile: '\\\\server\\share\\secret.key',
      })
    );
    let reported = null;
    const done = new Promise((resolve) => {
      const stop = publishOffice({
        dataRoot: dir,
        origin: 'http://127.0.0.1:1',
        report: async (err) => {
          reported = err;
          resolve(stop);
        },
      });
    });
    const stop = await done;
    await stop();
    assert.match(reported?.message || '', /工位投影文件路径无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('window-status serve/read verifies matching snapshot and rejects oversized or non-object replies', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-winstat-'));
  try {
    const svc = { release: '0.3.0', runtime_id: 'abc123' };
    const server1 = windowStatus.serve(dir, async () => ({
      pid: process.pid,
      shell_release: '0.3.0',
      document_release: '0.3.0',
      runtime_id: 'abc123',
    }));
    await new Promise((resolve) => server1.once('listening', resolve));
    try {
      const res = await windowStatus.read(dir, svc);
      assert.equal(res.state, 'current');
    } finally {
      await new Promise((resolve) => server1.close(resolve));
    }

    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'w76-winstat-big-'));
    try {
      const server2 = windowStatus.serve(dir2, async () => ({ pad: 'x'.repeat(3000) }));
      await new Promise((resolve) => server2.once('listening', resolve));
      try {
        const res = await windowStatus.read(dir2, svc);
        assert.equal(res.state, 'unconfirmed');
      } finally {
        await new Promise((resolve) => server2.close(resolve));
      }
    } finally {
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
