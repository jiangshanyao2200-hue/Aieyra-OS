import {test} from 'node:test';
import assert from 'node:assert/strict';

const opsUrl = new URL('../../../Program/operations/operations.mjs', import.meta.url).href;

const settle = async (turns = 4) => {
 for (let i = 0; i < turns; i++) await new Promise(r => setImmediate(r));
};

function createOperationsDom() {
 const doc = new EventTarget();
 const win = Object.assign(new EventTarget(), {
  ResizeObserver: class { observe() {} disconnect() {} },
  setInterval() { return 1; },
  clearInterval() {},
  setTimeout(fn) { return globalThis.setTimeout(fn, 0); },
  clearTimeout(id) { globalThis.clearTimeout(id); },
  requestAnimationFrame(fn) { return globalThis.setTimeout(() => fn(Date.now()), 0); },
  cancelAnimationFrame(id) { globalThis.clearTimeout(id); }
 });

 function element(tag) {
  const classes = new Set(), attrs = new Map();
  const node = new EventTarget();
  Object.defineProperties(node, {
   className: {
    get() { return [...classes].join(' '); },
    set(v) {
     classes.clear();
     for (const part of String(v || '').split(/\s+/).filter(Boolean)) classes.add(part);
    }
   },
   textContent: {
    get() {
     if (this.children.length) return this._text + this.children.map(c => c.textContent).join('');
     return this._text;
    },
    set(v) { this.children = []; this._text = String(v ?? ''); }
   },
   isConnected: {
    get() {
     let p = this;
     while (p) { if (p === root || p === doc.body) return true; p = p.parentElement; }
     return false;
    }
   },
   firstChild: { get() { return this.children[0] || null; } },
   lastChild: { get() { return this.children.at(-1) || null; } },
   childElementCount: { get() { return this.children.length; } }
  });
  Object.assign(node, {
   tag,
   tagName: String(tag).toUpperCase(),
   ownerDocument: doc,
   parentElement: null,
   children: [],
   dataset: {},
   style: {scale: '', width: '', height: '', transform: '', translate: ''},
   hidden: false,
   disabled: false,
   inert: false,
   title: '',
   scrollTop: 0,
   _text: '',
   classList: {
    add(...values) { values.forEach(v => { if (v) classes.add(v); }); },
    remove(...values) { values.forEach(v => classes.delete(v)); },
    toggle(k, force) { const on = force === undefined ? !classes.has(k) : !!force; if (on) classes.add(k); else classes.delete(k); return on; },
    contains: k => k === 'reduce-motion' ? true : classes.has(k)
   },
   append(...items) {
    for (const n of items) {
     if (!n) continue;
     if (typeof n === 'string') { this._text += n; continue; }
     if (n.tag === 'fragment') {
      for (const c of [...n.children]) this.append(c);
      continue;
     }
     if (n.parentElement) n.remove();
     n.parentElement = this;
     this.children.push(n);
    }
   },
   insertBefore(child, ref) {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    const idx = ref ? this.children.indexOf(ref) : -1;
    if (idx >= 0) this.children.splice(idx, 0, child);
    else this.children.push(child);
   },
   before(...items) {
    if (!this.parentElement) return;
    for (const n of items) this.parentElement.insertBefore(n, this);
   },
   after(...items) {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    const ref = idx >= 0 ? this.parentElement.children[idx + 1] || null : null;
    for (const n of items) this.parentElement.insertBefore(n, ref);
   },
   replaceChildren(...items) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this._text = '';
    this.append(...items);
   },
   remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter(c => c !== this);
    this.parentElement = null;
   },
   focus() { doc.activeElement = this; },
   click() {
    this.dispatchEvent(new Event('click', {bubbles: true, cancelable: true}));
    if (typeof this.onclick === 'function') this.onclick(new Event('click'));
   },
   setAttribute(k, v) { attrs.set(k, String(v)); },
   getAttribute: k => attrs.has(k) ? attrs.get(k) : null,
   removeAttribute(k) { attrs.delete(k); },
   hasAttribute: k => attrs.has(k),
   toggleAttribute(k, force) { const on = force === undefined ? !attrs.has(k) : !!force; if (on) attrs.set(k, ''); else attrs.delete(k); return on; },
   contains(n) { return this === n || this.children.some(c => c.contains?.(n)); },
   matches(s) {
    if (!s) return false;
    return s.split(',').some(sel => {
     sel = sel.trim();
     if (sel.startsWith('.')) return classes.has(sel.slice(1));
     if (sel.startsWith('[') && sel.endsWith(']')) return attrs.has(sel.slice(1, -1));
     return sel.toLowerCase() === String(tag).toLowerCase();
    });
   },
   closest(s) { return this.matches(s) ? this : this.parentElement?.closest?.(s) || null; },
   querySelector(s) {
    for (const c of this.children) {
     if (c.matches?.(s)) return c;
     const hit = c.querySelector?.(s);
     if (hit) return hit;
    }
    return null;
   },
   querySelectorAll(s) {
    const out = [];
    const walk = n => {
     for (const c of n.children || []) {
      if (c.matches?.(s)) out.push(c);
      walk(c);
     }
    };
    walk(this);
    return out;
   },
   offsetWidth: 430,
   offsetHeight: 240,
   clientWidth: 1000,
   clientHeight: 650,
   getAnimations: () => [],
   animate: () => ({finished: Promise.resolve(), cancel() {}}),
   getBoundingClientRect: () => ({left: 0, top: 0, right: 430, bottom: 240, width: 430, height: 240})
  });
  return node;
 }

 const root = element('section');
 root.id = 'operations-module-view';
 const button = element('button');
 button.dataset.programIcon = 'operations';
 const body = element('body');
 body.append(root, button);

 Object.assign(doc, {
  body,
  hidden: false,
  activeElement: null,
  defaultView: win,
  createElement: element,
  createDocumentFragment: () => element('fragment'),
  createElementNS: (_ns, tag) => element(tag),
  querySelector: () => null,
  getElementById: id => id === root.id ? root : button,
  elementFromPoint: () => root
 });

 function findButton(container, text) {
  return container.querySelectorAll('button').find(b => b.textContent.includes(text)) || null;
 }

 return {doc, win, root, button, findButton};
}

