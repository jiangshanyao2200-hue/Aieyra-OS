'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const osRoot = path.resolve(__dirname, '../../..');
const importOS = rel => import(pathToFileURL(path.join(osRoot, rel)).href);

function makeFakeDOM() {
  const listeners = new Map();
  const makeNode = (tag = 'div', nodeType = 1) => {
    const attrs = new Map();
    const classes = new Set();
    const children = [];
    const node = {
      tagName: tag.toUpperCase(),
      nodeType,
      id: '',
      className: '',
      dataset: {},
      style: {
        _props: new Map(),
        setProperty(k, v) { this._props.set(k, v); },
        getPropertyValue(k) { return this._props.get(k) || ''; },
      },
      hidden: false,
      disabled: false,
      textContent: '',
      innerHTML: '',
      parentNode: null,
      get parentElement() { return this.parentNode; },
      ownerDocument: null,
      childNodes: children,
      get children() { return children.filter(c => c.nodeType === 1); },
      get firstElementChild() { return this.children[0] || null; },
      get childElementCount() { return this.children.length; },
      get nextSibling() {
        if (!this.parentNode) return null;
        const idx = this.parentNode.childNodes.indexOf(this);
        return idx >= 0 ? this.parentNode.childNodes[idx + 1] || null : null;
      },
      get isConnected() {
        let cur = this;
        while (cur) {
          if (cur === doc.body || cur === doc.head || cur === doc.documentElement) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      classList: {
        add(...cs) { cs.forEach(c => classes.add(c)); node.className = [...classes].join(' '); },
        remove(...cs) { cs.forEach(c => classes.delete(c)); node.className = [...classes].join(' '); },
        contains(c) { return classes.has(c); },
        toggle(c, force) { const next = force !== undefined ? !!force : !classes.has(c); next ? classes.add(c) : classes.delete(c); node.className = [...classes].join(' '); return next; },
      },
      _open: false,
      popover: '',
      matches(sel) {
        if (sel === ':popover-open') return this._open;
        return false;
      },
      showPopover() { this._open = true; },
      hidePopover() { this._open = false; },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      getAttributeNames() { return [...attrs.keys()]; },
      append(...items) {
        for (const item of items) {
          if (item.parentNode) item.remove();
          item.parentNode = this;
          item.ownerDocument = doc;
          children.push(item);
        }
      },
      prepend(...items) {
        for (const item of [...items].reverse()) {
          if (item.parentNode) item.remove();
          item.parentNode = this;
          item.ownerDocument = doc;
          children.unshift(item);
        }
      },
      insertBefore(item, ref) {
        if (item.parentNode) item.remove();
        item.parentNode = this;
        item.ownerDocument = doc;
        const idx = ref ? children.indexOf(ref) : -1;
        if (idx >= 0) children.splice(idx, 0, item);
        else children.push(item);
        return item;
      },
      before(item) {
        if (this.parentNode) this.parentNode.insertBefore(item, this);
      },
      replaceChildren(...items) {
        while (children.length) { const c = children.pop(); c.parentNode = null; }
        this.append(...items);
      },
      replaceWith(next) {
        if (!this.parentNode) return;
        const p = this.parentNode;
        p.insertBefore(next, this);
        this.remove();
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.childNodes.indexOf(this);
        if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
        this.parentNode = null;
      },
      contains(target) {
        let cur = target;
        while (cur) { if (cur === this) return true; cur = cur.parentNode; }
        return false;
      },
      closest(sel) {
        let cur = this;
        while (cur) {
          if (sel === '.composer-menu-item' && cur.className.includes('composer-menu-item')) return cur;
          if (sel === '.hx-message > .chat-text' && cur.className.includes('chat-text') && cur.parentNode?.className?.includes('hx-message')) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const out = [];
        const walk = n => {
          for (const c of n.childNodes) {
            if (c.nodeType === 1) {
              if (sel === '*' || (sel === '[data-stop-run]' && c.dataset.stopRun) || (sel === '.composer-menu-item' && c.className.includes('composer-menu-item'))) out.push(c);
              walk(c);
            }
          }
        };
        walk(this);
        return out;
      },
      getBoundingClientRect() { return { left: 10, top: 100, right: 100, bottom: 130, width: 90, height: 30 }; },
      offsetWidth: 80,
      offsetHeight: 40,
      focus() { doc.activeElement = this; },
      _listeners: new Map(),
      addEventListener(type, fn) {
        if (!this._listeners.has(type)) this._listeners.set(type, new Set());
        this._listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) { this._listeners.get(type)?.delete(fn); },
      dispatchEvent(ev) {
        for (const fn of [...(this._listeners.get(ev.type) || [])]) fn(ev);
        return true;
      },
    };
    return node;
  };
  const win = {
    innerWidth: 1200,
    innerHeight: 800,
    _listeners: new Map(),
    addEventListener(t, fn) { if (!this._listeners.has(t)) this._listeners.set(t, new Set()); this._listeners.get(t).add(fn); },
    removeEventListener(t, fn) { this._listeners.get(t)?.delete(fn); },
    requestAnimationFrame(fn) { return setTimeout(fn, 0); },
    cancelAnimationFrame(id) { clearTimeout(id); },
  };
  const doc = {
    defaultView: win,
    hidden: false,
    activeElement: null,
    documentElement: null,
    head: null,
    body: null,
    createElement: tag => { const n = makeNode(tag, 1); n.ownerDocument = doc; return n; },
    createComment: text => ({ nodeType: 8, data: text, ownerDocument: doc, parentNode: null, childNodes: [], remove() { if (this.parentNode) { const i = this.parentNode.childNodes.indexOf(this); if (i >= 0) this.parentNode.childNodes.splice(i, 1); this.parentNode = null; } } }),
    getElementById(id) {
      const find = n => {
        if (n.id === id) return n;
        for (const c of n.childNodes) { if (c.nodeType === 1) { const r = find(c); if (r) return r; } }
        return null;
      };
      return find(doc.documentElement);
    },
    querySelector(sel) { return doc.documentElement.querySelector(sel); },
    querySelectorAll(sel) { return doc.documentElement.querySelectorAll(sel); },
    getSelection() { return null; },
    addEventListener(t, fn) { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); },
    removeEventListener(t, fn) { listeners.get(t)?.delete(fn); },
    dispatchEvent(ev) { for (const fn of [...(listeners.get(ev.type) || [])]) fn(ev); return true; },
    _listeners: listeners,
  };
  doc.documentElement = makeNode('html');
  doc.head = makeNode('head');
  doc.body = makeNode('body');
  doc.documentElement.append(doc.head, doc.body);
  return { doc, win };
}

test('Stage 133 partner-controls handles secondary:null across frames without throwing', async () => {
  const { setupPartnerControls } = await importOS('Client/Desktop/ui/partner-controls.mjs');
  const { doc } = makeFakeDOM();
  const header = doc.createElement('div');
  header.id = 'emergence';
  doc.body.append(header);
  const stopBtn = doc.createElement('button');
  stopBtn.id = 'stop';
  doc.body.append(stopBtn);

  const ctrl = setupPartnerControls(doc, () => {});
  const frame1 = {
    program: 'workspace',
    expanded: true,
    decision: null,
    partners: { primary: { id: 'p1', name: 'Workspace', generation: 2, active: true }, secondary: null },
  };
  const frame2 = {
    program: 'workspace',
    expanded: true,
    decision: null,
    partners: { primary: { id: 'p1', name: 'Workspace-Updated', generation: 2, active: true }, secondary: null },
  };
  assert.doesNotThrow(() => ctrl.paint(frame1));
  assert.doesNotThrow(() => ctrl.paint(frame2));
  assert.equal(stopBtn.getAttribute('aria-label'), '停止 Workspace-Updated');
  assert.equal(header.querySelector('[data-stop-run]'), null, 'must not inject duplicate stop button above chat');
  ctrl.dispose();
});

test('Stage 133 Theme layout keeps freshly created detached bindings and evicts stale ones without recursion', async () => {
  const { applyLayoutTheme, bindThemeRenderer } = await importOS('Theme/runtime/layout.mjs');
  const { catalog } = await importOS('Theme/contract/definition.mjs');
  const { doc } = makeFakeDOM();
  globalThis.CustomEvent ??= class CustomEvent { constructor(type, opts) { this.type = type; this.detail = opts?.detail; } };
  const selection = {
    id: 'stage133-test',
    digest: 'a'.repeat(64),
    definition: {
      schema: 'aieyra.theme/1',
      elements: catalog.version,
      renderers: {
        'aieyra.content.attachment/1': {
          tag: 'span',
          style: { gap: '8px' },
          children: [{ slot: 'name' }, { slot: 'metadata' }],
        },
      },
    },
  };
  const res = applyLayoutTheme(doc, selection);
  assert.equal(res.ok, true, res.error);

  // Detached element created before appending to DOM must NOT be immediately evicted.
  const card = doc.createElement('button');
  const name = doc.createElement('span');
  const metadata = doc.createElement('small');
  card.append(name, metadata);
  const release = bindThemeRenderer(card, 'aieyra.content.attachment/1', { name, metadata });
  assert.ok(card._themeBinding, 'fresh detached binding must survive initial sheet()');
  assert.ok(card.querySelectorAll('*').some(n => n.dataset.themeRenderer === 'aieyra.content.attachment/1'));

  // Mount and detach 120 bindings, then trigger a new sheet() — must not stack overflow.
  for (let i = 0; i < 120; i++) {
    const c = doc.createElement('div');
    const n = doc.createElement('span');
    const m = doc.createElement('small');
    c.append(n, m);
    doc.body.append(c);
    bindThemeRenderer(c, 'aieyra.content.attachment/1', { name: n, metadata: m });
    c.remove();
  }
  doc.body.append(card);
  assert.doesNotThrow(() => release());
});

test('Stage 133 Theme sounds dispose tears down visibility and pagehide listeners', async () => {
  const { setupThemeSounds } = await importOS('Theme/runtime/sounds.mjs');
  const { doc, win } = makeFakeDOM();
  let unsubscribed = false;
  const sounds = setupThemeSounds({
    document: doc,
    subscribeVisibility: () => () => { unsubscribed = true; },
  });
  assert.equal(doc._listeners.get('visibilitychange')?.size, 1);
  assert.equal(win._listeners.get('pagehide')?.size, 1);
  sounds.dispose();
  assert.equal(unsubscribed, true);
  assert.equal(doc._listeners.get('visibilitychange')?.size, 0);
  assert.equal(win._listeners.get('pagehide')?.size, 0);
});

test('Stage 133 composer-menu disposes prior binding on rebind and always builds album item', async () => {
  const { bindComposerMenu } = await importOS('Client/Desktop/ui/composer-menu.mjs');
  const { doc } = makeFakeDOM();
  const row = doc.createElement('div');
  const add = doc.createElement('button');
  add.id = 'add-attachment';
  row.append(add);
  doc.body.append(row);

  let firstCalls = 0, secondCalls = 0;
  bindComposerMenu(doc, { file: () => { firstCalls++; } });
  const second = bindComposerMenu(doc, { file: () => { secondCalls++; }, album: () => {} });
  const menu = doc.getElementById('composer-menu');
  const albumItem = menu.querySelectorAll('.composer-menu-item').find(n => n.dataset.action === 'album');
  assert.ok(albumItem, 'album menu item must exist for later rebind');
  assert.equal(albumItem.hidden, false);

  const fileItem = menu.querySelectorAll('.composer-menu-item').find(n => n.dataset.action === 'file');
  menu.dispatchEvent({ type: 'click', target: fileItem });
  assert.equal(firstCalls, 0, 'prior listener must be disposed on rebind');
  assert.equal(secondCalls, 1);
  second.dispose();
});

test('Stage 133 Tool presentation guards Object.prototype keys and preserves data-theme-node', async () => {
  const { renderToolValue } = await importOS('Tool/presentation/value.mjs');
  const { projectionLabel, projectionState } = await importOS('Tool/presentation/projection.mjs');
  const { reconcilePresentation } = await importOS('Tool/presentation/retained-dom.mjs');
  const { doc } = makeFakeDOM();

  assert.equal(projectionState('toString'), 'toString');
  assert.equal(projectionState('constructor'), 'constructor');
  assert.equal(projectionLabel({ tool: 'toString' }), '回执');

  const dl = renderToolValue(doc, { toString: 'ok', constructor: 'safe' });
  const dts = dl.querySelectorAll('*').filter(n => n.tagName === 'DT').map(n => n.textContent);
  assert.deepEqual(dts, ['toString', 'constructor']);

  const target = doc.createElement('div');
  target.setAttribute('data-theme-node', 't42');
  target.setAttribute('data-old', '1');
  const source = doc.createElement('div');
  source.setAttribute('data-new', '2');
  reconcilePresentation(target, source, { doc });
  assert.equal(target.getAttribute('data-theme-node'), 't42', 'data-theme-node must survive reconciliation');
  assert.equal(target.hasAttribute('data-old'), false);
  assert.equal(target.getAttribute('data-new'), '2');
});

test('Stage 133 Workspace clipboard caps paste count/dimensions and character-store rejects non-integer bytes', async () => {
  const { createClipboardBridge } = require(path.join(osRoot, 'Program/workspace/clipboard.cjs'));
  const { createCharacterStore } = require(path.join(osRoot, 'Program/workspace/character-store.cjs'));

  const fakeWin = { getNativeWindowHandle: () => Buffer.alloc(8) };
  const tooManyPaths = Array.from({ length: 65 }, (_, i) => `C:\\tmp\\img_${i}.png`);
  const bridge = createClipboardBridge({
    owner: () => fakeWin,
    clipboard: {
      readImage: () => ({ isEmpty: () => false, getSize: () => ({ width: 20000, height: 20000 }), toPNG: () => { throw Error('must not encode oversized bitmap'); } }),
    },
    rpc: async ({ action }) => {
      if (action === 'paste') return { sequence: 1, paths: tooManyPaths };
      return { sequence: 1 };
    },
  });
  await assert.rejects(() => bridge.readClipboard('p1', false, async () => ({})), /最多粘贴 64/);

  const bridgeHuge = createClipboardBridge({
    owner: () => fakeWin,
    clipboard: {
      readImage: () => ({ isEmpty: () => false, getSize: () => ({ width: 20000, height: 20000 }), toPNG: () => { throw Error('must not encode oversized bitmap'); } }),
    },
    rpc: async () => ({ sequence: 2, paths: [] }),
  });
  await assert.rejects(() => bridgeHuge.readClipboard('p1', false, async () => ({})), /尺寸过大/);

  // character-store rejects corrupted non-integer sample.bytes without throwing BigInt TypeError/RangeError.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stage133-char-'));
  try {
    const charDir = path.join(tmpRoot, 'characters');
    fs.mkdirSync(charDir, { recursive: true });
    const sampleId = '00000000-0000-4000-8000-000000000001';
    fs.writeFileSync(path.join(charDir, sampleId + '.sample'), Buffer.from('abc'));
    fs.writeFileSync(path.join(charDir, 'index.json'), JSON.stringify({
      version: 1,
      revision: 1,
      folders: [],
      items: [{ id: 'c1', name: 'Hero', prompt: 'p', samples: [{ id: sampleId, file: 'bad.png', bytes: 'not-a-number' }] }],
    }));
    const charStore = createCharacterStore({
      dataRoot: tmpRoot,
      store: { serial: fn => fn(), catalog: async () => ({ current: 'proj-1' }) },
      decodeImage: () => ({ data: Buffer.from('x') }),
    });
    await assert.rejects(
      () => charStore({ projectId: 'proj-1', op: 'preview', id: 'c1', sampleId }),
      /样图不可用/,
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
