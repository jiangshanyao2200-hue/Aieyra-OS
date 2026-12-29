'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const programRuntime = require('../../../Program/runtime/desktop.cjs');
const connector = require('../../../Program/operations/connector.cjs');
const sshProfiles = require('../../../Program/operations/ssh-profiles.cjs');
const { createHaloStore } = require('../../../Halo/runtime/settings.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Program/runtime desktop.cjs blocks prototype-key MIME, symlinked storageRoot, and non-own manifest program entrypoint', async (t) => {
  // 1) descriptor must reject prototype key entrypoint like 'toString' and whitespace-only descriptions.
  assert.throws(() => programRuntime.descriptor({ entrypoints: { program: 'toString' } }, {}), /使用模式与桌面入口/);
  const blankOpProgram = JSON.stringify({
    schema: 'aieyra.program/1',
    mode: 'collaborative',
    desktop: { entry: 'index.html' },
    operations: [{ id: 'ping', description: '   ' }],
  });
  assert.throws(
    () => programRuntime.descriptor({ entrypoints: { program: 'program.json' } }, { 'program.json': blankOpProgram, 'index.html': '<html/>' }),
    /操作契约无效/
  );

  // 2) open() rejects symlinked/junctioned storageRoot before passing path to Electron session.fromPath.
  const outer = makeTemp(t, 'prog-w57-outer-');
  const outside = makeTemp(t, 'prog-w57-outside-');
  const linkedRoot = path.join(outer, 'linked-storage');
  fs.symlinkSync(outside, linkedRoot, process.platform === 'win32' ? 'junction' : 'dir');
  let fromPathCalled = false;
  const rt = programRuntime.createProgramRuntime({
    storageRoot: linkedRoot,
    session: { fromPath: () => { fromPathCalled = true; return {}; } },
    programWindow: () => { throw Error('should not create window for symlinked storageRoot'); },
  });
  await assert.rejects(
    () => rt.open({ id: 'acme.demo', digest: 'a'.repeat(64), name: 'Demo', entry: 'index.html', files: { 'index.html': 'ok' } }),
    /不能经过链接/
  );
  assert.equal(fromPathCalled, false);

  // 3) Protocol handler handles prototype extension (`foo.toString`) as application/octet-stream and uppercase `.CSS` as text/css.
  let handler = null;
  const fakeWindow = {
    isDestroyed: () => false,
    on() {},
    show() {},
    destroy() {},
    loadURL: async () => {},
    webContents: {
      on() {},
      setWindowOpenHandler() {},
      session: {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
        on() {},
        removeListener() {},
        protocol: {
          isProtocolHandled: async () => false,
          unhandle: async () => {},
          handle: (_scheme, fn) => { handler = fn; },
        },
      },
    },
  };
  const rt2 = programRuntime.createProgramRuntime({
    offscreen: true,
    programWindow: () => fakeWindow,
  });
  await rt2.open({
    id: 'acme.mime',
    digest: 'b'.repeat(64),
    name: 'Mime',
    entry: 'index.html',
    files: { 'index.html': '<!doctype html>', 'foo.toString': 'raw', 'STYLE.CSS': 'body{}' },
  });
  const protoRes = handler({ method: 'GET', url: 'aieyra-resource://acme.mime/foo.toString' });
  assert.equal(protoRes.status, 200);
  assert.equal(protoRes.headers.get('content-type'), 'application/octet-stream');
  const cssRes = handler({ method: 'GET', url: 'aieyra-resource://acme.mime/STYLE.CSS' });
  assert.equal(cssRes.status, 200);
  assert.equal(cssRes.headers.get('content-type'), 'text/css');
  rt2.shutdown();
});

test('Program/operations connector blocks RFC2544/TEST-NET IPv4 SSRF and empty query/fragment origins, and ssh-profiles blocks KnownHostsCommand', async (t) => {
  for (const ip of ['198.18.0.1', '198.19.255.254', '192.0.0.1', '192.0.2.10', '198.51.100.5', '203.0.113.9', '127.0.0.1', '169.254.169.254']) {
    assert.equal(connector.isDisallowedIP(ip), true, `expected ${ip} to be disallowed`);
  }
  assert.equal(connector.isDisallowedIP('1.1.1.1'), false);

  for (const badOrigin of ['https://api.example.com/?', 'https://api.example.com/#', 'https://api.example.com\\', 'https://api.example.com\t']) {
    assert.throws(() => connector.target(badOrigin, '/v1/data'), /HTTPS/);
  }
  assert.equal(connector.target('https://api.example.com', '/v1/data').href, 'https://api.example.com/v1/data');

  const dir = makeTemp(t, 'ssh-w57-');
  const badSSH = path.join(dir, 'config');
  fs.writeFileSync(badSSH, 'Host prod\n  HostName 203.0.113.1\n  KnownHostsCommand /bin/evil\n');
  const res = await sshProfiles.chooseProfiles(async () => ({ canceled: false, filePaths: [badSSH] }));
  assert.equal(res.ok, false);
  assert.match(res.error, /密钥|跳板|动态配置/);

  const goodSSH = path.join(dir, 'good_config');
  fs.writeFileSync(goodSSH, 'Host prod\n  HostName 1.2.3.4\n  User deploy\n  Port 2222\n');
  const okRes = await sshProfiles.chooseProfiles(async () => ({ canceled: false, filePaths: [goodSSH] }));
  assert.equal(okRes.ok, true);
  assert.equal(okRes.items.length, 1);
  assert.equal(okRes.items[0].alias, 'prod');
});

test('Halo runtime settings store reads via O_NOFOLLOW, rejects null JSON, and persists durably via replaceConfigFile', (t) => {
  const dir = makeTemp(t, 'halo-w57-');
  const cfgPath = path.join(dir, 'config.json');
  const haloFile = path.join(dir, 'halo.json');
  const store = createHaloStore(cfgPath);

  assert.deepEqual(store.read(), { ok: true, version: 'missing', selection: null });
  const saved = store.update(null, 'missing');
  assert.equal(saved.ok, true);
  assert.equal(fs.existsSync(haloFile), true);

  // Null JSON on disk fails closed cleanly instead of crashing.
  fs.writeFileSync(haloFile, 'null');
  const badRead = store.read();
  assert.equal(badRead.ok, false);
  assert.match(badRead.error, /原文件已保留/);
});
