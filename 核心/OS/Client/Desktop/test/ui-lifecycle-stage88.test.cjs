'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const OS_ROOT = path.resolve(__dirname, '../../../../..');
const importEsm = (relPath) => import(pathToFileURL(path.join(OS_ROOT, relPath)).href);

function createStyle() {
  const map = new Map();
  return {
    setProperty(k, v) { map.set(k, String(v)); },
    getPropertyValue(k) { return map.get(k) || ''; },
    removeProperty(k) { map.delete(k); },
    _map: map,
  };
}

function createEventTarget() {
  const listeners = new Map();
  const keyOf = (type, opts) => `${type}:${Boolean(typeof opts === 'boolean' ? opts : opts?.capture)}`;
  return {
    _listeners: listeners,
    listenerCount() {
      let n = 0;
      for (const set of listeners.values()) n += set.size;
      return n;
    },
    addEventListener(type, fn, opts) {
      const k = keyOf(type, opts);
      let set = listeners.get(k);
      if (!set) { set = new Set(); listeners.set(k, set); }
      const entry = { fn, once: Boolean(typeof opts === 'object' && opts?.once) };
      set.add(entry);
      const signal = typeof opts === 'object' ? opts?.signal : null;
      if (signal) {
        const off = () => set.delete(entry);
        if (signal.aborted) off();
        else signal.addEventListener('abort', off, { once: true });
      }
    },
    removeEventListener(type, fn, opts) {
      const set = listeners.get(keyOf(type, opts));
      if (!set) return;
      for (const entry of [...set]) if (entry.fn === fn) set.delete(entry);
    },
    dispatchEvent(event) {
      for (const cap of [true, false]) {
        const set = listeners.get(`${event.type}:${cap}`);
        if (!set) continue;
        for (const entry of [...set]) {
          if (entry.once) set.delete(entry);
          entry.fn(event);
        }
      }
      return true;
    },
  };
}

