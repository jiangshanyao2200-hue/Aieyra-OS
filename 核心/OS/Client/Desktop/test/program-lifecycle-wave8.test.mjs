import {test} from 'node:test';
import assert from 'node:assert/strict';

const deferred = () => {
 let resolve, reject;
 const promise = new Promise((r, j) => { resolve = r; reject = j; });
 return {promise, resolve, reject};
};
const settle = () => new Promise(r => setImmediate(r));

// Minimal DOM harness supporting querySelector/matches/dataset/classList/events
// sufficient to mount real system-tasks.mjs and app-servers.mjs in Node.
function installDom(t) {
 const ids = new Map();
 const docListeners = new Map();
 const winListeners = new Map();
 let activeElement = null;
 let docHidden = false;

 function makeClassList(el) {
  const set = new Set();
  const sync = () => { el._className = [...set].join(' '); };
  return {
   _set: set,
   add(...xs) { for (const x of xs) if (x) set.add(x); sync(); },
   remove(...xs) { for (const x of xs) set.delete(x); sync(); },
   contains: x => set.has(x),
   toggle(x, force) {
    const on = force === undefined ? !set.has(x) : !!force;
    if (on) set.add(x); else set.delete(x);
    sync(); return on;
   }
  };
 }

 function createEl(tag, ns = '') {
  const listeners = new Map();
  const attrs = new Map();
  const styles = new Map();
  const el = {
   [Symbol.for('nodejs.util.inspect.custom')]() { return '<'+this.tagName+'>'; },
   tagName: String(tag).toUpperCase(),
   namespaceURI: ns,
   get ownerDocument() { return doc; },
   get firstElementChild() { return this.children[0] ?? null; },
   parentElement: null,
   parentNode: null,
   children: [],
   hidden: false,
   disabled: false,
   get inert() { return this.hasAttribute('inert'); },
   set inert(value) { this.toggleAttribute('inert',Boolean(value)); },
   open: false,
   checked: false,
   required: false,
   value: '',
   type: '',
   title: '',
   name: '',
   tabIndex: 0,
   clientWidth: 1280,
   clientHeight: 800,
   offsetWidth: 480,
   offsetHeight: 340,
   scrollTop: 0,
   _textContent: '',
   _className: '',
   _innerHTML: '',
   _id: '',
   dataset: new Proxy({}, {
    get(target, prop) { return target[prop]; },
    set(target, prop, val) { target[prop] = String(val); return true; },
    deleteProperty(target, prop) { delete target[prop]; return true; }
   }),
   style: new Proxy({}, {
    get(_, prop) {
     if (prop === 'setProperty') return (k, v) => styles.set(k, String(v));
     if (prop === 'getPropertyValue') return k => styles.get(k) || '';
     if (prop === 'removeProperty') return k => styles.delete(k);
     return styles.get(prop) || '';
    },
    set(_, prop, val) { styles.set(prop, String(val)); return true; }
   }),
   get id() { return this._id; },
   set id(v) {
    if (this._id && ids.get(this._id) === this) ids.delete(this._id);
    this._id = String(v);
    if (this._id) ids.set(this._id, this);
   },
   get className() { return this._className; },
   set className(v) {
    this._className = String(v || '');
    this.classList._set.clear();
    for (const part of this._className.split(/\s+/).filter(Boolean)) this.classList._set.add(part);
   },
   get textContent() { return this._textContent; },
   set textContent(v) { this._textContent = String(v ?? ''); },
   get innerHTML() { return this._innerHTML; },
   set innerHTML(v) {
    this._innerHTML = String(v ?? '');
    this.children = [];
    // Parse simple static elements with id="..." / class="..." so app-servers.mjs template works.
    if (this._innerHTML.includes('<')) parseSimpleMarkup(this, this._innerHTML);
   },
   get isConnected() {
    let cur = this;
    while (cur) {
     if (cur === doc.body || cur === doc.documentElement) return true;
     cur = cur.parentElement;
    }
    return false;
   },
   addEventListener(type, fn, opts) {
    if (!listeners.has(type)) listeners.set(type, []);
    const wrap = opts?.once ? (...args) => { this.removeEventListener(type, wrap); return fn(...args); } : fn;
    wrap._orig = fn;
    listeners.get(type).push(wrap);
    if (opts?.signal) opts.signal.addEventListener('abort', () => this.removeEventListener(type, wrap), {once: true});
   },
   removeEventListener(type, fn) {
    const arr = listeners.get(type);
    if (arr) listeners.set(type, arr.filter(x => x !== fn && x._orig !== fn));
   },
   dispatchEvent(ev) {
    if (!ev.target) Object.defineProperty(ev, 'target', {value:this,configurable:true});
    ev.preventDefault = ev.preventDefault || (() => { ev.defaultPrevented = true; });
    ev.stopPropagation = ev.stopPropagation || (() => {});
    for (const fn of [...(listeners.get(ev.type) || [])]) fn.call(this, ev);
    if (ev.type === 'change' && typeof this.onchange === 'function') this.onchange(ev);
    if (ev.type === 'click' && typeof this.onclick === 'function') this.onclick(ev);
    if (ev.type === 'submit' && typeof this.onsubmit === 'function') this.onsubmit(ev);
    return !ev.defaultPrevented;
   },
   append(...xs) {
    for (const x of xs) {
     if (typeof x === 'string') { this._textContent += x; continue; }
     if (!x) continue;
     if (x.parentElement) x.remove();
     x.parentElement = this; x.parentNode = this;
     this.children.push(x);
    }
   },
   prepend(x) {
    if (!x) return;
    if (x.parentElement) x.remove();
    x.parentElement = this; x.parentNode = this;
    this.children.unshift(x);
   },
   replaceChildren(...xs) {
    for (const c of this.children) { c.parentElement = null; c.parentNode = null; }
    this.children = [];
    this.append(...xs);
   },
   remove() {
    if (this.parentElement) {
     this.parentElement.children = this.parentElement.children.filter(c => c !== this);
     this.parentElement = null; this.parentNode = null;
    }
   },
   setAttribute(k, v) {
    attrs.set(k, String(v));
    if (k === 'id') this.id = v;
    if (k === 'class') this.className = v;
    if (k === 'hidden') this.hidden = true;
    if (k.startsWith('data-')) {
     const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
     this.dataset[camel] = String(v);
    }
   },
   getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
   removeAttribute(k) {
    attrs.delete(k);
    if (k === 'hidden') this.hidden = false;
    if (k.startsWith('data-')) {
     const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
     delete this.dataset[camel];
    }
   },
   hasAttribute(k) { return attrs.has(k); },
   toggleAttribute(k, force) {
    const on = force === undefined ? !attrs.has(k) : !!force;
    if (on) this.setAttribute(k, ''); else this.removeAttribute(k);
    return on;
   },
   contains(target) { return target === this || this.children.some(c => c.contains?.(target)); },
   matches(sel) { return matchesSelector(this, sel); },
   closest(sel) {
    let cur = this;
    while (cur) {
     if (matchesSelector(cur, sel)) return cur;
     cur = cur.parentElement;
    }
    return null;
   },
   querySelector(sel) { return queryAll(this, sel)[0] || null; },
   querySelectorAll(sel) { return queryAll(this, sel); },
   cloneNode() { const c = createEl(this.tagName.toLowerCase(), this.namespaceURI); c.className = this.className; return c; },
   focus() { if(!this.isConnected || this.disabled || this.closest('[inert]'))return; activeElement = this; this.focused = true; },
   blur() { if (activeElement === this) activeElement = null; },
   reset() {},
   scrollIntoView() {},
   showModal() { this.open = true; },
   hidePopover() { this._popoverOpen = false; },
   showPopover() { this._popoverOpen = true; },
   getBoundingClientRect() { return {left: 0, top: 0, right: this.offsetWidth, bottom: this.offsetHeight, width: this.offsetWidth, height: this.offsetHeight}; },
   getClientRects() { return [{width: 100, height: 24}]; },
   getAnimations() { return []; },
   animate() { return {finished: Promise.resolve(), cancel() {}}; }
  };
  el.classList = makeClassList(el);
  return el;
 }

 function matchesSelector(el, sel) {
  for (const part of sel.split(',').map(s => s.trim()).filter(Boolean)) {
   if (part === '[inert]') { if (el.inert || el.hasAttribute('inert')) return true; continue; }
   if (part === ':popover-open') { if (el._popoverOpen) return true; continue; }
   if (part === 'dialog:modal' || part === 'dialog[open]') { if (el.tagName === 'DIALOG' && el.open) return true; continue; }
   if (part.startsWith('#')) { if (el.id === part.slice(1)) return true; continue; }
   if (part.startsWith('.')) { if (el.classList.contains(part.slice(1))) return true; continue; }
   const attrMatch = /^\[([a-z0-9_-]+)(?:=["']?([^"'\]]+)["']?)?\]$/i.exec(part);
   if (attrMatch) {
    const [, k, val] = attrMatch;
    if (val !== undefined) {
     if (el.getAttribute(k) === val) return true;
     if (k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      if (el.dataset[camel] === val) return true;
     }
    } else if (el.hasAttribute(k)) return true;
    continue;
   }
   if (/^[a-z0-9-]+$/i.test(part) && el.tagName === part.toUpperCase()) return true;
  }
  return false;
 }

 function queryAll(root, sel, out = []) {
  for (const c of root.children || []) {
   if (matchesSelector(c, sel)) out.push(c);
   queryAll(c, sel, out);
  }
  return out;
 }

 function parseSimpleMarkup(parent, html) {
  const stack = [parent];
  const voidTags = new Set(['input', 'img', 'br', 'hr', 'rect', 'circle', 'path', 'line']);
  const tokenRe = /<\/([a-zA-Z0-9-]+)>|<([a-zA-Z0-9-]+)([^>]*?)(\/?)>/g;
  let m;
  while ((m = tokenRe.exec(html))) {
   if (m[1]) {
    if (stack.length > 1) stack.pop();
    continue;
   }
   const tag = m[2].toLowerCase(), rawAttrs = m[3] || '', selfClose = !!m[4] || voidTags.has(tag);
   const node = createEl(tag);
   for (const a of rawAttrs.matchAll(/([a-zA-Z0-9_:-]+)(?:="([^"]*)")?/g)) {
    const [, k, v] = a;
    if (k === 'hidden') node.hidden = true;
    else if (k === 'value') node.value = v ?? '';
    else if (k === 'type') node.type = v ?? '';
    else node.setAttribute(k, v ?? '');
   }
   stack[stack.length - 1].append(node);
   if (!selfClose) stack.push(node);
  }
 }

 const body = createEl('body');
 body.dataset.chatExpanded = 'false';
 body.dataset.visible = 'true';
 const docEl = createEl('html');
 docEl.append(body);

 const doc = {
  documentElement: docEl,
  body,
  get activeElement() { return activeElement; },
  get hidden() { return docHidden; },
  set hidden(v) { docHidden = !!v; },
  createElement: tag => createEl(tag),
  createElementNS: (ns, tag) => createEl(tag, ns),
  getElementById: id => ids.get(id) || null,
  querySelector: sel => queryAll(docEl, sel)[0] || null,
  querySelectorAll: sel => queryAll(docEl, sel),
  addEventListener(type, fn, opts) {
   if (!docListeners.has(type)) docListeners.set(type, []);
   docListeners.get(type).push(fn);
   if (opts?.signal) opts.signal.addEventListener('abort', () => doc.removeEventListener(type, fn), {once: true});
  },
  removeEventListener(type, fn) {
   const arr = docListeners.get(type);
   if (arr) docListeners.set(type, arr.filter(x => x !== fn));
  },
  dispatchEvent(ev) {
   for (const fn of [...(docListeners.get(ev.type) || [])]) fn(ev);
  }
 };

 const win = {
  document: doc,
  innerWidth: 1280,
  innerHeight: 800,
  addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); },
  removeEventListener(type, fn) { const a = winListeners.get(type); if (a) winListeners.set(type, a.filter(x => x !== fn)); },
  matchMedia: query => Object.assign(new EventTarget(), {matches: query.includes('prefers-reduced-motion'), media: query})
 };

 doc.defaultView = win;
 win.requestAnimationFrame = fn => { fn(); return 1; };
 win.cancelAnimationFrame = () => {};
 const mutObservers = [];
 class FakeMutationObserver {
  constructor(cb) { this.cb = cb; mutObservers.push(this); }
  observe() {}
  disconnect() {}
 }
 class FakeResizeObserver {
  constructor(cb) { this.cb = cb; }
  observe() {}
  disconnect() {}
 }

 const saved = new Map();
 const globals = {
  document: doc,
  window: win,
  localStorage: {getItem: () => null, setItem() {}},
  matchMedia: win.matchMedia,
  getComputedStyle: () => ({opacity: '1', translate: 'none', scale: 'none', transform: 'none'}),
  requestAnimationFrame: fn => { fn(); return 1; },
  cancelAnimationFrame: () => {},
  MutationObserver: FakeMutationObserver,
  ResizeObserver: FakeResizeObserver,
  Option: class { constructor(text, value) { this.text = text; this.value = value; } }
 };
 for (const [k, v] of Object.entries(globals)) {
  saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  Object.defineProperty(globalThis, k, {configurable: true, writable: true, value: v});
 }
 const disposers = [];
 t.after(() => {
  try { for (const dispose of disposers) dispose(); }
  finally {
   for (const [k, desc] of saved) {
    if (desc) Object.defineProperty(globalThis, k, desc);
    else delete globalThis[k];
   }
  }
 });
 return {doc, win, body, createEl, ids, mutObservers, cleanup: fn => disposers.push(fn), getActive: () => activeElement};
}

