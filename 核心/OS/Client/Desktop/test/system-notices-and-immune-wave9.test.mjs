import {test} from 'node:test';
import assert from 'node:assert/strict';

const noticesUrl = new URL('../ui/system-notices.mjs', import.meta.url).href;
const immuneUrl = new URL('../ui/runtime-immune.mjs', import.meta.url).href;
const healthUrl = new URL('../../../../../中枢/AIDEBUG/runtime-health.mjs', import.meta.url).href;
const recordsUrl = new URL('../../../../../中枢/AIDEBUG/system-error-records.mjs', import.meta.url).href;

const settle = () => new Promise(r => setImmediate(r));

function installNoticeDom(t) {
 const ids = new Map();
 const docListeners = new Map();
 const winListeners = new Map();

 function makeClassList(el) {
  const set = new Set();
  return {
   _set: set,
   add(...xs) { for (const x of xs) if (x) set.add(x); },
   remove(...xs) { for (const x of xs) set.delete(x); },
   contains: x => set.has(x),
   toggle(x, force) {
    const on = force === undefined ? !set.has(x) : !!force;
    if (on) set.add(x); else set.delete(x);
    return on;
   }
  };
 }

 function createEl(tag) {
  const listeners = new Map(), attrs = new Map(), styles = new Map();
  const el = {
   tagName: String(tag).toUpperCase(),
   get nodeName() { return this.tagName; },
   nodeType: tag === '#text' ? 3 : 1,
   get data() { return this._text; },
   set data(v) { this._text = String(v ?? ''); },
   get attributes() { return [...attrs.entries()].map(([name, value]) => ({name, value})); },
   get childNodes() { return this.children; },
   get firstChild() { return this.children[0] || null; },
   get lastChild() { return this.children.at(-1) || null; },
   get ownerDocument() { return doc; },
   parentElement: null,
   children: [],
   hidden: false,
   disabled: false,
   open: false,
   title: '',
   _id: '',
   _text: '',
   _innerHTML: '',
   dataset: new Proxy({}, {
    get(o, k) { return o[k]; },
    set(o, k, v) { o[k] = String(v); return true; },
    deleteProperty(o, k) { delete o[k]; return true; }
   }),
   style: new Proxy({}, {
    get(_, k) {
     if (k === 'setProperty') return (p, v) => styles.set(p, String(v));
     if (k === 'getPropertyValue') return p => styles.get(p) || '';
     if (k === 'removeProperty') return p => styles.delete(p);
     return styles.get(k) || '';
    },
    set(_, k, v) { styles.set(k, String(v)); return true; }
   }),
   get id() { return this._id; },
   set id(v) {
    if (this._id && ids.get(this._id) === this) ids.delete(this._id);
    this._id = String(v);
    if (this._id) ids.set(this._id, this);
   },
   get className() { return [...this.classList._set].join(' '); },
   set className(v) {
    this.classList._set.clear();
    for (const p of String(v || '').split(/\s+/).filter(Boolean)) this.classList._set.add(p);
   },
   get textContent() {
    if (this.children.length) return this._text + this.children.map(c => c.textContent).join('');
    return this._text;
   },
   set textContent(v) { this.children = []; this._text = String(v ?? ''); },
   get innerHTML() { return this._innerHTML; },
   set innerHTML(v) { this._innerHTML = String(v ?? ''); },
   get isConnected() { return true; },
   addEventListener(type, fn) {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
   },
   removeEventListener(type, fn) {
    const a = listeners.get(type);
    if (a) listeners.set(type, a.filter(x => x !== fn));
   },
   dispatchEvent(ev) {
    for (const fn of [...(listeners.get(ev.type) || [])]) fn.call(this, ev);
    return true;
   },
   append(...xs) {
    for (const x of xs) {
     if (!x) continue;
     if (typeof x === 'string') { this._text += x; continue; }
     if (x.tagName === '#FRAG') {
      for (const c of [...x.children]) this.append(c);
      if (x._text) this._text += x._text;
      continue;
     }
     if (x.parentElement) x.remove();
     x.parentElement = this;
     this.children.push(x);
    }
   },
   appendChild(x) { this.append(x); return x; },
   insertBefore(child, ref) {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    const idx = ref ? this.children.indexOf(ref) : -1;
    if (idx >= 0) this.children.splice(idx, 0, child);
    else this.children.push(child);
   },
   replaceChildren(...xs) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this.append(...xs);
   },
   remove() {
    if (this.parentElement) {
     this.parentElement.children = this.parentElement.children.filter(c => c !== this);
     this.parentElement = null;
    }
   },
   replaceWith(next) {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) { next.parentElement = this.parentElement; this.parentElement.children[idx] = next; this.parentElement = null; }
   },
   setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'id') this.id = v; },
   getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
   removeAttribute(k) { attrs.delete(k); },
   hasAttribute(k) { return attrs.has(k); },
   querySelector(sel) {
    const walk = root => {
     for (const c of root.children) {
      if (sel.startsWith('.') && c.classList.contains(sel.slice(1))) return c;
      if (sel.startsWith('#') && c.id === sel.slice(1)) return c;
      if (c.tagName === sel.toUpperCase()) return c;
      const found = walk(c);
      if (found) return found;
     }
     return null;
    };
    return walk(this);
   },
   matches() { return false; },
   contains(target) { return target === this || this.children.some(c => c.contains?.(target)); },
   closest() { return null; },
   focus() {},
   scrollIntoView() {},
   showPopover() {},
   hidePopover() {},
   getBoundingClientRect() { return {left: 800, right: 1260, top: 8, bottom: 44, width: 460, height: 36, toJSON() { return {left: 800, top: 8, width: 460, height: 36}; }}; },
   getAnimations() { return []; },
   animate() { return {finished: Promise.resolve(), cancel() {}}; }
  };
  el.classList = makeClassList(el);
  return el;
 }

 const body = createEl('body');
 const doc = {
  body,
  get defaultView() { return win; },
  documentElement: createEl('html'),
  createElement: createEl,
  createElementNS: (_ns, tag) => createEl(tag),
  createTextNode: text => { const n = createEl('#text'); n._text = String(text ?? ''); return n; },
  createDocumentFragment: () => createEl('#frag'),
  getElementById: id => ids.get(id) || null,
  getSelection: () => null,
  addEventListener(type, fn) { if (!docListeners.has(type)) docListeners.set(type, []); docListeners.get(type).push(fn); },
  removeEventListener(type, fn) { const a = docListeners.get(type); if (a) docListeners.set(type, a.filter(x => x !== fn)); }
 };
 const win = {
  innerWidth: 1280,
  innerHeight: 800,
  addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); },
  removeEventListener(type, fn) { const a = winListeners.get(type); if (a) winListeners.set(type, a.filter(x => x !== fn)); },
  matchMedia: () => ({matches: true})
 };

 // Pre-create required DOM anchors for setupSystemNotices
 for (const id of ['status-anchor', 'system-slot', 'system-bubble', 'system-popover']) {
  const n = createEl('div'); n.id = id;
  if (id === 'system-slot' || id === 'system-popover') n.hidden = true;
  body.append(n);
 }

 const saved = new Map();
 const globals = {
  document: doc,
  window: win,
  getComputedStyle: () => ({opacity: '1', getPropertyValue: () => '0'}),
  matchMedia: win.matchMedia
 };
 for (const [k, v] of Object.entries(globals)) {
  saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  Object.defineProperty(globalThis, k, {configurable: true, writable: true, value: v});
 }
 t.after(() => {
  for (const [k, desc] of saved) {
   if (desc) Object.defineProperty(globalThis, k, desc);
   else delete globalThis[k];
  }
 });
 return {doc, win, ids};
}