function createFakeDom() {
  const observers = [];
  const rafs = new Map();
  let nextRaf = 1;

  class FakeElement {
    constructor(tag, doc) {
      this.tagName = String(tag).toUpperCase();
      this.ownerDocument = doc;
      this.children = [];
      this.parentElement = null;
      this.parentNode = null;
      this.id = '';
      this.className = '';
      this.dataset = {};
      this.attributes = new Map();
      this.style = createStyle();
      this.hidden = false;
      this.disabled = false;
      this.inert = false;
      this.open = false;
      this.tabIndex = 0;
      this.value = '';
      this.min = '0';
      this.max = '100';
      this.step = '1';
      this.textContent = '';
      this._innerHTML = '';
      this.clientWidth = 800;
      this.clientHeight = 600;
      this.clientLeft = 0;
      this.offsetWidth = 100;
      this.offsetHeight = 40;
      this._popoverOpen = false;
      this._et = createEventTarget();
      this.classList = {
        _set: new Set(),
        add: (...cls) => { for (const c of cls) this.classList._set.add(c); },
        remove: (...cls) => { for (const c of cls) this.classList._set.delete(c); },
        contains: (c) => this.classList._set.has(c),
        toggle: (c, force) => {
          const on = force === undefined ? !this.classList._set.has(c) : Boolean(force);
          if (on) this.classList._set.add(c); else this.classList._set.delete(c);
          return on;
        },
      };
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(html) {
      this._innerHTML = String(html);
      if (this._innerHTML.includes('paper-keys')) {
        const keys = new FakeElement('div', this.ownerDocument);
        keys.className = 'paper-keys';
        for (const k of ['veil', 'blur']) {
          const btn = new FakeElement('button', this.ownerDocument);
          btn.dataset.wall = k;
          keys.append(btn);
        }
        const fly = new FakeElement('div', this.ownerDocument);
        fly.id = this._innerHTML.match(/id="(paper-range-\d+)"/)?.[1];
        assert.ok(fly.id && this._innerHTML.includes('aria-controls="' + fly.id + '"'));
        assert.ok(this._innerHTML.includes('class="paper-range"'));
        fly.className = 'paper-range';
        fly.hidden = true;
        fly.append(new FakeElement('output', this.ownerDocument), new FakeElement('input', this.ownerDocument));
        const notice = new FakeElement('span', this.ownerDocument);
        notice.className = 'paper-notice';
        this.replaceChildren(keys, fly, notice);
      }
    }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === this.ownerDocument.body || cur === this.ownerDocument.documentElement) return true;
        cur = cur.parentElement;
      }
      return false;
    }
    addEventListener(t, fn, o) { this._et.addEventListener(t, fn, o); }
    removeEventListener(t, fn, o) { this._et.removeEventListener(t, fn, o); }
    dispatchEvent(e) { return this._et.dispatchEvent(e); }
    setAttribute(k, v) { this.attributes.set(k, String(v)); if (k === 'id') this.id = String(v); }
    getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
    removeAttribute(k) { this.attributes.delete(k); }
    toggleAttribute(k, force) {
      const on = force === undefined ? !this.attributes.has(k) : Boolean(force);
      if (on) this.attributes.set(k, ''); else this.attributes.delete(k);
      return on;
    }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        if (n.parentElement) n.remove();
        n.parentElement = this;
        n.parentNode = this;
        this.children.push(n);
      }
    }
    prepend(...nodes) {
      for (const n of [...nodes].reverse()) {
        if (!n || typeof n === 'string') continue;
        if (n.parentElement) n.remove();
        n.parentElement = this;
        n.parentNode = this;
        this.children.unshift(n);
      }
    }
    replaceChildren(...nodes) {
      for (const c of this.children) { c.parentElement = null; c.parentNode = null; }
      this.children = [];
      this.append(...nodes);
    }
    replaceWith(node) {
      if (!this.parentElement) return;
      const idx = this.parentElement.children.indexOf(this);
      if (idx < 0) return;
      if (node.parentElement) node.remove();
      node.parentElement = this.parentElement;
      node.parentNode = this.parentElement;
      this.parentElement.children[idx] = node;
      this.parentElement = null;
      this.parentNode = null;
    }
    remove() {
      if (!this.parentElement) return;
      const idx = this.parentElement.children.indexOf(this);
      if (idx >= 0) this.parentElement.children.splice(idx, 1);
      this.parentElement = null;
      this.parentNode = null;
    }
    contains(other) {
      let cur = other;
      while (cur) { if (cur === this) return true; cur = cur.parentElement; }
      return false;
    }
    focus() { this.ownerDocument.activeElement = this; }
    blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body; }
    showPopover() { this._popoverOpen = true; }
    hidePopover() { this._popoverOpen = false; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    matches(sel) {
      if (sel === ':popover-open') return this._popoverOpen;
      if (sel === ':disabled') return this.disabled;
      if (sel === '[hidden]') return this.hidden;
      if (sel === '[inert]') return this.inert;
      if (sel === '[hidden],[inert]') return this.hidden || this.inert;
      if (sel.startsWith('#')) return this.id === sel.slice(1);
      if (sel.startsWith('.')) {
        const cls = sel.slice(1).replace(/:not\(\[hidden\]\)$/, '');
        if (sel.endsWith(':not([hidden])') && this.hidden) return false;
        return this.className.split(/\s+/).includes(cls) || this.classList.contains(cls);
      }
      return false;
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (sel.split(',').some((part) => cur.matches(part.trim()))) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node.children) {
          if (sel.split(',').some((part) => c.matches(part.trim()))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    getBoundingClientRect() { return { left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0 }; }
    getClientRects() { return this.hidden ? [] : [this.getBoundingClientRect()]; }
    checkVisibility() { return !this.hidden; }
    getAnimations() { return []; }
  }

  class FakeObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      this.targets = [];
      observers.push(this);
    }
    observe(t) { this.targets.push(t); }
    unobserve(t) { this.targets = this.targets.filter((x) => x !== t); }
    disconnect() { this.disconnected = true; this.targets = []; }
  }

  const winEt = createEventTarget();
  const docEt = createEventTarget();

  const win = {
    innerWidth: 1200,
    innerHeight: 800,
    AbortController,
    ResizeObserver: FakeObserver,
    MutationObserver: FakeObserver,
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    queueMicrotask,
    requestAnimationFrame(fn) {
      const id = nextRaf++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { rafs.delete(id); },
    getComputedStyle() {
      return { left: '0px', paddingTop: '0px', paddingBottom: '0px', paddingLeft: '0px', getPropertyValue: () => '' };
    },
    matchMedia: () => ({ matches: false }),
    addEventListener: winEt.addEventListener,
    removeEventListener: winEt.removeEventListener,
    dispatchEvent: winEt.dispatchEvent,
    listenerCount: winEt.listenerCount,
    _rafs: rafs,
    _observers: observers,
  };

  const doc = {
    defaultView: win,
    hidden: false,
    activeElement: null,
    createElement(tag) { return new FakeElement(tag, doc); },
    addEventListener: docEt.addEventListener,
    removeEventListener: docEt.removeEventListener,
    dispatchEvent: docEt.dispatchEvent,
    listenerCount: docEt.listenerCount,
    getElementById(id) {
      const walk = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) { const hit = walk(c); if (hit) return hit; }
        return null;
      };
      return walk(doc.body);
    },
    querySelector(sel) { return doc.body.querySelector(sel); },
    querySelectorAll(sel) { return doc.body.querySelectorAll(sel); },
  };
  doc.documentElement = new FakeElement('html', doc);
  doc.body = new FakeElement('body', doc);
  doc.documentElement.append(doc.body);
  doc.activeElement = doc.body;
  return { doc, win, FakeElement };
}

