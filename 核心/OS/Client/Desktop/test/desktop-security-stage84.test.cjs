'use strict';
// Stage 84 regression tests: Theme CSS form-feed bypass P0, html-document mXSS/template/srcset/style P1,
// eyra-presence destroyed window Map leak, and matrix-window loadOlder/race/polling lifecycle.
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const themeSettings = require('../../../Theme/runtime/settings.cjs');
const { createEyraPresence } = require('../host/eyra-presence.cjs');

test('themeCssSafe rejects CSS Syntax Level 3 form-feed (\\f / \\x0c) and control character string breakouts', () => {
 const base = themeSettings.defaults();

 // P0 exploit: U+000C terminates a CSS string in browsers, bypassing plainCss() string collapse.
 const formFeedExploit = 'body { --x: "a\x0c; display: none !important; position: fixed; --ui-scale: 99; } .y { --z: " }';
 assert.throws(
  () => themeSettings.merge(base, { theme_css: formFeedExploit }),
  /主题 CSS/,
  'form-feed breakout inside quoted CSS string must be rejected'
 );

 // Control characters inside and outside strings must also be rejected.
 for (const payload of [
  'body { --x: "a\x00b"; }',
  'body { --x: "a\x0bb"; }',
  'body { color: red;\x0c }',
  'body { color: red;\x00 }',
  'body { color: red;\x1f }',
 ]) {
  assert.throws(() => themeSettings.merge(base, { theme_css: payload }), /主题 CSS/);
 }

 // Positive counterexample: valid appearance CSS with newlines and tabs continues to pass.
 const valid = themeSettings.merge(base, { theme_css: 'body {\n\tcolor: #112233;\n\tborder-color: rgba(0, 0, 0, 0.2);\n}' });
 assert.ok(valid.theme_css.includes('#112233'));
});

test('isolatedHTML strips MathML/SVG/template/style/noscript tags, head injection, and srcset/style attributes', async () => {
 const modUrl = pathToFileURL(path.resolve(__dirname, '../ui/html-document.mjs')).href;
 const { isolatedHTML } = await import(modUrl);

 // Minimal deterministic DOMParser mock simulating parsed document tree and querySelectorAll
 class MockEl {
  constructor(tag, attrs = {}, children = [], text = '') {
   this.tagName = tag.toLowerCase();
   this.attrs = new Map(Object.entries(attrs));
   this.children = children;
   this.text = text;
   this.parent = null;
   for (const c of children) c.parent = this;
  }
  get attributes() {
   return [...this.attrs.entries()].map(([name, value]) => ({ name, value }));
  }
  removeAttribute(name) { this.attrs.delete(name); }
  set className(v) { this.attrs.set('class', v); }
  remove() {
   if (!this.parent) return;
   const idx = this.parent.children.indexOf(this);
   if (idx >= 0) this.parent.children.splice(idx, 1);
   this.parent = null;
  }
  replaceWith(other) {
   if (!this.parent) return;
   const idx = this.parent.children.indexOf(this);
   if (idx >= 0) {
    this.parent.children[idx] = other;
    other.parent = this.parent;
    this.parent = null;
   }
  }
  append(child) { child.parent = this; this.children.push(child); }
  toHTML() {
   const attrStr = [...this.attrs.entries()].map(([k, v]) => ` ${k}="${v}"`).join('');
   const inner = this.text + this.children.map(c => c.toHTML()).join('');
   return `<${this.tagName}${attrStr}>${inner}</${this.tagName}>`;
  }
 }
 function collect(root, matchFn, out = []) {
  for (const child of root.children) {
   if (matchFn(child)) out.push(child);
   collect(child, matchFn, out);
  }
  return out;
 }

 const prevDOMParser = globalThis.DOMParser;
 globalThis.DOMParser = class {
  parseFromString() {
   const head = new MockEl('head', {}, [
    new MockEl('style', {}, [], 'body{display:none!important}'),
   ]);
   const body = new MockEl('body', {}, [
    new MockEl('h1', {}, [], 'Safe Report'),
    new MockEl('math', {}, [new MockEl('mtext', {}, [new MockEl('style', {}, [], '<!--')])]),
    new MockEl('svg', {}, [new MockEl('image', { href: 'x' })]),
    new MockEl('template', {}, [new MockEl('script', {}, [], 'alert(1)')]),
    new MockEl('noscript', {}, [new MockEl('img', { src: 'x', onerror: 'alert(1)' })]),
    new MockEl('style', {}, [], ':root{--report-text:transparent}'),
    new MockEl('img', {
     src: 'data:image/png;base64,iVBORw0KGgo=',
     srcset: 'data:image/svg+xml;base64,PHN2Zy8+ 1x',
     style: 'background:url(data:image/svg+xml;base64,PHN2Zy8+)',
     onerror: 'alert(1)',
    }),
    new MockEl('img', { src: 'https://evil.invalid/track.png' }),
    new MockEl('p', { style: 'position:fixed;inset:0' }, [], 'Visible text'),
   ]);
   const root = new MockEl('html', {}, [head, body]);
   return {
    head: { get innerHTML() { return head.children.map(c => c.toHTML()).join(''); } },
    body: { get innerHTML() { return body.children.map(c => c.toHTML()).join(''); } },
    createElement: tag => new MockEl(tag),
    querySelectorAll: selector => {
     if (selector === '*') return collect(root, () => true);
     const tags = new Set(selector.split(',').map(s => s.trim().toLowerCase()));
     return collect(root, el => tags.has(el.tagName));
    }
   };
  }
 };
 try {
  const html = isolatedHTML('ignored-by-mock');
  assert.ok(html.includes('<h1>Safe Report</h1>'));
  assert.ok(html.includes('Visible text'));
  assert.ok(html.includes('data:image/png;base64,iVBORw0KGgo='));
  for (const forbidden of ['<math', '<svg', '<template', '<noscript', 'display:none', 'srcset=', 'onerror=', 'evil.invalid', 'position:fixed', '--report-text:transparent']) {
   assert.ok(!html.includes(forbidden), `forbidden content survived isolatedHTML: ${forbidden}\n${html}`);
  }
 } finally {
  if (prevDOMParser === undefined) delete globalThis.DOMParser; else globalThis.DOMParser = prevDOMParser;
 }
});

