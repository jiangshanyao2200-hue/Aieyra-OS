'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const vm = require('node:vm');

const { askPageDialog } = require('../host/page-dialog.cjs');

test('askPageDialog wires will-redirect, will-frame-navigate, will-attach-webview, and session permission/download denials once', async () => {
  const wcEvents = [];
  const sesListeners = [];
  let permReq = null, permCheck = null;
  const fakeSession = {
    setPermissionRequestHandler(fn) { permReq = fn; },
    setPermissionCheckHandler(fn) { permCheck = fn; },
    on(ev, fn) { sesListeners.push({ ev, fn }); },
  };
  const owner = new EventEmitter();
  owner.isDestroyed = () => false;

  class FakeBox extends EventEmitter {
    constructor() {
      super();
      this._destroyed = false;
      this.webContents = Object.assign(new EventEmitter(), {
        session: fakeSession,
        setWindowOpenHandler() {},
      });
      const origOn = this.webContents.on.bind(this.webContents);
      this.webContents.on = (ev, fn) => { wcEvents.push(ev); return origOn(ev, fn); };
    }
    isDestroyed() { return this._destroyed; }
    close() { this._destroyed = true; }
    async loadFile() {
      queueMicrotask(() => this.emit('page-title-updated', { preventDefault() {} }, 'aieyra:cancel'));
    }
  }

  const r1 = await askPageDialog(FakeBox, owner, { kind: 'alert', message: 'hi', value: '', offscreen: true });
  assert.equal(r1, null);
  assert.ok(wcEvents.includes('will-navigate'));
  assert.ok(wcEvents.includes('will-redirect'));
  assert.ok(wcEvents.includes('will-frame-navigate'));
  assert.ok(wcEvents.includes('will-attach-webview'));
  assert.equal(permCheck(), false);
  let granted = true;
  permReq(null, 'media', v => { granted = v; });
  assert.equal(granted, false);
  assert.equal(sesListeners.filter(x => x.ev === 'will-download').length, 1);

  // Second dialog sharing same session must NOT add duplicate will-download listener
  await askPageDialog(FakeBox, owner, { kind: 'confirm', message: 'ok?', value: '', offscreen: true });
  assert.equal(sesListeners.filter(x => x.ev === 'will-download').length, 1);
});

test('page-dialog.mjs fails closed with aieyra:cancel on malformed location.hash instead of hanging modal', () => {
  const src = fs.readFileSync(require.resolve('../ui/page-dialog.mjs'), 'utf8');
  const doc = {
    title: '',
    getElementById: () => ({ textContent: '', hidden: false, value: '', focus() {}, select() {}, setAttribute() {} }),
  };
  assert.throws(() => {
    vm.runInNewContext(src, {
      document: doc,
      location: { hash: '#%E0%A4%A' },
      addEventListener() {},
      decodeURIComponent,
      encodeURIComponent,
      JSON,
      String,
      Error,
    });
  }, /invalid dialog payload/);
  assert.equal(doc.title, 'aieyra:cancel');
});
