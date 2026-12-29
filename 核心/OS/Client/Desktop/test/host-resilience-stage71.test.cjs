'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const { createServers } = require('../../../Program/os/servers/service.cjs');
const registry = require('../host/modules/registry.cjs');

test('SSH PTY stream/stderr error events never crash main process and terminal dimensions are safely clamped', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-ssh-pty-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
 const emitted = [];
 let lastShellOpts = null;
 const resizeCalls = [];
 let activeStream = null;

 class FakeSSHClient extends EventEmitter {
  connect(opts) {
   if (typeof opts.hostVerifier === 'function' && !opts.hostVerifier('fake-host-fingerprint')) return;
   setImmediate(() => this.emit('ready'));
  }
  shell(opts, cb) {
   lastShellOpts = opts;
   const stream = Object.assign(new EventEmitter(), {
    stderr: new EventEmitter(),
    destroyed: false,
    writable: true,
    write() {},
    setWindow(r, c, h, w) { resizeCalls.push([r, c, h, w]); },
    close() { this.destroyed = true; this.writable = false; },
   });
   activeStream = stream;
   cb(null, stream);
  }
  end() {}
  destroy() {}
 }

 const owner = new EventEmitter();
 const srv = createServers({
  dataDir: dir,
  safeStorage: {
   isEncryptionAvailable: () => true,
   encryptString: s => Buffer.from(String(s), 'utf8'),
   decryptString: b => Buffer.from(b).toString('utf8'),
  },
  Client: () => new FakeSSHClient(),
  emit: (_owner, payload) => emitted.push(payload),
 });
 t.after(() => srv.close());

 const saved = await srv.call({ action: 'save', name: 'box', host: '127.0.0.1', port: 22, user: 'dev', auth: 'password', secret: 'pw' });
 const id = saved.server.id;
 const ch = await srv.call({ action: 'connect', id });
 if (ch.challenge) await srv.call({ action: 'connect', id, trust: ch.challenge });

 const opened = await srv.call({ action: 'terminal_open', id, cols: -50, rows: NaN }, owner);
 assert.equal(opened.ok, true);
 assert.deepEqual({ cols: lastShellOpts.cols, rows: lastShellOpts.rows }, { cols: 10, rows: 30 });

 await srv.call({ action: 'terminal_resize', key: opened.key, rows: 999, cols: -5 }, owner);
 assert.deepEqual(resizeCalls.at(-1), [200, 10, 0, 0]);

 // Emitting 'error' on stream and stream.stderr must NOT throw uncaught exception and must emit terminal_closed once.
 assert.doesNotThrow(() => activeStream.emit('error', new Error('channel reset')));
 assert.doesNotThrow(() => activeStream.stderr.emit('error', new Error('stderr reset')));
 assert.equal(emitted.filter(e => e.type === 'terminal_closed' && e.key === opened.key).length, 1);
 await assert.rejects(srv.call({ action: 'terminal_input', key: opened.key, data: 'ls\n' }, owner), /终端已关闭/);
});

test('modules/registry enforces 16-connection cap on unauthenticated sockets and closes promptly without 3s hang', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-reg-cap-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 // 1) Unauthenticated silent socket must NOT stall published.close() for 3000ms.
 const pub1 = await registry.publish({ id: 'os', configDir: dir });
 const silent = net.connect(pub1.record.port, '127.0.0.1');
 await new Promise(resolve => silent.once('connect', resolve));
 const started = Date.now();
 await pub1.close();
 const elapsed = Date.now() - started;
 silent.destroy();
 assert.ok(elapsed < 1000, `published.close() stalled ${elapsed}ms waiting on unauthenticated socket`);

 // 2) 16 silent unauthenticated sockets saturate the cap; 17th is rejected promptly.
 const pub2 = await registry.publish({ id: 'os', configDir: dir });
 t.after(() => pub2.close());
 const sockets = [];
 try {
  for (let i = 0; i < 16; i++) {
   const s = net.connect(pub2.record.port, '127.0.0.1');
   s.on('error', () => {});
   await new Promise(resolve => s.once('connect', resolve));
   sockets.push(s);
  }
  const extra = net.connect(pub2.record.port, '127.0.0.1');
  extra.on('error', () => {});
  const closedFast = await new Promise(resolve => {
   const timer = setTimeout(() => resolve(false), 600);
   extra.once('close', () => { clearTimeout(timer); resolve(true); });
  });
  extra.destroy();
  assert.equal(closedFast, true, '17th unauthenticated socket must be destroyed immediately by cap');
 } finally {
  for (const s of sockets) s.destroy();
 }
});

test('workspace desktop arrange() and servers-program acceptSource() attach rejection handlers to Promise.race losers', () => {
 const wsSrc = fs.readFileSync(path.join(__dirname, '../../../Program/workspace/desktop.cjs'), 'utf8');
 assert.match(wsSrc, /const job=await Promise\.race\(\[queued,done\]\);\s*(?:\/\/[^\n]*\n\s*)?done\.catch\(\(\)=>\{\}\);/);
 const srvSrc = fs.readFileSync(path.join(__dirname, '../host/servers-program.cjs'), 'utf8');
 assert.match(srvSrc, /const reads=Promise\.all\([^\n]+\);\s*reads\.catch\(\(\)=>\{\}\);/);
});