test('chat-layout bindChatBottomRoom disconnects all observers/listeners on close and pagehide, and slider exposes close()', async () => {
  const { bindChatBottomRoom, slider } = await importEsm('核心/OS/Client/Desktop/ui/chat-layout.mjs');
  const { doc, win } = createFakeDom();
  const stage = doc.createElement('div'); stage.id = 'stage';
  const conv = doc.createElement('div'); conv.id = 'conversation';
  const bar = doc.createElement('div'); bar.id = 'bottom-bar';
  stage.append(conv);
  doc.body.append(stage, bar);

  const handle = bindChatBottomRoom(doc);
  assert.ok(handle && typeof handle.close === 'function');
  assert.equal(doc.body.dataset.chatRoomBound, 'true');
  assert.equal(win._observers.length, 3, 'ResizeObserver + entries MutationObserver + body MutationObserver');
  assert.ok(doc.listenerCount() >= 9);
  assert.ok(win.listenerCount() >= 2);
  assert.equal(win._rafs.size, 1);

  handle.close();
  assert.equal(doc.body.dataset.chatRoomBound, undefined);
  assert.ok(win._observers.every((o) => o.disconnected), 'all observers including body observer must disconnect');
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win.listenerCount(), 0);
  assert.equal(win._rafs.size, 0);

  // Re-binding works and pagehide auto-cleans
  const handle2 = bindChatBottomRoom(doc);
  assert.ok(handle2);
  assert.equal(doc.body.dataset.chatRoomBound, 'true');
  win.dispatchEvent({ type: 'pagehide' });
  assert.equal(doc.body.dataset.chatRoomBound, undefined);
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win.listenerCount(), 0);

  // slider() exposes close() that cleans bindTidyRange document/window listeners
  const s = slider(doc, { key: 'maxWidth', label: '宽度', min: 400, max: 1000, step: 1, value: 700, unit: 'px' }, 700, () => {});
  assert.equal(typeof s.close, 'function');
  assert.ok(doc.listenerCount() >= 2);
  assert.ok(win.listenerCount() >= 1);
  s.close();
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win.listenerCount(), 0);
});

test('partner-controls and composer-menu expose dispose() removing all listeners, timers, rAFs, and DOM nodes', async () => {
  const { setupPartnerControls } = await importEsm('核心/OS/Client/Desktop/ui/partner-controls.mjs');
  const { bindComposerMenu } = await importEsm('核心/OS/Client/Desktop/ui/composer-menu.mjs');
  const { doc, win } = createFakeDom();

  const partner = setupPartnerControls(doc, () => {});
  assert.equal(doc.listenerCount(), 5);
  assert.ok(doc.body.children.some((c) => c.className === 'pair-menu'));
  partner.dispose();
  assert.equal(doc.listenerCount(), 0);
  assert.ok(!doc.body.children.some((c) => c.className === 'pair-menu'));

  const row = doc.createElement('div');
  const add = doc.createElement('button'); add.id = 'add-attachment';
  const msg = doc.createElement('textarea'); msg.id = 'message';
  row.append(add);
  doc.body.append(row, msg);

  const menu = bindComposerMenu(doc, { file: () => {}, media: () => {} });
  assert.ok(menu && typeof menu.dispose === 'function');
  assert.equal(doc.listenerCount(), 2);
  assert.equal(win.listenerCount(), 1);
  menu.open();
  assert.equal(win._rafs.size, 1);
  menu.dispose();
  assert.equal(doc.listenerCount(), 0);
  assert.equal(win.listenerCount(), 0);
  assert.equal(win._rafs.size, 0);
  assert.equal(add.onclick, null);
  assert.equal(menu.isOpen, false);
});