test('operations bind_server and manual sample preserve side drawer continuation instead of closing dead', async t => {
 const {setupOperations} = await import(opsUrl);
 const {doc, root, findButton} = createOperationsDom();

 let board = {
  revision: 1,
  projects: [{
   id: 'p1', name: '生产集群', x: 60, y: 40, server: '', bound: false, sample: null,
   widgets: [{id: 'w-srv', kind: 'server', title: '主机状态', pending: {id: 'attach'}}]
  }]
 };
 const servers = [{id: 'srv-1', name: '上海主机', user: 'ops', host: '10.0.0.1', port: 22, connected: false}];
 const actions = [];

 const view = setupOperations({current: root.id, register() {}}, doc, {
  async operationsSnapshot(input) {
   if (!input) return {ok: true, data: {at: 1798270000, quoted: 1798270000, maxBonus: 10, groups: []}};
   const req = input.request;
   actions.push(req.action);
   if (req.action === 'read') {
    if (req.revision === board.revision) return {ok: true, unchanged: true};
    return {ok: true, board: structuredClone(board)};
   }
   if (req.action === 'bind_server') {
    board = {
     revision: board.revision + 1,
     projects: [{
      ...board.projects[0],
      server: req.server,
      bound: !!req.server,
      widgets: [{id: 'w-srv', kind: 'server', title: '主机状态', pending: {id: 'sample'}}]
     }]
    };
    return {ok: true, board: structuredClone(board)};
   }
   if (req.action === 'sample') {
    board = {
     revision: board.revision + 1,
     projects: [{
      ...board.projects[0],
      sample: req.sample,
      widgets: [{id: 'w-srv', kind: 'server', title: '主机状态'}]
     }]
    };
    return {ok: true, board: structuredClone(board)};
   }
   throw Error('unexpected action: ' + req.action);
  },
  async serverDesk(req) {
   if (req.action === 'list') return {ok: true, servers};
   if (req.action === 'connect') return {ok: true, server: servers[0]};
   if (req.action === 'status') return {ok: true, sample: {at: Date.now(), cpu: 23.5, mem_used_pct: 48.2, disk_used_pct: 61.0}};
   throw Error('unexpected serverDesk: ' + req.action);
  }
 });
 t.after(() => view.close());
 await settle();

 // 1. Open server drawer via pending attach button on real canvas widget
 const openBtn = findButton(root.querySelector('.ops-world'), '选择服务器');
 assert.ok(openBtn, 'server pending attach button must render');
 openBtn.click();
 await settle();

 const panel = root.querySelector('.ops-inspector');
 assert.equal(panel.hidden, false, 'server drawer must open');
 const bindBtn = findButton(panel, '上海主机');
 assert.ok(bindBtn, 'available server profile button must render in drawer');

 // 2. Click profile to bind -> drawer MUST stay open and advance to bound server view with "采样一次"
 bindBtn.click();
 await settle();
 assert.equal(panel.hidden, false, 'bind_server must keep side drawer open and refresh to bound server state');
 const sampleBtn = findButton(panel, '采样一次');
 assert.ok(sampleBtn, 'after binding server, drawer must display 采样一次 continuation button');

 // 3. Click "采样一次" -> drawer MUST stay open and display the saved sample snapshot
 sampleBtn.click();
 await settle(6);
 assert.equal(panel.hidden, false, 'sample save must keep side drawer open to show fresh sample metrics');
 assert.match(panel.textContent, /CPU 23\.5%.*内存 48\.2%.*磁盘 61%/s, 'drawer must display newly saved CPU/memory/disk sample');
 assert.ok(actions.includes('bind_server') && actions.includes('sample'));
});