test('eyra-presence releases window listeners and strong Map entry when BrowserWindow closes or is destroyed', () => {
 class FakeWin extends EventEmitter {
  constructor() {
   super();
   this.destroyed = false;
   this.visible = true;
   this.minimized = false;
   this.contentView = { addChildView() {}, removeChildView() {} };
   this.webContents = { getZoomFactor: () => 1 };
  }
  isDestroyed() { return this.destroyed; }
  isVisible() { return this.visible; }
  isMinimized() { return this.minimized; }
  getContentSize() { return [1280, 800]; }
 }
 class FakeWebContentsView {
  constructor() {
   this.webContents = Object.assign(new EventEmitter(), {
    id: 1,
    isDestroyed: () => false,
    setWindowOpenHandler() {},
    loadURL: async () => {},
    setZoomFactor() {},
    send() {},
    close() {},
   });
  }
  setBackgroundColor() {}
  setVisible() {}
  setBounds() {}
 }
 const handlers = new Map();
 const electron = {
  ipcMain: {
   handle: (ch, fn) => handlers.set(ch, fn),
   removeHandler: ch => handlers.delete(ch),
  },
  WebContentsView: FakeWebContentsView,
 };

 const presence = createEyraPresence({ electron });
 const win = new FakeWin();
 const surface = presence.mount({ window: () => win });
 surface.refresh();
 assert.equal(win.listenerCount('resize'), 1);
 assert.equal(win.listenerCount('closed'), 1);

 // Emitting 'closed' must immediately detach listeners and unbind the window.
 presence.suppress(win);
 win.destroyed = true;
 win.emit('closed');
 for (const ev of ['show', 'hide', 'minimize', 'restore', 'resize', 'closed']) {
  assert.equal(win.listenerCount(ev), 0, `listener leaked on BrowserWindow event ${ev}`);
 }

 // Re-mounting a fresh window and returning null from windowOf() must also unbind.
 const win2 = new FakeWin();
 let currentWin = win2;
 const surface2 = presence.mount({ window: () => currentWin });
 surface2.refresh();
 assert.equal(win2.listenerCount('resize'), 1);
 currentWin = null;
 surface2.refresh();
 assert.equal(win2.listenerCount('resize'), 0);
 assert.equal(win2.listenerCount('closed'), 0);

 presence.close();
});