test('OSWindowShell ref-counts modal inert locks across out-of-order stacked modals and skips disabled/inert prior focus', async () => {
  const { OSWindowShell } = await importEsm('中枢/UI/os-window-shell.mjs');
  const { doc } = createFakeDom();
  const host = doc.createElement('div');
  const bg = doc.createElement('div');
  const triggerA = doc.createElement('button');
  const restoreBtn = doc.createElement('button');
  bg.append(triggerA);
  host.append(bg, restoreBtn);
  doc.body.append(host);

  triggerA.focus();
  const modalA = OSWindowShell({ parent: host, label: 'A', modal: true, restore: restoreBtn });
  assert.equal(bg.inert, true);
  assert.equal(restoreBtn.inert, true);

  const modalB = OSWindowShell({ parent: host, label: 'B', modal: true, restore: restoreBtn });
  assert.equal(bg.inert, true);
  assert.equal(modalA.layer.inert, true);

  // Destroy modal A BEFORE modal B: background MUST stay inert while B is still open!
  modalA.destroy(false);
  assert.equal(bg.inert, true, 'background must remain inert while modal B is open');
  assert.equal(restoreBtn.inert, true);

  // Now disable triggerA and destroy modal B: background restores to false, focus falls back to restoreBtn
  triggerA.disabled = true;
  modalB.destroy(true);
  assert.equal(bg.inert, false, 'background must restore to original non-inert state after all modals close');
  assert.equal(restoreBtn.inert, false);
  assert.equal(doc.activeElement, restoreBtn, 'focus must fall back to restore when prior is unfocusable');
});

test('image-crop rejects oversized avatar files and rejects cleanly when toDataURL or showModal throws', async () => {
  const { cropAvatarFile, cropImage } = await importEsm('中枢/UI/image-crop.mjs');
  const { doc, win } = createFakeDom();

  await assert.rejects(
    () => cropAvatarFile({ type: 'image/png', size: 30 * 1024 * 1024 }, { doc }),
    /25 MB/,
  );

  // Inject fake Image and canvas 2d context throwing on toDataURL
  let lastImg = null;
  win.Image = class FakeImage {
    constructor() { lastImg = this; this.width = 200; this.height = 200; }
    set src(_v) { queueMicrotask(() => this.onload?.()); }
  };
  const origCreate = doc.createElement.bind(doc);
  let failShowModal = false;
  let failToDataURL = false;
  doc.createElement = (tag) => {
    const el = origCreate(tag);
    if (tag === 'canvas') {
      el.getContext = () => ({ clearRect() {}, drawImage() {}, imageSmoothingQuality: '' });
      el.toDataURL = () => { if (failToDataURL) throw Error('tainted'); return 'data:image/png;base64,AA=='; };
    }
    if (tag === 'dialog') {
      el.showModal = () => { if (failShowModal) throw Error('modal error'); el.open = true; };
    }
    return el;
  };

  // Case 1: showModal throws -> promise rejects and dialog is removed
  failShowModal = true;
  await assert.rejects(() => cropImage('data:image/png;base64,AA==', { doc }), /无法显示图片裁切窗口/);
  assert.equal(doc.body.querySelectorAll('dialog').length, 0);

  // Case 2: apply.onclick toDataURL throws -> promise rejects and dialog is removed
  failShowModal = false;
  failToDataURL = true;
  const pending = cropImage('data:image/png;base64,AA==', { doc });
  await new Promise((r) => setTimeout(r, 15));
  const applyBtn = doc.body.querySelector('.image-crop')?.querySelector('.crop-actions')?.children?.[1];
  assert.ok(applyBtn, 'apply button should be mounted');
  applyBtn.onclick();
  await assert.rejects(() => pending, /无法导出裁切后的图片/);
  assert.equal(doc.body.querySelectorAll('dialog').length, 0);
  assert.ok(lastImg);
});