test('system-tasks dismiss clears shell.layer.inert and restores focus when prepareClose is cancelled or rejects after layout()', async t => {
 const env = installDom(t);
 const bar = env.createEl('div'); bar.id = 'os-tasks';
 const launchTerm = env.createEl('button'); launchTerm.id = 'launch-terminal'; launchTerm.dataset.app = 'terminal';
 const launchServers = env.createEl('button'); launchServers.id = 'launch-servers'; launchServers.dataset.app = 'servers';
 bar.append(launchTerm, launchServers);
 env.body.append(bar);

 const termRoot = env.createEl('section'); termRoot.id = 'term-app';
 const termInput = env.createEl('input'); termRoot.append(termInput);
 const srvRoot = env.createEl('section'); srvRoot.id = 'srv-app';

 let prepareTermGate = null;
 let prepareSrvGate = null;
 let closedTerm = 0;
 const reports = [];

 const apps = {
  terminal: {
   root: termRoot,
   open() {},
   prepareClose() { return prepareTermGate.promise; },
   close() { closedTerm++; }
  },
  servers: {
   root: srvRoot,
   open() {},
   prepareClose() { return prepareSrvGate.promise; },
   close() {}
  }
 };

 const modUrl = new URL('../../../Program/os/system-tasks.mjs',import.meta.url).href;
 const {setupSystemTasks} = await import(modUrl);
 const tasks = setupSystemTasks({current: '', sessionActive: false}, apps, msg => reports.push(msg));
 env.cleanup(() => tasks.dispose());

 // 1. Open terminal and record focused input field.
 tasks.open('terminal');
 const termLayer = env.doc.getElementById('system-windows').children[0];
 termLayer.querySelector('.os-window-frame').dispatchEvent({type: 'focusin', target: termInput});
 assert.equal(termLayer.inert, false);

 // 2. Click close button -> dismiss() sets t.closing = true and awaits prepareClose.
 prepareTermGate = deferred();
 const closeBtn = env.doc.getElementById('close-terminal');
 closeBtn.onclick();
 // Any layout() while confirmation dialog is open marks shell.layer.inert = true.
 env.doc.dispatchEvent(new Event('workspace-view-change'));
 assert.equal(termLayer.inert, true, 'during close confirmation, layout marks layer inert');

 // 3. User cancels confirmation dialog (prepareClose resolves false).
 termInput.focused = false;
 prepareTermGate.resolve(false);
 await settle();
 await settle();
 assert.equal(termLayer.inert, false, 'cancelling close must clear shell.layer.inert instead of freezing window permanently');
 assert.equal(termInput.focused, true, 'focus must be restored to input after inert is cleared');

 // 4. Same check when prepareClose rejects (e.g. app-servers throws "正在保存或连接，请稍后关闭").
 tasks.open('servers');
 const srvLayer = env.doc.getElementById('system-windows').children[1];
 prepareSrvGate = deferred();
 env.doc.getElementById('close-servers').onclick();
 env.doc.dispatchEvent(new Event('workspace-view-change'));
 assert.equal(srvLayer.inert, true);
 prepareSrvGate.reject(Error('正在保存或连接，请稍后关闭'));
 await settle();
 await settle();
 assert.equal(srvLayer.inert, false, 'rejected prepareClose must clear shell.layer.inert instead of freezing window');
 assert.ok(reports.some(m => m.includes('正在保存或连接')));

 // 5. Counterexample: confirming close (resolves true) still closes and destroys the window cleanly.
 prepareTermGate = deferred();
 env.doc.getElementById('close-terminal').onclick();
 prepareTermGate.resolve(true);
 await settle();
 await settle();
 assert.equal(closedTerm, 1, 'confirmed close must call app.close()');
 assert.equal(launchTerm.hasAttribute('data-running'), false);
});