test('system-notices local reportLocal notices survive session switch, markRead, single dismiss, and clearAll without leaking to remote IPC', async t => {
 const env = installNoticeDom(t);
 const {setupSystemNotices} = await import(noticesUrl);
 const remoteLoads = [], remoteReads = [], remoteDismisses = [];
 const remoteDocs = new Map([
  ['remote-1', {id: 'remote-1', kind: 'system', title: '远端告警', read: false, at: '2026-12-26T00:00:00Z'}]
 ]);

 const api = setupSystemNotices({
  async load(doc) {
   remoteLoads.push(doc.id);
   if (!remoteDocs.has(doc.id)) throw Error('remote notice not found: ' + doc.id);
   return {document: remoteDocs.get(doc.id), content: '远端正文内容'};
  },
  async markRead(id) {
   remoteReads.push(id);
   if (!remoteDocs.has(id)) return false;
   remoteDocs.get(id).read = true;
   return true;
  },
  async dismiss(id) {
   remoteDismisses.push(id);
   if (!remoteDocs.has(id)) return false;
   remoteDocs.delete(id);
   api.paint('session-A', [...remoteDocs.values()]);
   return true;
  }
 });
 try {
 api.paint('session-A', [...remoteDocs.values()]);
 const localId = api.report({
  id: 'local-immune-1',
  headline: '运行区本地告警',
  reason: '本地隔离原因',
  message: '本地堆栈详细信息',
  action: '请核对本地环境'
 });

 // 1. Round-trip session A -> B -> A -> local notice content must still load cleanly without calling remote load().
 api.paint('session-B', [...remoteDocs.values()]);
 api.paint('session-A', [...remoteDocs.values()]);
 api.show(localId);
 await settle();
 await settle();
 const list = env.ids.get('system-popover').querySelector('.system-list');
 const localNode = list.children.find(n => n.dataset.noticeId === localId);
 assert.ok(localNode, 'local notice must remain present after A -> B -> A session round-trip');
 assert.equal(remoteLoads.includes(localId), false, 'local notice must never call remote load() after scope switch');
 assert.match(localNode.querySelector('.system-content').textContent, /本地堆栈详细信息/, 'local notice body must render after session round-trip');

 // 2. Clicking "知道了" on a local notice marks it read locally without calling remote markRead().
 const readBtn = localNode.querySelector('.system-actions').children[1];
 assert.equal(readBtn.disabled, false, 'loaded local notice read button must be enabled');
 await readBtn.onclick();
 await settle();
 assert.equal(remoteReads.includes(localId), false, 'local markRead must not invoke remote IPC');
 assert.equal(localNode.classList.contains('unread'), false, 'local notice must flip to read state');
 // Re-painting from remote in session-A must preserve the local notice read=true state.
 api.paint('session-A', [...remoteDocs.values()]);
 await settle();
 assert.equal(localNode.classList.contains('unread'), false, 'local read state must persist across remote repaints');

 // 3. Single dismiss button removes local notice immediately without calling remote dismiss().
 const dismissBtn = localNode.querySelector('.system-dismiss');
 await dismissBtn.onclick({preventDefault() {}, stopPropagation() {}});
 await settle();
 assert.equal(remoteDismisses.includes(localId), false, 'local dismiss must not invoke remote IPC');
 assert.equal(list.children.some(n => n.dataset.noticeId === localId), false, 'dismissed local notice must be removed from DOM and localNotices');

 // 4. Clear-all removes BOTH a newly added local notice AND remote notice (counterexample: remote still calls remote dismiss).
 const localId2 = api.report({id: 'local-immune-2', headline: '第二条本地告警', message: '本地详情2'});
 api.show(localId2);
 await settle();
 const clearBtn = env.ids.get('system-popover').querySelector('.system-clear');
 await clearBtn.onclick();
 await settle();
 assert.equal(remoteDismisses.includes(localId2), false, 'clear-all must not send local ID to remote dismiss');
 assert.deepEqual(remoteDismisses, ['remote-1'], 'clear-all must still dismiss genuine remote notices');
 assert.equal(list.children.length, 0, 'all notices must be cleared');
 } finally {
  api.dispose();
 }
});

