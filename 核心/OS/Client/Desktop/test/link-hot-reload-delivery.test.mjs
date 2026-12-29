import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_OS = path.resolve(__dirname, '../../..');
const LINK_ROOT = path.join(CORE_OS, 'Program/official/link');
const LINK_WEB = path.join(LINK_ROOT, 'product/office/web');
const LINK_PYTHON = path.join(LINK_ROOT, 'product/runtime/python/python.exe');

const { createCanvasUpdate } = await import(pathToFileURL(path.join(LINK_WEB, 'canvas-update.mjs')).href);
const { bindGrowthOffice } = await import(pathToFileURL(path.join(LINK_WEB, 'growth-office.mjs')).href);

class ClassList {
  constructor(el) { this.el = el; this.set = new Set(); }
  add(...names) { for (const n of names) if (n) this.set.add(n); this._sync(); }
  remove(...names) { for (const n of names) this.set.delete(n); this._sync(); }
  contains(n) { return this.set.has(n); }
  toggle(n, f) { const on = f === undefined ? !this.set.has(n) : !!f; if (on) this.set.add(n); else this.set.delete(n); this._sync(); return on; }
  _sync() { this.el._className = [...this.set].join(' '); }
}

class MiniNode extends EventTarget {
  constructor(tag, doc) {
    super();
    this.tagName = tag.toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentElement = null;
    this.attrs = new Map();
    this.dataset = {};
    this.style = {
      _props: new Map(),
      setProperty(k, v) { this._props.set(k, String(v)); },
      getPropertyValue(k) { return this._props.get(k) || ''; },
      removeProperty(k) { this._props.delete(k); },
    };
    this.classList = new ClassList(this);
    this._className = '';
    this._text = '';
    this._value = '';
    this.defaultValue = '';
    this.checked = false;
    this.disabled = false;
    this.readOnly = false;
    this.hidden = false;
    this.inert = false;
    this.selectionStart = 0;
    this.selectionEnd = 0;
    this.scrollTop = 0;
    this.scrollHeight = 100;
    this.clientHeight = 100;
    this.offsetWidth = 300;
    this.offsetHeight = 200;
    this.offsetLeft = 0;
    this.offsetTop = 0;
    this.tabIndex = 0;
  }
  get id() { return this.attrs.get('id') || ''; }
  set id(v) { this.attrs.set('id', String(v)); }
  get className() { return this._className; }
  set className(v) {
    this.classList.set.clear();
    for (const part of String(v || '').split(/\s+/).filter(Boolean)) this.classList.set.add(part);
    this._className = [...this.classList.set].join(' ');
  }
  get textContent() { return this.children.length ? this._text + this.children.map(c => c.textContent).join('') : this._text; }
  set textContent(v) { this.children = []; this._text = String(v ?? ''); }
  get value() { return this._value; }
  set value(v) {
    this._value = String(v ?? '');
    if (this.selectionStart > this._value.length) this.selectionStart = this._value.length;
    if (this.selectionEnd > this._value.length) this.selectionEnd = this._value.length;
  }
  setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; }
  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur === this.ownerDocument.documentElement || cur === this.ownerDocument.body) return true;
      cur = cur.parentElement;
    }
    return false;
  }
  get childElementCount() { return this.children.length; }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children[this.children.length - 1] || null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  hasAttribute(k) { return this.attrs.has(k); }
  append(...nodes) {
    for (const n of nodes) {
      if (!n) continue;
      if (n.isFragment) { this.append(...n.children); continue; }
      if (n.parentElement) n.remove();
      n.parentElement = this;
      this.children.push(n);
    }
  }
  prepend(...nodes) {
    const flat = [];
    for (const n of nodes) {
      if (!n) continue;
      if (n.isFragment) flat.push(...n.children);
      else flat.push(n);
    }
    for (const n of flat.reverse()) {
      if (n.parentElement) n.remove();
      n.parentElement = this;
      this.children.unshift(n);
    }
  }
  insertBefore(n, ref) {
    if (!ref) return this.append(n);
    if (n.isFragment) { for (const c of [...n.children]) this.insertBefore(c, ref); return; }
    if (n.parentElement) n.remove();
    const idx = this.children.indexOf(ref);
    n.parentElement = this;
    if (idx < 0) this.children.push(n);
    else this.children.splice(idx, 0, n);
  }
  replaceChildren(...nodes) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }
  remove() {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }
  contains(node) {
    let cur = node;
    while (cur) { if (cur === this) return true; cur = cur.parentElement; }
    return false;
  }
  closest(sel) {
    let cur = this;
    while (cur) {
      if (cur.matches(sel)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  focus() { this.ownerDocument.activeElement = this; }
  getBoundingClientRect() { return { top: 0, left: 0, width: this.offsetWidth, height: this.offsetHeight, right: this.offsetWidth, bottom: this.offsetHeight }; }
  set innerHTML(html) {
    this.replaceChildren();
    const s = String(html);
    if (s.includes('gl-directory')) {
      const h2 = this.ownerDocument.createElement('h2'); h2.className = 'project-zone team-zone';
      const title = this.ownerDocument.createElement('span'); title.className = 'gl-title';
      const sp = this.ownerDocument.createElement('span'); sp.className = 'gl-heading'; sp.textContent = 'Aieyra OS 共创';
      assert.doesNotMatch(s.split('</h2>')[0], /<button|tabindex|role="button"/);
      const sm = this.ownerDocument.createElement('span'); sm.className = 'gl-sync'; sm.setAttribute('role', 'status');
      title.append(sp, sm); h2.append(title);
      const more = this.ownerDocument.createElement('button'); more.setAttribute('data-more', ''); more.hidden = true;
      const layout = this.ownerDocument.createElement('div'); layout.className = 'gl-layout';
      const svg = this.ownerDocument.createElement('svg'); svg.className = 'gl-svg-lines';
      const dir = this.ownerDocument.createElement('div'); dir.className = 'gl-directory';
      layout.append(svg, dir);
      this.append(h2, more, layout);
    } else if (s.includes('gl-topbar')) {
      const header = this.ownerDocument.createElement('header'); header.className = 'gl-topbar';
      const idSpan = this.ownerDocument.createElement('span'); idSpan.className = 'gl-id';
      const sel = this.ownerDocument.createElement('select');
      const roomBtn = this.ownerDocument.createElement('button'); roomBtn.setAttribute('data-room', '');
      assert.doesNotMatch(s, /data-refresh|data-close/);
      header.append(idSpan, sel, roomBtn);
      const body = this.ownerDocument.createElement('div'); body.className = 'gl-body';
      const pop = this.ownerDocument.createElement('aside'); pop.className = 'gl-seat-popover'; pop.hidden = true;
      const wb = this.ownerDocument.createElement('aside'); wb.className = 'gl-workbench';
      const main = this.ownerDocument.createElement('div'); main.className = 'gl-main';
      const tasks = this.ownerDocument.createElement('div'); tasks.className = 'gl-tasks';
      const editor = this.ownerDocument.createElement('div'); editor.className = 'gl-editor';
      const grants = this.ownerDocument.createElement('div'); grants.className = 'gl-grants';
      main.append(tasks, editor, grants);
      wb.append(main);
      body.append(pop, wb);
      const footer = this.ownerDocument.createElement('footer');
      this.append(header, body, footer);
    } else if (s.includes('seat-brief')) {
      const art = this.ownerDocument.createElement('div'); art.className = 'art';
      const name = this.ownerDocument.createElement('div'); name.className = 'name';
      name.append(this.ownerDocument.createElement('span'), this.ownerDocument.createElement('small'));
      const brief = this.ownerDocument.createElement('div'); brief.className = 'seat-brief';
      const st = this.ownerDocument.createElement('div'); st.className = 'seat-state-label';
      const wk = this.ownerDocument.createElement('div'); wk.className = 'seat-worker';
      this.append(art, name, brief, st, wk);
    }
  }
  matches(selector) { return selector.split(',').some(part => matchSimpleChain(this, part.trim())); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const out = [];
    const walk = node => {
      for (const c of node.children) {
        if (c.matches(selector)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
}

function matchSingle(el, sel) {
  if (!sel) return false;
  let rest = sel;
  const nots = [];
  rest = rest.replace(/:not\(([^)]+)\)/g, (_, inner) => { nots.push(inner); return ''; });
  for (const n of nots) {
    if (n === '[hidden]' && el.hidden) return false;
    if (n === ':empty' && el.children.length === 0 && !el._text) return false;
    if (n.startsWith('[type=') && el.type === n.slice(6, -1)) return false;
  }
  if (rest.includes(':popover-open')) return false;
  const attrs = [];
  rest = rest.replace(/\[([^\]=]+)(?:=([^\]]+))?\]/g, (_, k, v) => { attrs.push([k, v]); return ''; });
  for (const [k, v] of attrs) {
    if (k === 'open' && !el.open) return false;
    if (k === 'hidden' && !el.hidden) return false;
    if (k !== 'open' && k !== 'hidden') {
      const actual = el.getAttribute(k);
      if (v === undefined) { if (actual === null) return false; }
      else if (actual !== v.replace(/^['"]|['"]$/g, '')) return false;
    }
  }
  const tokens = rest.match(/(?:^[a-zA-Z0-9-]+)|(?:[.#][a-zA-Z0-9_-]+)/g) || [];
  if (!tokens.length && !attrs.length && !nots.length) return false;
  for (const t of tokens) {
    if (t[0] === '#') { if (el.id !== t.slice(1)) return false; }
    else if (t[0] === '.') { if (!el.classList.contains(t.slice(1))) return false; }
    else { if (el.tagName !== t.toUpperCase()) return false; }
  }
  return true;
}

function matchSimpleChain(el, sel) {
  const parts = sel.split(/\s+/).filter(Boolean);
  if (!parts.length || !matchSingle(el, parts[parts.length - 1])) return false;
  let cur = el.parentElement;
  for (let i = parts.length - 2; i >= 0; i--) {
    while (cur && !matchSingle(cur, parts[i])) cur = cur.parentElement;
    if (!cur) return false;
    cur = cur.parentElement;
  }
  return true;
}

function createDom() {
  let nowMs = 1000, tid = 0;
  const timers = new Map();
  const win = new EventTarget();
  const doc = new EventTarget();
  win.document = doc;
  win.innerWidth = 1280;
  win.crypto = { randomUUID: () => crypto.randomUUID() };
  win.setTimeout = (fn, ms) => { const id = ++tid; timers.set(id, { fn, at: nowMs + (ms || 0) }); return id; };
  win.clearTimeout = id => timers.delete(id);
  win.getSelection = () => ({ isCollapsed: true, toString: () => '' });
  doc.defaultView = win;
  doc.hidden = false;
  doc.activeElement = null;
  doc.getSelection = () => win.getSelection();
  doc.createElement = tag => new MiniNode(tag, doc);
  doc.createElementNS = (_ns, tag) => new MiniNode(tag, doc);
  doc.createDocumentFragment = () => { const f = new MiniNode('#fragment', doc); f.isFragment = true; return f; };
  doc.documentElement = new MiniNode('html', doc);
  doc.body = new MiniNode('body', doc);
  doc.documentElement.append(doc.body);
  doc.getElementById = id => doc.documentElement.querySelector('#' + id);
  doc.querySelector = s => doc.documentElement.querySelector(s);
  doc.querySelectorAll = s => doc.documentElement.querySelectorAll(s);
  const growthArea = doc.createElement('section');
  growthArea.id = 'growth-office';
  const pairDetail = doc.createElement('section');
  pairDetail.id = 'pair-detail';
  pairDetail.className = 'pair-detail';
  pairDetail.hidden = true;
  const toolbar = doc.createElement('button');
  toolbar.id = 'open-growth'; toolbar.hidden = true;
  doc.body.append(growthArea, pairDetail, toolbar);
  return {
    win, doc, pairDetail, growthArea, now: () => nowMs,
    advance(ms) {
      nowMs += ms;
      for (const [id, entry] of [...timers]) {
        if (entry.at <= nowMs) { timers.delete(id); entry.fn(); }
      }
    },
  };
}

async function openRoom(h) {
  const panel = h.doc.getElementById('growth-details');
  const entry = h.doc.getElementById('open-growth');
  assert.equal(h.growthArea.querySelector('.gl-heading').textContent, 'Aieyra OS 共创');
  assert.equal(h.growthArea.querySelector('[data-details]'), null);
  if (panel.hidden) {
    assert.equal(entry.hidden, false);
    entry.onclick();
    assert(h.doc.activeElement === panel.querySelector('[data-room]'), 'opening the workbench focuses the room button');
    entry.onclick();
    assert(h.doc.activeElement === entry, 'closing the workbench restores the launcher focus');
    entry.onclick();
  }
  assert.equal(panel.hidden, false);
  await panel.querySelector('[data-room]').onclick();
  const editor = panel.querySelector('.gl-editor');
  const input = editor.querySelector('textarea');
  const sendBtn = editor.querySelector('.gl-primary');
  assert(input && sendBtn);
  return { input, panel, submit: () => sendBtn.onclick() };
}

function createGrowthBackend() {
  let currentSeat = 1;
  const issues = [
    { id: 101, revision: 1, title: '热重载议题A', summary: 's', acceptance: 'a', phase: 'active', pinned: false, origins: [], participants: [{ id: 1, name: '甲' }, { id: 2, name: '乙' }], tasks: [] },
  ];
  const roomMessages = [], roomByReq = new Map(), rawRequests = [];
  let dropNextRoom = false, identityCb = null;
  const api = {
    onIdentityChanged(fn) { identityCb = fn; return () => { identityCb = null; }; },
    onVisibility() { return () => {}; },
    async growth(payload) {
      rawRequests.push({ ...payload });
      if (payload.action === 'agenda') {
        if (currentSeat === 0) return { ok: false, state: 'signedOut', error: '已退出' };
        return { ok: true, seat: currentSeat, admin: false, canMerge: false, canPropose: true, joined: true, seq: 1, validUntil: Date.now() + 60000, issues };
      }
      if (payload.action === 'directory') {
        return {
          ok: true, seat: currentSeat, more: false, edges: [],
          seats: [
            { id: 1, name: '甲', online: true, working: false, joined: true, updated: 1 },
            { id: 2, name: '乙', online: true, working: true, joined: true, updated: 1 },
          ],
        };
      }
      if (payload.action === 'grants') return { ok: true, grants: [] };
      if (payload.action === 'room') return { ok: true, messages: roomMessages };
      if (payload.action === 'discuss') {
        const key = `${currentSeat}:${payload.request}`;
        if (!roomByReq.has(key)) {
          const row = { id: roomMessages.length + 1, from_seat: currentSeat, name: currentSeat === 1 ? '甲' : '丙', content: payload.content, request: payload.request, at: Date.now() };
          roomByReq.set(key, row);
          roomMessages.push(row);
        }
        if (dropNextRoom) { dropNextRoom = false; return { ok: false, state: 'offline', error: '连接中断（已落账未回包）' }; }
        return { ok: true, message: roomByReq.get(key) };
      }
      return { ok: true };
    },
  };
  return { api, roomMessages, rawRequests, setSeat: s => { currentSeat = s; }, dropRoom: () => { dropNextRoom = true; }, fireIdentity: s => identityCb?.(s) };
}

test('draft selection + committed lost-response message survives two consecutive hot-reloads, retries once, and isolates account switches', async () => {
  const h = createDom();
  const backend = createGrowthBackend();
  let swaps = 0;
  const guard = createCanvasUpdate({ doc: h.doc, win: h.win, now: h.now, blocked: () => false, wake: () => {}, replace: () => swaps++ });
  bindGrowthOffice(backend.api, h.doc, {
    createRoleRing: () => h.doc.createElement('div'),
    paintRoleRing: () => {},
    closeStation: () => { h.pairDetail.hidden = true; },
    refreshStation: () => {},
  });
  await new Promise(r => setTimeout(r, 20));
  const { input, submit } = await openRoom(h);
  input.focus();
  input.value = '保留原稿与选区并只投一次';
  input.setSelectionRange(2, 7);
  const ev = new Event('input'); Object.defineProperty(ev, 'target', { value: input });
  h.doc.dispatchEvent(ev);

  // Server commits message #1 but HTTP response drops before reaching client.
  backend.dropRoom();
  await submit();
  assert.equal(backend.roomMessages.length, 1);
  const req1 = backend.roomMessages[0].request;
  assert.equal(input.value, '保留原稿与选区并只投一次');
  assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 7]);

  // Two consecutive hot-reload revisions (A -> B -> C) must remain deferred.
  assert.equal(guard.observe('rev-b'), false);
  h.advance(1000);
  assert.equal(guard.observe('rev-b'), false);
  assert.equal(guard.observe('rev-c'), false);
  h.advance(1000);
  assert.equal(guard.observe('rev-c'), false);
  assert.equal(swaps, 0);
  assert.equal(input.value, '保留原稿与选区并只投一次');
  assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 7]);

  // Retry reuses the exact same request ID and leaves exactly one stored message.
  await submit();
  assert.equal(backend.roomMessages.length, 1);
  const sends = backend.rawRequests.filter(r => r.action === 'discuss');
  assert.equal(sends.length, 2);
  assert.equal(sends[1].request, req1);
  assert.equal(input.isConnected, false);

  // Second draft committed with lost response, then switch account -> zero cross-account send.
  const next = await openRoom(h);
  next.input.value = '账号1未确认草稿';
  next.input.setSelectionRange(0, 4);
  backend.dropRoom();
  await next.submit();
  assert.equal(backend.roomMessages.length, 2);
  backend.setSeat(3);
  await backend.fireIdentity(true);
  await new Promise(r => setTimeout(r, 20));
  await next.submit();
  assert.equal(backend.roomMessages.filter(m => m.from_seat === 3).length, 0);
  assert.equal(h.pairDetail.hidden, true);
  assert.equal(next.input.isConnected, false);

  // After the account switch clears the old draft, the deferred reload applies rev-c directly.
  h.doc.activeElement = null;
  assert.equal(guard.observe('rev-c'), true);
  assert.equal(swaps, 1);
  guard.close();
});

test('canvas-update defers reload for blurred prefilled text-control selection and releases once cleared', () => {
  const h = createDom();
  let swaps = 0;
  const guard = createCanvasUpdate({ doc: h.doc, win: h.win, now: h.now, blocked: () => false, wake: () => {}, replace: () => swaps++ });
  const ta = h.doc.createElement('textarea');
  ta.defaultValue = '预填草稿正文';
  ta.value = '预填草稿正文';
  ta.setSelectionRange(1, 5);
  h.doc.body.append(ta);
  h.doc.activeElement = null;
  assert.equal(guard.observe('rev-b'), false);
  h.advance(1000);
  assert.equal(guard.observe('rev-b'), false);
  assert.equal(guard.observe('rev-c'), false);
  h.advance(1000);
  assert.equal(guard.observe('rev-c'), false);
  assert.equal(swaps, 0);
  ta.setSelectionRange(5, 5);
  assert.equal(guard.observe('rev-c'), true);
  assert.equal(swaps, 1);
  guard.close();
});

test('isolated temporary Link office (port=0) preserves rev-A module graph across A->B->C and deduplicates retried deliveries', {
  skip: process.platform !== 'win32' ? 'Requires bundled Windows Link Python runtime' : false,
}, () => {
  const probe = `
import json, os, sys, threading
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from urllib.request import build_opener, ProxyHandler
from unittest.mock import patch

product = Path(${JSON.stringify(path.join(LINK_ROOT, 'product'))})
sys.path[:0] = [str(product / "office/service"), str(product / "runtime")]
import main as service
from delivery_store import Store
from service_common import Problem

with TemporaryDirectory() as tmp:
    assembly = Path(tmp).resolve()
    root = assembly / "core/os/program/official/link/product/office"
    (root / "web/vendor").mkdir(parents=True)
    (root / "web/vendor/d3.min.js").write_bytes(b"window.d3={};")
    (root / "web/index.html").write_bytes(b'<html data-release="test"><script defer src="/vendor/d3.min.js"></script><script type="module" src="/link.mjs"></script></html>')
    (root / "web/link.mjs").write_bytes(b'import x from "./helper.mjs"; export const v = "A:" + x;')
    (root / "web/helper.mjs").write_bytes(b'export default "H1";')
    (assembly / "shared.mjs").write_bytes(b'export const s = 1;')
    (root.parents[1] / "os-assets.json").write_text(json.dumps({"/shared.mjs": "shared.mjs"}), encoding="utf-8")
    store = Store(assembly / "delivery.db")
    app = SimpleNamespace(local_link=True, office=SimpleNamespace(), device_link=SimpleNamespace(close=lambda: None),
                          runtime_identity={"release": "test"}, store=store)
    with patch.object(service, "ROOT", root), patch.dict(os.environ, {"AIEYRA_CONTROL_NODE": ${JSON.stringify(process.execPath)}}):
        srv = service.Server(0, app)
        port = srv.server_address[1]
        assert port not in (17932, 17935, 17936)
        t = threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True)
        t.start()
        try:
            opener = build_opener(ProxyHandler({}))
            get = lambda route: opener.open(srv.origin + route, timeout=5).read()
            def refresh_sync():
                srv._canvas_checked = 0
                srv.refresh_canvas()
                w = getattr(srv, "_canvas_worker", None)
                if w: w.join(10)
                return srv.canvas_revision
            rev_a = srv.canvas_revision
            assert f"/link.mjs?canvas_rev={rev_a}".encode() in get("/")
            bytes_a = get(f"/link.mjs?canvas_rev={rev_a}")
            d1 = store.submit("msg130-temp-0001", "agent-peer", "选区保留测试消息")
            (root / "web/link.mjs").write_bytes(b'import x from "./helper.mjs"; export const v = "B:" + x;')
            rev_b = refresh_sync()
            (root / "web/link.mjs").write_bytes(b'import x from "./helper.mjs"; export const v = "C:" + x;')
            rev_c = refresh_sync()
            assert len({rev_a, rev_b, rev_c}) == 3
            assert get(f"/link.mjs?canvas_rev={rev_a}") == bytes_a
            assert f"/link.mjs?canvas_rev={rev_c}".encode() in get("/")
            d2 = store.submit("msg130-temp-0001", "agent-peer", "选区保留测试消息")
            assert d2["id"] == d1["id"] and len(store.deliveries()) == 1
            conflict = False
            try:
                store.submit("msg130-temp-0001", "agent-peer", "不同正文应拒")
            except Problem as e:
                conflict = e.code == "id_conflict" and e.status == 409
            assert conflict
            print(json.dumps({"ok": True, "port": port, "revs": [rev_a, rev_b, rev_c], "count": len(store.deliveries())}))
        finally:
            srv.shutdown()
            t.join(3)
            srv.server_close()
`;
  const out = execFileSync(LINK_PYTHON, ['-B', '-X', 'utf8', '-c', probe], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.ok, true);
  assert.equal(parsed.count, 1);
  assert.equal(new Set(parsed.revs).size, 3);
});

test('dropped-receipt room message survives offline poll, unrelated issue revision bump, and overlapping same-seat reconnect before retry', async () => {
  const h = createDom();
  let currentSeat = 1, issueRev = 1, offline = false, dropNext = true, identityCb = null;
  const roomMessages = [], roomByReq = new Map(), rawRequests = [];
  const api = {
    onIdentityChanged(fn) { identityCb = fn; return () => { identityCb = null; }; },
    onVisibility() { return () => {}; },
    async growth(payload) {
      rawRequests.push({ ...payload });
      if (offline && ['agenda', 'directory'].includes(payload.action)) return { ok: false, state: 'offline', error: '短暂离线' };
      if (payload.action === 'agenda') {
        return {
          ok: true, seat: currentSeat, admin: false, canMerge: false, canPropose: true, joined: true, seq: issueRev, validUntil: Date.now() + 60000,
          issues: [{ id: 101, revision: issueRev, title: '议题A', summary: 's', acceptance: 'a', phase: 'active', pinned: false, origins: [], participants: [{ id: 1, name: '甲' }, { id: 2, name: '乙' }], tasks: [] }],
        };
      }
      if (payload.action === 'directory') {
        return { ok: true, seat: currentSeat, more: false, edges: [], seats: [{ id: 1, name: '甲', online: true, working: false, joined: true, updated: 1 }, { id: 2, name: '乙', online: true, working: true, joined: true, updated: 1 }] };
      }
      if (payload.action === 'grants') return { ok: true, grants: [] };
      if (payload.action === 'room') return { ok: true, messages: roomMessages };
      if (payload.action === 'discuss') {
        const key = `${currentSeat}:${payload.request}`;
        if (!roomByReq.has(key)) {
          const row = { id: roomMessages.length + 1, from_seat: currentSeat, name: '甲', content: payload.content, request: payload.request, at: Date.now() };
          roomByReq.set(key, row);
          roomMessages.push(row);
        }
        if (dropNext) { dropNext = false; return { ok: false, state: 'offline', error: '回执丢失' }; }
        return { ok: true, message: roomByReq.get(key) };
      }
      return { ok: true };
    },
  };
  let swaps = 0;
  const guard = createCanvasUpdate({ doc: h.doc, win: h.win, now: h.now, blocked: () => false, wake: () => {}, replace: () => swaps++ });
  bindGrowthOffice(api, h.doc, {
    createRoleRing: () => h.doc.createElement('div'),
    paintRoleRing: () => {},
    closeStation: () => { h.pairDetail.hidden = true; },
    refreshStation: () => {},
  });
  await new Promise(r => setTimeout(r, 20));
  const { input, submit } = await openRoom(h);
  input.focus();
  input.value = '断网重连不丢稿与选区';
  input.setSelectionRange(2, 6);

  await submit();
  assert.equal(roomMessages.length, 1);
  const req1 = roomMessages[0].request;

  // Offline poll blip + background issue revision bump + overlapping same-seat reconnect.
  offline = true;
  h.advance(20100);
  await new Promise(r => setTimeout(r, 10));
  offline = false;
  issueRev = 2;
  await Promise.all([identityCb(true), identityCb(true)]);
  await new Promise(r => setTimeout(r, 10));

  assert.equal(input.isConnected, true);
  assert.equal(input.value, '断网重连不丢稿与选区');
  assert.deepEqual([input.selectionStart, input.selectionEnd], [2, 6]);
  assert.equal(guard.observe('rev-next'), false);
  h.advance(1000);
  assert.equal(guard.observe('rev-next'), false);
  assert.equal(swaps, 0);

  // Explicit retry reuses original req1 -> still exactly 1 ledger entry.
  await submit();
  assert.equal(roomMessages.length, 1);
  const sends = rawRequests.filter(r => r.action === 'discuss');
  assert.equal(sends.length, 2);
  assert.equal(sends[1].request, req1);
  guard.close();
});

test('in-flight discuss + same-seat renewal unlocks same editor for retry and keeps isolated Store ledger deduplicated', async () => {
  const h = createDom();
  let currentSeat = 1, identityCb = null, releaseSend = null;
  const rawRequests = [], committed = new Map();
  const api = {
    onIdentityChanged(fn) { identityCb = fn; return () => { identityCb = null; }; },
    onVisibility() { return () => {}; },
    async growth(payload) {
      rawRequests.push({ ...payload });
      if (payload.action === 'agenda') {
        return {
          ok: true, seat: currentSeat, admin: false, canMerge: false, canPropose: true, joined: true, seq: 1, validUntil: Date.now() + 60000,
          issues: [{ id: 101, revision: 1, title: '议题A', summary: 's', acceptance: 'a', phase: 'active', pinned: false, origins: [], participants: [{ id: 1, name: '甲' }, { id: 2, name: '乙' }], tasks: [] }],
        };
      }
      if (payload.action === 'directory') {
        return { ok: true, seat: currentSeat, more: false, edges: [], seats: [{ id: 1, name: '甲', online: true, working: false, joined: true, updated: 1 }, { id: 2, name: '乙', online: true, working: true, joined: true, updated: 1 }] };
      }
      if (payload.action === 'grants') return { ok: true, grants: [] };
      if (payload.action === 'room') return { ok: true, messages: [...committed.values()] };
      if (payload.action === 'discuss') {
        const key = `${currentSeat}:${payload.request}`;
        if (!committed.has(key)) {
          committed.set(key, { id: committed.size + 1, from_seat: currentSeat, name: '甲', content: payload.content, request: payload.request, at: Date.now() });
        }
        if (releaseSend === 'arm') {
          return await new Promise(resolve => { releaseSend = resolve; });
        }
        return { ok: true, message: committed.get(key) };
      }
      return { ok: true };
    },
  };
  bindGrowthOffice(api, h.doc, {
    createRoleRing: () => h.doc.createElement('div'),
    paintRoleRing: () => {},
    closeStation: () => { h.pairDetail.hidden = true; },
    refreshStation: () => {},
  });
  await new Promise(r => setTimeout(r, 20));
  const { input, submit, panel } = await openRoom(h);
  input.focus();
  input.value = '在途同席续期不锁死';
  input.setSelectionRange(1, 5);

  releaseSend = 'arm';
  const pendingSubmit = submit();
  await new Promise(r => setTimeout(r, 10));
  assert.equal(panel.getAttribute('aria-busy'), 'true');
  await submit();
  // Same-seat renewal finishes before the in-flight group message settles.
  await identityCb(true);
  await new Promise(r => setTimeout(r, 10));
  assert(input.isConnected);
  assert.equal(rawRequests.filter(r => r.action === 'discuss').length, 1);
  // A lost receipt after renewal must leave the editor available for retry.
  releaseSend({ ok: false, state: 'offline', error: '回执丢失' });
  await pendingSubmit;
  await new Promise(r => setTimeout(r, 10));

  assert.equal(input.isConnected, true);
  assert.notEqual(panel.getAttribute('aria-busy'), 'true');
  assert.equal(panel.querySelector('.gl-editor').hidden, false);
  assert.equal(input.value, '在途同席续期不锁死');
  assert.deepEqual([input.selectionStart, input.selectionEnd], [1, 5]);

  // Explicit retry sends the exact same request ID.
  await submit();
  const sends = rawRequests.filter(r => r.action === 'discuss');
  assert.equal(sends.length, 2);
  assert.equal(sends[1].request, sends[0].request);
  assert.equal(committed.size, 1);

  // Separate remote-ledger verification on Windows via isolated temporary delivery Store (never touching live 17936).
  if (process.platform === 'win32') {
    const reqId = sends[0].request;
    const probe = `
import json, sys
from pathlib import Path
from tempfile import TemporaryDirectory
product = Path(${JSON.stringify(path.join(LINK_ROOT, 'product'))})
sys.path[:0] = [str(product / "office/service"), str(product / "runtime")]
from delivery_store import Store
from service_common import Problem
with TemporaryDirectory() as tmp:
    store = Store(Path(tmp) / "delivery.db")
    r1 = store.submit(${JSON.stringify(reqId)}, "agent-peer", "在途同席续期不锁死")
    r2 = store.submit(${JSON.stringify(reqId)}, "agent-peer", "在途同席续期不锁死")
    conflict = False
    try:
        store.submit(${JSON.stringify(reqId)}, "agent-peer", "篡改正文")
    except Problem as e:
        conflict = e.code == "id_conflict" and e.status == 409
    print(json.dumps({"same": r1["id"] == r2["id"], "ledger": len(store.deliveries()), "conflict": conflict}))
`;
    const out = execFileSync(LINK_PYTHON, ['-B', '-X', 'utf8', '-c', probe], { encoding: 'utf8', timeout: 20000, windowsHide: true });
    const parsed = JSON.parse(out.trim());
    assert.deepEqual(parsed, { same: true, ledger: 1, conflict: true });
  }
});