test('app-servers avoids stranding blank detail page on save-refresh race and updates live server on image change after refresh', async t => {
 const env = installDom(t);
 let serverList = [{id: 's1', name: 'Prod', group: 'core', host: '10.0.0.1', port: 22, user: 'root', auth: 'key', image: 'data:image/png;base64,OLD', connected: false, revision: 1}];
 let listGate = null;
 let randomGate = null;
 const clearBarrier = deferred();

 const api = {
  onServerDesk: () => () => {},
  async serverDesk(req) {
   if (req.action === 'list') {
    const rows = structuredClone(serverList);
    if (listGate) { const g = listGate; listGate = null; await g.promise; }
    return {ok: true, servers: rows};
   }
   if (req.action === 'save') {
    const created = {id: 's2', name: req.name || 'NewSrv', group: '', host: req.host, port: 22, user: req.user, auth: 'password', image: '', connected: false, revision: 1};
    serverList = [...serverList, created];
    return {ok: true, server: structuredClone(created)};
   }
   if (req.action === 'image_random') {
    if (randomGate) { const g = randomGate; randomGate = null; await g.promise; }
    serverList = serverList.map(s => s.id === req.id ? {...s, image: 'data:image/png;base64,NEW_RANDOM'} : s);
    return {ok: true, image: 'data:image/png;base64,NEW_RANDOM'};
   }
   if (req.action === 'image_clear') {
    await clearBarrier.promise;
    serverList = serverList.map(s => s.id === req.id ? {...s, image: ''} : s);
    return {ok: true};
   }
   return {ok: true};
  }
 };

 const modUrl = new URL('../../../Program/os/servers/app-servers.mjs',import.meta.url).href;
 const {setupServerDesk} = await import(modUrl);
 const desk = setupServerDesk(api, {});
 env.cleanup(() => desk.close());
 env.body.append(desk.root);
 desk.root.hidden = false;
 desk.open();
 await settle();
 await settle();

 // === Bug A: image change while a concurrent refresh replaces the servers[] array ===
 // Open detail for s1 and expand management controls.
 const firstRow = env.doc.getElementById('sv-rows').children[0];
 firstRow.onclick();
 const manage = env.doc.getElementById('sv-server-manage');
 manage.open = true;
 manage.ontoggle();

 const manageActions = () => env.doc.getElementById('sv-m-rows').children[0].children[2].children;
 const refresh = async () => {
  desk.root.hidden = true; desk.open();
  desk.root.hidden = false; desk.open();
  await settle();
 };

 // Start randomImage() which captures initial s1 object, then trigger a refresh while it is in flight.
 const randomBarrier = randomGate = deferred();
 manageActions()[1].onclick();
 await refresh();
 randomBarrier.resolve();
 await settle();
 const coverImg = env.doc.getElementById('sv-d-cover').querySelector('img');
 assert.equal(coverImg?.getAttribute('src') || coverImg?.src, 'data:image/png;base64,NEW_RANDOM', 'randomImage must update the live post-refresh server object, not a detached reference');

 // Start with a live button and let the acknowledgement arrive after the list.
 const clearBtn = manageActions()[2];
 assert.equal(clearBtn.isConnected, true);
 assert.equal(clearBtn.disabled, false);
 clearBtn.onclick();
 await refresh();
 assert.equal(clearBtn.isConnected, false);
 clearBarrier.resolve();
 await settle();
 assert.equal(env.doc.getElementById('sv-d-cover').querySelector('img'), null, 'resetImage must clear image on live server and render SVG art');

 // Reverse the order. The old list snapshot cannot undo a completed image change.
 const staleList = listGate = deferred();
 await refresh();
 manageActions()[1].onclick();
 await settle();
 staleList.resolve();
 await settle();
 assert.equal(env.doc.getElementById('sv-d-cover').querySelector('img')?.src, serverList[0].image);

 // === Bug B: save-then-refresh race when view/visibility changes while refresh() is in flight ===
 env.doc.getElementById('sv-server-back').onclick();
 env.doc.getElementById('sv-ask-add').onclick();
 env.doc.getElementById('sv-name').value = 'Staging';
 env.doc.getElementById('sv-host').value = '10.0.0.2';
 env.doc.getElementById('sv-user').value = 'ops';
 env.doc.getElementById('sv-secret').value = 'pw';

 const listBarrier = listGate = deferred();
 const form = env.doc.getElementById('sv-form');
 const submitPromise = form.onsubmit({preventDefault() {}});
 await settle();
 // Now save succeeded, show('list') ran, and refresh() is awaiting listGate.
 // User hides the server desk window before list returns (so refresh() aborts due to ticket!==version).
 desk.root.hidden = true;
 desk.open();
 listBarrier.resolve();
 await submitPromise;
 await settle();
 // Must NOT have forced view into blank detail page for un-refreshed s2!
 assert.equal(env.doc.getElementById('sv-v-detail').hidden, true, 'interrupted post-save refresh must not strand user on a blank detail page');
 assert.equal(env.doc.getElementById('sv-v-list').hidden, false);
 desk.root.hidden = false; desk.open();
 await settle();
 assert.equal(env.doc.getElementById('sv-rows').children.length, 2);
});