test('matrix-window.js guards loadOlder stale view/null detailRecord, gates hidden polling, and cleans up on pagehide', async () => {
 const src = fs.readFileSync(path.resolve(__dirname, '../renderer/matrix-window.js'), 'utf8');
 const elements = new Map();
 const makeEl = (id = '') => ({
  id,
  hidden: false,
  disabled: false,
  textContent: '',
  className: '',
  scrollTop: 0,
  dataset: {},
  children: [],
  isConnected: true,
  attributes: {},
  get firstChild() { return this.children[0] || { textContent: '' }; },
  get lastChild() { return this.children[this.children.length - 1]; },
  setAttribute(k, v) { this.attributes[k] = v; },
  replaceChildren(...nodes) { this.children = nodes; },
  append(...nodes) { this.children.push(...nodes); },
  querySelectorAll() { return []; },
  focus() {},
 });
 for (const id of ['notice', 'caption', 'title', 'foot', 'task-count', 'tasks', 'detail', 'connection', 'detail-title', 'task-goal', 'stop-task', 'delivery', 'runtime-information', 'task-information']) {
  elements.set(id, makeEl(id));
 }
 const listeners = new Map();
 const intervals = new Map();
 let nextInterval = 1;
 const clearedIntervals = [];
 const destroyedViews = [];
 let resolveOlder;
 let callLog = [];
 let visibilityCb = null;
 const createdViews = [];

 class FakeActivityView {
  constructor() {
   this.windowVisible = true;
   this.expanded = false;
   this.more = { disabled: false };
   this.timeline = { cursor: 0, items: new Map([[1, { sequence: 10 }]]) };
   this.updates = [];
   this.destroyed = false;
   createdViews.push(this);
  }
  update(data, english, state) { this.updates.push({ data, english, state }); }
  destroy() { this.destroyed = true; destroyedViews.push(this); }
 }

 const doc = {
  hidden: false,
  documentElement: { lang: '' },
  activeElement: null,
  getElementById(id) {
   if (!elements.has(id)) elements.set(id, makeEl(id));
   return elements.get(id);
  },
  createElement(tag) {
   const el = makeEl();
   el.tag = tag;
   return el;
  },
  querySelector() { return makeEl(); },
  addEventListener() {},
 };

 const win = {
  matrix: {
   locale: async () => 'zh-CN',
   onVisibility: cb => { visibilityCb = cb; },
   onPresentation: () => {},
   close: () => {},
   call: async req => {
    callLog.push(req);
    if (req.action === 'agents.list') return { ok: true, data: [{ id: 't1', title: 'Task 1', model_id: 'm1', state: 'running' }, { id: 't2', title: 'Task 2', model_id: 'm1', state: 'running' }] };
    if (req.action === 'agents.status') return { ok: true, data: { id: req.arguments.id, state: 'running', spec: { title: req.arguments.id, task: 'work', model_id: 'm1' }, requests: 1 } };
    if (req.action === 'agents.activity' && req.arguments.before !== undefined) {
     return new Promise(r => { resolveOlder = () => r({ ok: true, data: { items: [{ sequence: 5 }] } }); });
    }
    return { ok: true, data: { items: [], cursor: 10 } };
   },
  },
  addEventListener(type, fn) {
   if (!listeners.has(type)) listeners.set(type, []);
   listeners.get(type).push(fn);
  },
 };

 const ctx = vm.createContext({
  document: doc,
  window: win,
  AieyraActivity: { ActivityView: FakeActivityView },
  setInterval(fn, ms) {
   const id = nextInterval++;
   intervals.set(id, { fn, ms });
   return id;
  },
  clearInterval(id) {
   clearedIntervals.push(id);
   intervals.delete(id);
  },
 });
 vm.runInContext(src, ctx);
 await new Promise(r => setImmediate(r));
 await new Promise(r => setImmediate(r));

 // 1. Start loadOlder(), then switch to task 2 (destroying old view and setting detailRecord=null before resolve)
 const firstView = createdViews[createdViews.length - 1];
 const olderPromise = firstView.onOlder();
 await new Promise(r => setImmediate(r));
 // Click task 2
 const taskButtons = elements.get('tasks').children;
 const btn2 = taskButtons.find(b => b.dataset.id === 't2');
 assert.ok(btn2);
 const switchPromise = btn2.onclick();
 // Resolve stale loadOlder BEFORE switch finishes (detailRecord is null and view !== activity)
 resolveOlder();
 await olderPromise;
 await switchPromise;
 assert.equal(firstView.updates.length, 1, 'stale loadOlder must not mutate destroyed ActivityView or crash on null detailRecord');
 assert.equal(elements.get('notice').hidden, true, 'stale loadOlder must not surface false error banner');

 // 2. Hidden window must skip 700ms polling IPC calls
 assert.equal(intervals.size, 1);
 const [pollId, pollEntry] = [...intervals.entries()][0];
 visibilityCb(false);
 const beforeHiddenCalls = callLog.length;
 pollEntry.fn();
 await new Promise(r => setImmediate(r));
 assert.equal(callLog.length, beforeHiddenCalls, 'hidden window must not poll agents.list');

 // 3. pagehide must clear the 700ms polling interval and destroy active ActivityView
 const activeView = createdViews[createdViews.length - 1];
 for (const fn of listeners.get('pagehide') || []) fn();
 assert.ok(clearedIntervals.includes(pollId), 'pagehide must clear pollTimer');
 assert.equal(activeView.destroyed, true, 'pagehide must destroy active ActivityView');
});