test('runtime-immune classifyNotice anchors HTTP status codes so CSS/dimensions/line numbers are not misclassified as model API errors', async () => {
 const {classifyNotice} = await import(immuneUrl);

 // False-positive cases that must NOT match "运行区 · 模型与 API"
 const cssOverflow = classifyNotice({title: '布局异常', text: 'Canvas layout width 512px exceeded 403px container'});
 assert.notEqual(cssOverflow.source, '运行区 · 模型与 API', `512px/403px must not classify as model API error: ${JSON.stringify(cssOverflow)}`);

 const sessionLine = classifyNotice({title: '会话渲染提醒', text: '工作区会话列表第 500 条渲染未成功'});
 assert.equal(sessionLine.source, '运行区 · 工作区与会话', `line 500 in workspace error must route to workspace, got ${sessionLine.source}`);

 const frameTiming = classifyNotice({title: '性能提示', text: '键盘输入长帧耗时 520ms 出现卡顿'});
 assert.equal(frameTiming.source, '运行区 · 性能与帧率感知', `520ms frame jank must route to perf advisory, got ${frameTiming.source}`);

 // Counterexamples: genuine HTTP status codes & model API errors MUST still classify as "运行区 · 模型与 API"
 for (const sample of [
  'HTTP 502 Bad Gateway',
  'HTTP 503',
  'HTTP 429',
  '模型 401',
  '模型服务拒绝访问（403）',
  '状态码：512 套餐到期',
  'status=429 too many requests',
  'HTTP/1.1 500 Internal Server Error',
  'invalid api key provided'
 ]) {
  const info = classifyNotice({title: '请求失败', text: sample});
  assert.equal(info.source, '运行区 · 模型与 API', `genuine API error must still match model API: ${sample} -> ${info.source}`);
 }

 // Coordinator baseline.json classify counterexamples (non-API errors must never route to model API)
 const pxOverflow = classifyNotice({text: '500px overflow'});
 assert.notEqual(pxOverflow.source, '运行区 · 模型与 API');
 const frameDrop = classifyNotice({text: 'frame drop 520ms'});
 assert.equal(frameDrop.source, '运行区 · 性能与帧率感知');
 const wsLine = classifyNotice({text: 'workspace line 500'});
 assert.equal(wsLine.source, '运行区 · 工作区与会话');
 const dbLock = classifyNotice({text: '504ms database is locked'});
 assert.equal(dbLock.source, '运行区 · 数据存储', `database lock must route to storage, not model API: ${dbLock.source}`);
});