test('operations reload() after revision conflict keeps drawer alive so reopen reloads latest project', async t => {
 const {setupOperations} = await import(opsUrl);
 const {doc, root, findButton} = createOperationsDom();

 let board = {
  revision: 1,
  projects: [{
   id: 'p1', name: '旧项目名', x: 60, y: 40, server: 'srv-1', bound: true, sample: null,
   widgets: [{id: 'w-srv', kind: 'server', title: '主机状态', pending: {id: 'sample'}}]
  }]
 };
 const servers = [{id: 'srv-1', name: '北京主机', user: 'ops', host: '10.0.0.2', port: 22, connected: false}];
 let drifted = false;

 const view = setupOperations({current: root.id, register() {}}, doc, {
  async operationsSnapshot(input) {
   if (!input) return {ok: true, data: {at: 1798270000, quoted: 1798270000, maxBonus: 10, groups: []}};
   const req = input.request;
   if (req.action === 'read') {
    if (!drifted && req.revision === 1) {
     // External edit advanced board to revision 2 right when currentRevision checks
     drifted = true;
     board = {
      revision: 2,
      projects: [{...board.projects[0], name: '新项目名-rev2'}]
     };
     return {ok: true, board: structuredClone(board)};
    }
    if (req.revision === board.revision) return {ok: true, unchanged: true};
    return {ok: true, board: structuredClone(board)};
   }
   throw Error('unexpected action: ' + req.action);
  },
  async serverDesk(req) {
   if (req.action === 'list') return {ok: true, servers};
   throw Error('should not connect after revision drift: ' + req.action);
  }
 });
 t.after(() => view.close());
 await settle();

 findButton(root.querySelector('.ops-world'), '核对采样').click();
 await settle();

 const panel = root.querySelector('.ops-inspector');
 findButton(panel, '采样一次').click();
 await settle(6);

 const reopenBtn = findButton(panel, '重新核对项目');
 assert.ok(reopenBtn, 'revision drift during measure must offer 重新核对项目 button');

 // Clicking 重新核对项目 calls reload() -> refreshBoard(true) -> must keep drawer alive and reopen servers(latest)
 reopenBtn.click();
 await settle(6);
 assert.equal(panel.hidden, false, 'reload() from 重新核对项目 must not close the drawer dead');
 assert.match(panel.textContent, /新项目名-rev2/, 'drawer must reopen with latest revision project name');
});

test('operations save conflict keeps drawer open so error message remains readable while canvas refreshes', async t => {
 const {setupOperations} = await import(opsUrl);
 const {doc, root, findButton} = createOperationsDom();

 let board = {
  revision: 1,
  projects: [{
   id: 'p1', name: '冲突测试项目', x: 60, y: 40, server: '', bound: false, sample: null,
   widgets: [{id: 'w-srv', kind: 'server', title: '主机状态', pending: {id: 'attach'}}]
  }]
 };
 const servers = [{id: 'srv-1', name: '深圳主机', user: 'ops', host: '10.0.0.3', port: 22, connected: false}];

 const view = setupOperations({current: root.id, register() {}}, doc, {
  async operationsSnapshot(input) {
   if (!input) return {ok: true, data: {at: 1798270000, quoted: 1798270000, maxBonus: 10, groups: []}};
   const req = input.request;
   if (req.action === 'read') {
    if (req.revision === board.revision) return {ok: true, unchanged: true};
    return {ok: true, board: structuredClone(board)};
   }
   if (req.action === 'bind_server') {
    board = {revision: 2, projects: [{...board.projects[0], name: '冲突后新标题'}]};
    return {ok: false, error: '画布已更新，请重新核对'};
   }
   throw Error('unexpected action: ' + req.action);
  },
  async serverDesk(req) {
   if (req.action === 'list') return {ok: true, servers};
   throw Error('unexpected serverDesk: ' + req.action);
  }
 });
 t.after(() => view.close());
 await settle();

 findButton(root.querySelector('.ops-world'), '选择服务器').click();
 await settle();

 const panel = root.querySelector('.ops-inspector');
 findButton(panel, '深圳主机').click();
 await settle(6);

 assert.equal(panel.hidden, false, 'conflict refresh must not close drawer and erase conflict error');
 const alertBox = panel.querySelector('.ops-msg');
 assert.equal(alertBox.hidden, false, 'conflict error banner must remain visible');
 assert.match(alertBox.textContent, /画布已更新/, 'conflict error message must remain readable');
 assert.match(root.querySelector('.ops-world').textContent, /冲突后新标题/, 'background board must still refresh');
});

