import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { scrubText } from './runtime-health.mjs';
import { createWorkspaceMonitor } from './workspace-monitor.mjs';
import { createQuery } from './cockpit-query.mjs';
import { OSWindowShell } from '../UI/os-window-shell.mjs';
import { paintRoleRing } from '../UI/role-identity.mjs';

test('scrubText redacts Cookie, Google AIza, GitHub, AWS keys, and non-HTTP credential URLs', () => {
  const sample = [
    'Cookie: session_id=secret123; csrf=abc',
    'AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz1234',
    'ghp_1234567890' + 'x'.repeat(26),
    'AKIAIOSFODNN7EXAMPLE',
    'postgres://admin:TopSecret99@db.internal:5432/prod',
    'redis://user:Pass88@cache.internal:6379/0',
  ].join(' | ');
  const out = scrubText(sample, 500);
  for (const leaked of ['secret123', 'AIzaSy', 'ghp_1234567890', 'AKIAIOSFODNN7EXAMPLE', 'TopSecret99', 'Pass88']) {
    assert.equal(out.includes(leaked), false, `expected ${leaked} to be redacted in: ${out}`);
  }
});

test('workspace-monitor re-arms watchers after watcher drop and lazily attaches runs watcher', () => {
  let watchCount = 0;
  let ensureRunsCalls = 0;
  let lastDrop = null;
  const fakeWatch = (dirty, _snap, onDrop) => {
    watchCount++;
    lastDrop = onDrop;
    const stop = () => {};
    stop.ensureRunsWatch = () => { ensureRunsCalls++; };
    return stop;
  };
  const monitor = createWorkspaceMonitor(
    { snapshotPath: path.join(os.tmpdir(), 'snap.json'), exe: 'Aieyra OS.exe' },
    { watch: fakeWatch, stat: () => '1', scan: async () => ({ status: { workspace: { revision: 1 } } }) }
  );
  monitor.revision();
  assert.equal(watchCount, 1);
  assert.equal(ensureRunsCalls, 1);

  // Simulate watcher error dropping watch handle -> next probe re-arms
  lastDrop();
  monitor.revision();
  assert.equal(watchCount, 2);
  assert.equal(ensureRunsCalls, 2);
  monitor.close();
});

test('cockpit-query exposes close() to release underlying desktop hub watchers', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage103-q-'));
  try {
    const query = createQuery({ profile: tmpDir, isolated: true });
    assert.equal(typeof query.close, 'function');
    query.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('OSWindowShell separates suspended state from stacked modal inert locks and skips unfocusable resume targets', () => {
  function makeEl(tag) {
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      className: '',
      tabIndex: 0,
      inert: false,
      disabled: false,
      hidden: false,
      isConnected: true,
      dataset: {},
      style: {},
      attrs: {},
      children: [],
      parentNode: null,
      focused: false,
      setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute(k) { return this.attrs[k] ?? null; },
      append(...nodes) {
        for (const n of nodes) {
          n.parentNode = this;
          n.isConnected = true;
          this.children.push(n);
        }
      },
      remove() {
        if (this.parentNode) {
          this.parentNode.children = this.parentNode.children.filter(c => c !== this);
          this.parentNode = null;
        }
        this.isConnected = false;
      },
      contains(target) {
        let cur = target;
        while (cur) {
          if (cur === this) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      closest(sel) {
        let cur = this;
        while (cur) {
          if (sel.includes('[hidden]') && cur.hidden) return cur;
          if (sel.includes('[inert]') && cur.inert) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      focus() {
        this.focused = true;
        doc.activeElement = this;
      },
      querySelectorAll() { return []; },
    };
    return el;
  }

  const doc = {
    activeElement: null,
    defaultView: {},
    createElement: (tag) => makeEl(tag),
  };
  const parent = makeEl('div');
  parent.ownerDocument = doc;
  const sibling = makeEl('div');
  parent.append(sibling);

  const w1 = OSWindowShell({ parent, modal: true, label: 'first' });
  w1.suspend();
  assert.equal(w1.layer.inert, true);

  // Second modal opens and closes while w1 is still suspended: w1.layer must STAY inert!
  const w2 = OSWindowShell({ parent, modal: true, label: 'second' });
  assert.equal(w1.layer.inert, true);
  w2.destroy(false);
  assert.equal(w1.layer.inert, true, 'w1 must remain inert while suspended after w2 closes');

  // Resuming w1 restores inert=false and focuses frame
  w1.resume();
  assert.equal(w1.layer.inert, false);
  assert.equal(doc.activeElement, w1.frame);

  w1.destroy(false);
  assert.equal(sibling.inert, false);
});

test('paintRoleRing blocks javascript:, https://, and data:image/svg+xml avatar URLs', () => {
  const created = [];
  const doc = {
    hidden: false,
    body: { dataset: {}, classList: { contains: () => false } },
    defaultView: { matchMedia: () => ({ matches: false }) },
    createElement(tag) {
      const classes = new Set();
      const el = {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: '',
        src: '',
        alt: '',
        dataset: { haloCustom: '1' },
        classList: {
          contains: c => classes.has(c),
          add: c => classes.add(c),
          remove: c => classes.delete(c),
          toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
        },
        style: { _m: {}, getPropertyValue(k) { return this._m[k] || ''; }, setProperty(k, v) { this._m[k] = v; } },
        attrs: {},
        children: [],
        parentNode: null,
        setAttribute(k, v) { this.attrs[k] = v; },
        getAttribute(k) { return this.attrs[k] ?? null; },
        insertAdjacentHTML() {},
        append(...ns) { for (const n of ns) { n.parentNode = this; this.children.push(n); } },
        remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; },
        querySelector() { return null; },
      };
      created.push(el);
      return el;
    },
  };

  for (const bad of ['javascript:alert(1)', 'https://evil.example/a.png', 'data:image/svg+xml;base64,PHN2Zz4=']) {
    const host = doc.createElement('div');
    paintRoleRing(host, { name: 'Eyra', avatar: bad }, 'idle', doc);
    const face = host.children.find(c => c.className === 'role-face');
    assert.ok(face, 'expected fallback face element');
    assert.equal(face.tagName, 'SPAN', `unsafe avatar ${bad} must render glyph SPAN, not IMG`);
    assert.equal(face.src, '');
  }

  // Safe base64 PNG data URL is allowed
  const okHost = doc.createElement('div');
  const safePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  paintRoleRing(okHost, { name: 'Eyra', avatar: safePng }, 'idle', doc);
  const okFace = okHost.children.find(c => c.className === 'role-face');
  assert.equal(okFace.tagName, 'IMG');
  assert.equal(okFace.src, safePng);
});