test('program-wallpaper clears --corner-bottom, --corner-right, and dataset.corner on hide and destroy', async () => {
  const { mountWallpaper } = await importEsm('中枢/UI/program-wallpaper.mjs');
  const { doc, win } = createFakeDom();
  const bar = doc.createElement('div');
  bar.className = 'os-camera';
  doc.body.append(bar);
  doc.body.dataset.view = 'home-view';

  const css = fs.readFileSync(path.join(OS_ROOT, '中枢/UI/program-wallpaper.css'), 'utf8');
  assert.match(css, /\.paper-quick\s+\.paper-range\s+input\s*\{/);
  assert.doesNotMatch(css, /#paper-range\b/);
  const wp = mountWallpaper({
    doc,
    api: {
      programWallpaper: async () => ({ ok: true, values: {}, defaults: { blur: 0, veil: 0 }, right: 20, bottom: 28 }),
    },
    kind: 'home',
  });
  await new Promise((r) => setTimeout(r, 15));
  // Manually simulate corner vars applied by layout
  bar.style.setProperty('--corner-bottom', '28px');
  bar.style.setProperty('--corner-right', '20px');
  bar.dataset.corner = 'idle';

  // Trigger hide via visibilitychange -> switchTo() must clear --corner-bottom and --corner-right
  doc.hidden = true;
  doc.dispatchEvent({ type: 'visibilitychange' });
  assert.equal(bar.dataset.corner, undefined, 'switchTo hide clears dataset.corner');
  assert.equal(bar.style.getPropertyValue('--corner-bottom'), '', 'switchTo hide clears --corner-bottom');
  assert.equal(bar.style.getPropertyValue('--corner-right'), '', 'switchTo hide clears --corner-right');

  // Show again, set vars, then destroy() -> must also clear both CSS vars and dataset.corner
  doc.hidden = false;
  doc.dispatchEvent({ type: 'visibilitychange' });
  bar.style.setProperty('--corner-bottom', '32px');
  bar.style.setProperty('--corner-right', '24px');
  bar.dataset.corner = 'shown';

  wp.destroy();
  assert.equal(bar.dataset.corner, undefined);
  assert.equal(bar.style.getPropertyValue('--corner-bottom'), '');
  assert.equal(bar.style.getPropertyValue('--corner-right'), '');
  assert.ok(win._observers.every((o) => o.disconnected));
});

test('providers-page fetchKey ignores stale responses after reset() and connection.mjs disposes bindTidyRange across paintLinks', async () => {
  const providersSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Client/Desktop/ui/providers-page.mjs'), 'utf8');
  assert.match(providersSrc, /const fetching=new Map\(\)/);
  assert.match(providersSrc, /fetchEpoch\+\+;fetching\.clear\(\)/);
  assert.match(providersSrc, /if\(epoch!==fetchEpoch\|\|fetching\.get\(c\.id\)!==token\|\|editing\)return;/);

  const accountSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Client/Desktop/ui/account.mjs'), 'utf8');
  assert.match(accountSrc, /while\(keysLoading\)\{/);
  assert.match(accountSrc, /if\(captured!==generation\|\|!state\.signedIn\)return;/);

  const connectionSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Client/Desktop/ui/connection.mjs'), 'utf8');
  assert.match(connectionSrc, /function disposeLinks\(\)/);
  assert.match(connectionSrc, /const tidy=bindTidyRange\(range,\{integer:f\.type==='integer'\}\);\s*linkDisposers\.push\(\(\)=>tidy\.close\(\)\)/);
  assert.match(connectionSrc, /function paintLinks\(\)\{\s*if\(!view\)return;\s*disposeLinks\(\);/);

  const foldedSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Client/Desktop/ui/folded-overlay.mjs'), 'utf8');
  assert.match(foldedSrc, /clearTimeout\(subLater\);subBriefs\.close\(\);cancelAnimationFrame\(focusFrame\)/);
  assert.match(foldedSrc, /partnerControls\.dispose\?\.\(\);composerMenu\?\.dispose\?\.\(\);decisions\.close\?\.\(\)/);

  const tasksSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Program/os/system-tasks.mjs'), 'utf8');
  assert.match(tasksSrc, /t\.closing=true;\s*layout\(\);/);
  assert.match(tasksSrc, /if\(signal\.aborted\|\|running\.get\(id\)!==t\)return;/);

  const serversSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Program/os/servers/app-servers.mjs'), 'utf8');
  assert.match(serversSrc, /if\(!await confirm\(warning,'确认关闭'\)\)return false;\s*if\(connecting\.size\|\|\$\('save'\)\.disabled&&view==='form'\)throw Error/);
  assert.match(serversSrc, /for\(const server of servers\.filter\(s=>s\.connected\)\)await disconnect\(server\)/);

  const appSrc = fs.readFileSync(path.join(OS_ROOT, '核心/OS/Program/os/app.mjs'), 'utf8');
  assert.match(appSrc, /void read\.catch\(\(\)=>\{\}\);/);
  assert.match(appSrc, /const ack=await api\.updateAcknowledge\(\{id,ready\}\);\s*if\(ready&&ack\?\.accepted===false&&!closed&&turn===updatePreparation\)/);
  assert.match(appSrc, /beforeunload',\(\)=>homeControls\.dispose\?\.\(\)/);
});