test('counterexample: inline inspect() inside world still hides and returns panel cleanly to root on re-render', async t => {
 const {setupOperations} = await import(opsUrl);
 const {doc, root, findButton} = createOperationsDom();

 let board = {
  revision: 1,
  projects: [{
   id: 'p1', name: '渠道项目', x: 60, y: 40, server: '', bound: false, sample: null,
   widgets: [
    {id: 'w-grp', kind: 'groups', title: '分组毛利'},
    {id: 'w-srv', kind: 'server', title: '主机状态', pending: {id: 'attach'}}
   ]
  }]
 };
 const snapshot = {
  at: 1798270000, quoted: 1798270000, maxBonus: 10,
  groups: [{name: '主力渠道', kind: 'text', cost: 0.2, rate: 0.5, base: 1, credits: 10, cache: 0, input: 100, output: 50, requests: 5, failures: 0, buckets: [1, 1, 1, 0, 0, 0, 0, 0], missing: [], drift: []}]
 };

 const view = setupOperations({current: root.id, register() {}}, doc, {
  async operationsSnapshot(input) {
   if (!input) return {ok: true, data: snapshot};
   const req = input.request;
   if (req.action === 'read') {
    if (req.revision === board.revision) return {ok: true, unchanged: true};
    return {ok: true, board: structuredClone(board)};
   }
   throw Error('unexpected action: ' + req.action);
  },
  async serverDesk(req) {
   if (req.action === 'list') return {ok: true, servers: []};
   throw Error('unexpected serverDesk: ' + req.action);
  }
 });
 t.after(() => view.close());
 await settle();

 const world = root.querySelector('.ops-world');
 const panel = root.querySelector('.ops-inspector');
 const groupCard = world.querySelector('.ops-group');
 assert.ok(groupCard, 'channel group card must render');

 // Open inline inspect() -> panel moves inside world with spatialCard marker and custom size
 groupCard.click();
 await settle();
 assert.equal(panel.hidden, false);
 assert.equal(world.contains(panel), true, 'inspect() must mount panel inline inside world');
 assert.equal(Object.hasOwn(panel.dataset, 'spatialCard'), true);
 panel.style.width = '540px';
 panel.style.height = '320px';

 // Trigger a forced board re-render via refresh button (load(true)) -> inline inspect MUST hide & reparent panel to root
 board = {revision: 2, projects: [{...board.projects[0], name: '渠道项目-v2'}]};
 const refreshBtn = world.querySelectorAll('button').find(b => b.getAttribute('aria-label') === '刷新本机快照');
 assert.ok(refreshBtn, 'project refresh button must exist');
 refreshBtn.click();
 await settle(6);

 assert.equal(panel.hidden, true, 'inline inspect panel inside world must close before world.replaceChildren');
 assert.equal(panel.parentElement === root, true, 'panel must be reparented safely back to root and not detached');
 assert.equal(panel.style.width, '');
 assert.equal(panel.style.height, '');
 assert.equal(Object.hasOwn(panel.dataset, 'spatialCard'), false);

 // Subsequent side drawer opens cleanly attached to root without leaked inline inspect styles
 findButton(world, '选择服务器').click();
 await settle();
 assert.equal(panel.hidden, false);
 assert.equal(panel.parentElement === root, true);
 assert.equal(panel.style.width, '');
 assert.equal(panel.style.height, '');
 assert.equal(Object.hasOwn(panel.dataset, 'spatialCard'), false);

 // Direct transition from inline inspect() to side drawer without closing inspect() first must also exit inline mode cleanly
 const groupCard2 = world.querySelector('.ops-group');
 groupCard2.click();
 await settle();
 assert.equal(world.contains(panel), true);
 panel.style.width = '510px';
 panel.style.height = '290px';
 findButton(world, '选择服务器').click();
 await settle();
 assert.equal(panel.hidden, false);
 assert.equal(panel.parentElement === root, true, 'direct switch from inline inspect() to side drawer must reparent panel to root');
 assert.equal(panel.style.width, '', 'direct switch must clear inline inspect width');
 assert.equal(panel.style.height, '', 'direct switch must clear inline inspect height');
 assert.equal(Object.hasOwn(panel.dataset, 'spatialCard'), false, 'direct switch must clear spatialCard marker');
});