test('runtime-immune unhandledrejection suppresses pure cancellation while preserving compound cancel+failure alerts', async () => {
 const {setupRuntimeImmune} = await import(immuneUrl);

 async function dispatchRejection(reason) {
  const winListeners = new Map(), docListeners = new Map();
  const body = {dataset: {view: 'home'}, attributes: []};
  const doc = {
   body,
   hidden: true,
   addEventListener(type, fn) { if (!docListeners.has(type)) docListeners.set(type, []); docListeners.get(type).push(fn); },
   removeEventListener(type, fn) { const a = docListeners.get(type); if (a) docListeners.set(type, a.filter(x => x !== fn)); }
  };
  const win = {
   document: doc,
   performance: {now: () => 100},
   requestAnimationFrame: () => 0,
   cancelAnimationFrame: () => {},
   addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); },
   removeEventListener(type, fn) { const a = winListeners.get(type); if (a) winListeners.set(type, a.filter(x => x !== fn)); }
  };
  const alerts = [];
  const immune = setupRuntimeImmune({win, onAlert: info => alerts.push(info)});
  try {
   for (const fn of [...(winListeners.get('unhandledrejection') || [])]) fn({reason});
   return alerts;
  } finally {
   immune.close();
  }
 }

 // Pure cancellations MUST stay silent (emitted: false)
 for (const pure of [
  Object.assign(new Error('operation was aborted'), {name: 'AbortError'}),
  Object.assign(new Error('This operation was aborted'), {name: 'AbortError'}),
  Object.assign(new Error('The operation was aborted.'), {name: 'AbortError'}),
  Object.assign(new Error('signal is aborted without reason'), {name: 'AbortError'}),
  Object.assign(new Error('The user aborted a request.'), {name: 'AbortError'}),
  new Error('已取消'),
  new Error('操作已取消。'),
  new Error('request cancelled'),
 ]) {
  const alerts = await dispatchRejection(pure);
  assert.equal(alerts.length, 0, `pure cancellation must stay silent: ${pure.name}: ${pure.message}`);
 }

 // Compound cancel + real failure (including name=AbortError with concrete error causes) MUST alert (emitted: true)
 for (const realFailure of [
  new Error('保存已取消，回滚失败，数据库写入异常'),
  new Error('request cancelled, rollback failed: database is locked'),
  Object.assign(new Error('request cancelled, rollback failed: database is locked'), {name: 'AbortError'}),
  new Error('保存失败，数据库写入异常'),
  Object.assign(new Error('aborted after rollback failed: database is locked'), {name: 'AbortError'}),
  Object.assign(new Error('request aborted: disk full'), {name: 'AbortError'}),
  Object.assign(new Error('operation aborted: write error ENOSPC'), {name: 'AbortError'}),
  Object.assign(new Error('fetch aborted because of a network error'), {name: 'AbortError'}),
  Object.assign(new Error('cancelled: upstream HTTP 502 Bad Gateway'), {name: 'AbortError'}),
  Object.assign(new Error('request aborted: upstream HTTP 503'), {name: 'AbortError'}),
  new Error('cancelled: upstream HTTP 502 Bad Gateway'),
  new Error('request cancelled: rejected by provider'),
 ]) {
  const alerts = await dispatchRejection(realFailure);
  assert.equal(alerts.length, 1, `real failure must emit alert instead of being swallowed as pure cancel: ${realFailure.name}: ${realFailure.message}`);
  assert.ok(alerts[0].level >= 5, `real failure alert must stay at error/critical severity, got ${alerts[0].severity}`);
 }
});

test('runtime-health scrubText extracts Chinese 状态码 and attributeErrorNode avoids unanchored substring false positives', async () => {
 const {scrubText, attributeErrorNode} = await import(healthUrl);

 // 1. Chinese "状态码：502" capture group [2] must be extracted instead of falling back to "上游网页响应".
 const zhHtml = '状态码：502 <!DOCTYPE html><html><head><title>Bad Gateway</title></head><body>err</body></html>';
 assert.equal(scrubText(zhHtml), 'HTTP 502（Bad Gateway）');

 const zhHtmlColon = '状态码:512 <!DOCTYPE html><html><head><title>套餐异常</title></head></html>';
 assert.equal(scrubText(zhHtmlColon), 'HTTP 512（套餐异常）');

 // 2. Unanchored English words ("keyboard", "viewModel", "rapid", "512px") must NOT misroute to api.models.
 assert.equal(attributeErrorNode('desktop-shell keyboard keydown handler failed').nodeId, 'desktop.shell');
 assert.equal(attributeErrorNode('settings viewModel width 512px layout failed').nodeId, 'settings.main');
 assert.equal(attributeErrorNode('rapid disk write lock failed after 504ms').nodeId, 'core.storage');

 // 3. Counterexamples: genuine API/model/status errors MUST still route to api.models.
 for (const sample of [
  'API request failed with HTTP 503',
  'invalid api_key for provider',
  'model gpt-5 unavailable',
  '状态码：512 上游拒绝',
  'HTTP 429 rate limit exceeded',
  '模型列表获取失败：HTTP 401'
 ]) {
  assert.equal(attributeErrorNode(sample).nodeId, 'api.models', `genuine model error must route to api.models: ${sample}`);
 }
});

test('system-error-records preserves account category while coercing unknown categories to other', async () => {
 const {systemErrorRecords} = await import(recordsUrl);
 assert.deepEqual(
  systemErrorRecords({
   items: [
    {read: false, category: 'account'},
    {read: true, category: 'model'},
    {read: false, category: 'private-secret-category'}
   ]
  }),
  [
   {read: false, category: 'account'},
   {read: true, category: 'model'},
   {read: false, category: 'other'}
  ]
 );
});
