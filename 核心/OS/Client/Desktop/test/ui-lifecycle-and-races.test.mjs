import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';

// Lightweight DOM harness for UI lifecycle & race regression tests.
function makeDom() {
  const byId = new Map();
  let nextTimer = 1;
  const timers = new Map();
  const intervals = new Map();

  class FakeElement extends EventTarget {
    constructor(tag) {
      super();
      this.tagName = String(tag || 'DIV').toUpperCase();
      this.nodeType = 1;
      this.nodeName = this.tagName;
      this.dataset = {};
      this.style = { setProperty() {}, removeProperty() {} };
      this.children = [];
      this.hidden = false;
      this.disabled = false;
      this.textContent = '';
      this._innerHTML = '';
      this.attributes = new Map();
      this._id = '';
      this._classes = new Set();
      this.classList = {
        add: (...c) => c.forEach((x) => this._classes.add(x)),
        remove: (...c) => c.forEach((x) => this._classes.delete(x)),
        contains: (c) => this._classes.has(c),
        toggle: (c, f) => (f === undefined ? (this._classes.has(c) ? this._classes.delete(c) : this._classes.add(c)) : f ? this._classes.add(c) : this._classes.delete(c)),
      };
      this.offsetWidth = 100;
      this.offsetHeight = 40;
      this.scrollTop = 0;
      this.parentNode = null;
      this.parentElement = null;
      this.ownerDocument = doc;
    }
    get childNodes() { return this.children; }
    get firstChild() { return this.children[0] || null; }
    get lastChild() { return this.children[this.children.length - 1] || null; }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(v) {
      this._innerHTML = String(v || '');
      this.children = [];
      for (const m of this._innerHTML.matchAll(/<([a-z0-9-]+)\b[^>]*class="([^"]+)"[^>]*>([^<]*)/gi)) {
        const child = new FakeElement(m[1]);
        child.className = m[2];
        child.textContent = m[3];
        this.append(child);
      }
    }
    get id() { return this._id; }
    set id(v) {
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      this._id = String(v || '');
      if (this._id) byId.set(this._id, this);
    }
    get className() { return [...this._classes].join(' '); }
    set className(v) { this._classes = new Set(String(v || '').split(/\s+/).filter(Boolean)); }
    get childElementCount() { return this.children.length; }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        if (n.nodeType === 11) { this.append(...n.children); n.children = []; continue; }
        n.parentNode = this;
        n.parentElement = this;
        this.children.push(n);
      }
    }
    appendChild(n) { this.append(n); return n; }
    prepend(...nodes) {
      for (const n of nodes.reverse()) {
        if (!n || typeof n === 'string') continue;
        n.parentNode = this;
        n.parentElement = this;
        this.children.unshift(n);
      }
    }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter((x) => x !== this);
        this.parentNode = null;
        this.parentElement = null;
      }
    }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    removeAttribute(k) { this.attributes.delete(k); }
    hasAttribute(k) { return this.attributes.has(k); }
    contains(target) {
      let cur = target;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    focus() {}
    click() { this.dispatchEvent(new Event('click')); this.onclick?.(); }
    getBoundingClientRect() { return { left: 0, top: 0, right: 400, bottom: 300, width: 400, height: 300 }; }
    querySelector(sel) {
      const cls = sel.startsWith('.') ? sel.slice(1) : null;
      const walk = (n) => {
        for (const c of n.children) {
          if (cls && c.classList.contains(cls)) return c;
          if (!cls && c.tagName === sel.toUpperCase()) return c;
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(this);
    }
    querySelectorAll(sel) {
      const cls = sel.startsWith('.') ? sel.slice(1) : null;
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (cls && c.classList?.contains(cls)) out.push(c);
          else if (!cls && c.tagName === sel.toUpperCase()) out.push(c);
          if (c.children) walk(c);
        }
      };
      walk(this);
      return out;
    }
    closest() { return null; }
  }

  const win = Object.assign(new EventTarget(), {
    innerWidth: 1280,
    innerHeight: 800,
    CustomEvent,
    Event,
    matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame: (cb) => {
      const id = nextTimer++;
      timers.set(id, { cb, raf: true });
      return id;
    },
    cancelAnimationFrame: (id) => { timers.delete(id); },
    setTimeout: (cb, ms) => {
      const id = nextTimer++;
      timers.set(id, { cb, ms });
      return id;
    },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: (cb, ms) => {
      const id = nextTimer++;
      intervals.set(id, { cb, ms });
      return id;
    },
    clearInterval: (id) => { intervals.delete(id); },
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    localStorage: { getItem: () => null, setItem() {} },
  });

  const doc = Object.assign(new EventTarget(), {
    defaultView: win,
    hidden: false,
    documentElement: null,
    body: null,
    createElement: (tag) => new FakeElement(tag),
    createDocumentFragment: () => {
      const frag = new FakeElement('#fragment');
      frag.nodeType = 11;
      return frag;
    },
    createTextNode: (t) => ({ nodeType: 3, nodeName: '#text', data: String(t), textContent: String(t), childNodes: [], remove() {} }),
    getElementById: (id) => byId.get(id) || null,
    querySelector: (sel) => (sel.startsWith('#') ? byId.get(sel.slice(1)) || null : null),
  });
  doc.documentElement = new FakeElement('html');
  doc.body = new FakeElement('body');
  doc.documentElement.append(doc.body);

  return { doc, win, byId, timers, intervals, FakeElement };
}

test('subconscious closeDiary/openDiary race never wedges closing or leaves dismissed diary stuck open', async () => {
  const { doc, win, timers } = makeDom();
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = win;
  try {
    const ids = ['status-rail', 'diary-orb', 'diary-ball', 'diary-current', 'diary-pop', 'diary-pop-title', 'diary-pop-meta', 'diary-pop-body', 'diary-pop-close'];
    for (const id of ids) {
      const node = doc.createElement('div');
      node.id = id;
      doc.body.append(node);
    }
    const { setupSubconscious } = await import('../ui/subconscious.mjs');
    let resolveDone;
    const api = {
      diary: async (req) => {
        if (req.action === 'read') return { ok: true, diary: { id: 42, title: '今日记', content: '内容' } };
        if (req.action === 'done') return new Promise((res) => { resolveDone = () => res({ ok: true }); });
        return { ok: true };
      },
    };
    const sub = setupSubconscious(api, { check: (r) => r, notice: () => {} });
    try {
      sub.update({ session_id: 's1', subconscious: { diary: { id: 42, title: '今日记' } } });
      const diaryBall = doc.getElementById('diary-ball');
      const diaryOrb = doc.getElementById('diary-orb');
      const pop = doc.getElementById('diary-pop');
      const popClose = doc.getElementById('diary-pop-close');

      // 1) Open diary
      diaryBall.click();
      await setImmediate();
      assert.equal(pop.hidden, false);

      // 2) Close diary -> `done` IPC is now in-flight (`closing !== null`)
      popClose.click();
      await setImmediate();
      assert.equal(pop.hidden, true);
      assert.equal(typeof resolveDone, 'function');

      // 3) Click diaryBall while `done` is still in flight -> must NOT wedge `closing` or reopen
      diaryBall.click();
      await setImmediate();
      assert.equal(pop.hidden, true);

      // 4) Resolve `done` and feed snapshot with `diary: null`
      resolveDone();
      await setImmediate();
      for (const [id, entry] of [...timers]) {
        timers.delete(id);
        entry.cb();
      }
      sub.update({ session_id: 's1', subconscious: { diary: null } });
      assert.equal(pop.hidden, true);
      assert.equal(diaryOrb.hidden, true, 'dismissed diary orb must hide cleanly');
    } finally {
      sub.close();
    }
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('shell-workspace reports terminalInput resolved errors, resumes polling on visibility restore, and clears timer on session exit', async () => {
  const { doc, win, intervals } = makeDom();
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = doc;
  globalThis.window = win;
  try {
    const root = doc.createElement('section');
    doc.body.append(root);
    let termSessions = [{ session_id: 7, generation: 1, tty: true, background: false, running: true, state: 'running', command: 'bash' }];
    let inputReply = { ok: false, error: 'denied-by-host' };
    let pollCalls = 0;

    const api = {
      terminals: async () => {
        pollCalls++;
        return { ok: true, sessions: termSessions };
      },
      terminalInput: async () => inputReply,
      terminalRead: async () => ({ ok: true, data: '', offset: 0 }),
    };
    const { setupShellWorkspace } = await import('../ui/shell-workspace.mjs');
    const sw = setupShellWorkspace(root, api, { doc });
    try {
      const snapshot = { core_epoch: 1, session_id: 'sess-1', roles: [{ role: 'matrix', id: 'agent-1', generation: 1 }] };
      sw.update({ snapshot, operations: [{ tool: 'terminal', state: 'running', tty: true }], active: true });
      await setImmediate();
      assert.equal(intervals.size, 1, 'active session should start poll interval');

      // 1) Click Stop -> host returns resolved {ok: false, error} -> ptyError must display error!
      const stopBtns = root.querySelectorAll('.sw-danger');
      const stopBtn = stopBtns.at(-1);
      const errEl = root.querySelectorAll('.sw-error').at(-1);
      assert.ok(stopBtn && errEl);
      stopBtn.click();
      await setImmediate();
      assert.equal(errEl.hidden, false, 'host {ok:false} error must be shown');
      assert.match(errEl.textContent, /denied-by-host/);

      // Core nested {ok: true, result: {ok: false, error: {message}}} must also surface!
      inputReply = { ok: true, result: { ok: false, error: { message: 'view_disconnected' } } };
      stopBtn.click();
      await setImmediate();
      assert.equal(errEl.hidden, false);
      assert.match(errEl.textContent, /view_disconnected/);

      // 2) Hide document -> poll interval clears; unhide document -> poll interval & pollSessions resume!
      doc.hidden = true;
      doc.dispatchEvent(new Event('visibilitychange'));
      assert.equal(intervals.size, 0, 'hidden document must clear poll interval');
      const pollsBeforeRestore = pollCalls;
      doc.hidden = false;
      doc.dispatchEvent(new Event('visibilitychange'));
      assert.equal(intervals.size, 1, 'restoring visibility must restart poll interval');
      assert.ok(pollCalls >= pollsBeforeRestore, 'restoring visibility should allow polling');

      // 3) Session exits -> applySessions clears poll interval immediately without waiting for update()!
      termSessions = [{ session_id: 7, generation: 1, tty: true, background: false, state: 'exited', exit_code: 0, cmd: 'bash' }];
      sw.update({ snapshot, operations: [{ tool: 'terminal', state: 'completed', tty: true }], active: false });
      await new Promise((r) => setTimeout(r, 720));
      for (const entry of [...intervals.values()]) entry.cb();
      await setImmediate();
      assert.equal(intervals.size, 0, 'exited session must clear poll interval inside applySessions');
    } finally {
      sw.close();
    }
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('program-agent-overlay setupProgramWorkOverlay bounds acknowledge retries and setupProgramOverlay removes chat-retry on close', async () => {
  const { doc, win } = makeDom();
  win.innerWidth = 300;
  win.innerHeight = 200;
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevSetTimeout = globalThis.setTimeout;
  const prevClearTimeout = globalThis.clearTimeout;
  const scheduled = new Map();
  let tid = 1;
  let totalScheduled = 0;
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.setTimeout = (cb, ms) => {
    totalScheduled++;
    const id = tid++;
    scheduled.set(id, { cb, ms });
    return id;
  };
  globalThis.clearTimeout = (id) => { scheduled.delete(id); };
  try {
    let onFrameCb = null;
    let onVisCb = null;
    const paintedCalls = [];
    const api = {
      onFrame: (cb) => { onFrameCb = cb; return () => {}; },
      onVisibility: (cb) => { onVisCb = cb; return () => {}; },
      painted: async (rev, meta) => { paintedCalls.push({ rev, meta }); },
      read: async () => ({ ok: true }),
    };
    const { setupProgramWorkOverlay } = await import('../ui/program-agent-overlay.mjs');
    setupProgramWorkOverlay(api, doc);
    assert.equal(typeof onFrameCb, 'function');

    // Feed a frame whose surfaceWidth disagrees by >1.5px -> must stop spinning within MAX_ACK_ATTEMPTS and converge!
    onFrameCb({ frame_revision: 5, surfaceWidth: 310, surfaceHeight: 200, work: { active: false, operations: [] } });
    let safety = 0;
    while (scheduled.size > 0 && safety < 100) {
      safety++;
      for (const [id, item] of [...scheduled]) {
        scheduled.delete(id);
        item.cb();
      }
    }
    assert.ok(totalScheduled <= 31, `acknowledge must be bounded (scheduled ${totalScheduled})`);
    assert.equal(scheduled.size, 0, 'no infinite polling timer should remain');
    assert.equal(doc.body.dataset.frameReady, 'true', 'work overlay must converge to frameReady=true');
    assert.equal(paintedCalls.length, 1);

    win.dispatchEvent(new Event('beforeunload'));
    // Also verify source static contract for setupProgramOverlay removing aieyra:chat-retry on close
    const fs = await import('node:fs/promises');
    const src = await fs.readFile(new URL('../ui/program-agent-overlay.mjs', import.meta.url), 'utf8');
    assert.match(src, /doc\.addEventListener\('aieyra:chat-retry',retry\)/);
    assert.match(src, /doc\.removeEventListener\('aieyra:chat-retry',retry\)/);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.setTimeout = prevSetTimeout;
    globalThis.clearTimeout = prevClearTimeout;
  }
});

test('look.mjs cssUrlValue escapes quotes/backslashes and rejects control characters; program views dispose glass selects', async () => {
  const { cssUrlValue } = await import('../../../Program/settings/look.mjs');
  assert.equal(cssUrlValue(''), '');
  assert.equal(cssUrlValue('https://example.test/bg.png'), 'url("https://example.test/bg.png")');
  assert.equal(
    cssUrlValue('https://example.test/a"b\\c.png'),
    'url("https://example.test/a\\"b\\\\c.png")',
    'quotes and backslashes must be CSS-escaped inside url(...)'
  );
  assert.equal(cssUrlValue('https://example.test/x\nbackground:red'), '', 'newlines must be rejected');
  assert.equal(cssUrlValue('https://example.test/x\0y'), '', 'NUL bytes must be rejected');

  const fs = await import('node:fs/promises');
  for (const rel of [
    '../../../Program/settings/settings-controller.mjs',
    '../../../Program/contacts/contacts.mjs',
    '../../../Program/os/computer.mjs',
  ]) {
    const src = await fs.readFile(new URL(rel, import.meta.url), 'utf8');
    assert.match(src, /const disposeSelects\s*=\s*setupGlassSelects\(/, `${rel} must capture setupGlassSelects disposer`);
    assert.match(src, /disposeSelects\?\.\(\)/, `${rel} must invoke disposeSelects?.() on teardown`);
  }
});

test('ask-user createDecisionSession reconciles failed and in-flight batches against Core snapshots without permanently locking modal', async () => {
  const { createDecisionSession } = await import('../ui/ask-user.mjs');
  const store = new Map();
  const storage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
  let rejectPending = null;
  let askCalls = [];
  const api = {
    askReply: async payload => {
      askCalls.push(payload);
      if (payload.id === 'q1' && askCalls.length === 1) throw new Error('network timeout');
      if (payload.id === 'q1-flight') return new Promise((_, rej) => { rejectPending = rej; });
      return { ok: true };
    },
    humanReply: async () => ({ ok: true }),
  };
  let lastFrame = null;
  const session = createDecisionSession(api, {
    check: v => v,
    storage,
    decoupled: true,
    onFrame: frame => { lastFrame = frame; },
  });
  const snap = asks => ({ core_epoch: 1, session_id: 's1', ask_requests: asks, roles: [] });
  const q1 = { id: 'q1', state: 'pending', title: 'First?', options: [{ label: 'Yes' }] };
  const q2 = { id: 'q2', state: 'pending', title: 'Second?', options: [{ label: 'Ok' }] };

  // 1) Post-failure reconciliation: Q1 fails -> retry=true; Core snapshot drops Q1 & adds Q2 -> modal unlocks onto Q2!
  session.update(snap([q1]));
  await session.action('draft', 'answer 1', lastFrame.key);
  await session.submit('answer');
  assert.equal(lastFrame.retry, true);
  assert.equal(lastFrame.locked, true);

  session.update(snap([q2]));
  assert.equal(lastFrame.id, 'q2', 'stale failed Q1 must be cleared when Core drops it');
  assert.equal(lastFrame.locked, false);
  assert.equal(lastFrame.retry, false);
  await session.action('draft', 'answer 2', lastFrame.key);
  await session.submit('answer');
  assert.equal(lastFrame, null, 'Q2 must submit cleanly');

  // 2) Mid-flight reconciliation: Q1-flight is busy, Core snapshot clears pending, then HTTP rejects -> frame becomes null!
  const q1f = { id: 'q1-flight', state: 'pending', title: 'In flight?', options: [{ label: 'Go' }] };
  session.update(snap([q1f]));
  await session.action('draft', 'go', lastFrame.key);
  const inFlight = session.submit('answer');
  assert.equal(lastFrame.busy, true);
  session.update(snap([]));
  rejectPending(new Error('expired on server'));
  await inFlight;
  assert.equal(lastFrame, null, 'failed mid-flight batch for already-resolved question must clear cleanly');
  session.close();
});

test('glass-select cleans up per-select MutationObserver and own property traps on dynamic DOM removal while preserving moves', async () => {
  const observers = [];
  class FakeObserver {
    constructor(cb) { this.cb = cb; this.disconnected = false; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
    trigger(records) { if (!this.disconnected) this.cb(records); }
  }
  const selectProto = {
    _value: 'a',
    _selectedIndex: 0,
    get value() { return this._value; },
    set value(v) { this._value = v; },
    get selectedIndex() { return this._selectedIndex; },
    set selectedIndex(i) { this._selectedIndex = i; },
  };
  const prevHTMLSelectElement = globalThis.HTMLSelectElement;
  const prevDocument = globalThis.document;
  const prevWindow = globalThis.window;
  globalThis.HTMLSelectElement = { prototype: selectProto };
  try {
    const { setupGlassSelects } = await import('../ui/glass-select.mjs?stage72');
    const win = { MutationObserver: FakeObserver, requestAnimationFrame: fn => fn(), addEventListener() {}, removeEventListener() {} };
    const doc = {
      defaultView: win,
      hidden: false,
      body: { dataset: {} },
      createElement(tag) {
        const attrs = new Map();
        return {
          tagName: tag.toUpperCase(), nodeType: 1, className: '', textContent: '', disabled: false, title: '',
          removed: false,
          append() {},
          setAttribute(k, v) { attrs.set(k, String(v)); },
          getAttribute(k) { return attrs.get(k) ?? null; },
          removeAttribute(k) { attrs.delete(k); },
          addEventListener() {},
          remove() { this.removed = true; },
        };
      },
      addEventListener() {},
      removeEventListener() {},
    };
    globalThis.document = doc;
    globalThis.window = win;
    const makeSelect = () => {
      const classes = new Set();
      const attrs = new Map([['tabindex', '2']]);
      const sel = Object.create(selectProto);
      return Object.assign(sel, {
        tagName: 'SELECT', nodeType: 1, ownerDocument: doc, multiple: false, dataset: {},
        options: [{ textContent: 'Alpha', value: 'a' }],
        disabled: false, form: null, isConnected: true, tabIndex: 2,
        insertedButton: null,
        classList: {
          add: c => classes.add(c),
          remove: c => classes.delete(c),
          contains: c => classes.has(c),
        },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        getAttribute(k) { return attrs.get(k) ?? null; },
        removeAttribute(k) { attrs.delete(k); },
        after(btn) { this.insertedButton = btn; },
        matches() { return false; },
        addEventListener() {},
        removeEventListener() {},
      });
    };
    const sel = makeSelect();
    let containsSel = true;
    const root = {
      ownerDocument: doc,
      querySelectorAll: () => [sel],
      contains: n => n === sel && containsSel,
      addEventListener() {},
      removeEventListener() {},
    };
    const disposeRoot = setupGlassSelects(root);
    assert.ok(observers.length >= 2, 'per-select observer + root observer must be created');
    const [selectObs, rootObs] = observers;
    assert.ok(Object.getOwnPropertyDescriptor(sel, 'value'), 'enhance defines own value property');
    assert.equal(sel.classList.contains('glass-select-native'), true);

    // 1) Moving select within the same root must NOT dispose it.
    rootObs.trigger([{ removedNodes: [sel], addedNodes: [sel] }]);
    assert.equal(selectObs.disconnected, false, 'in-root move must preserve observer');
    assert.equal(sel.insertedButton.removed, false);

    // 2) Removing select from root must disconnect its MutationObserver, remove button, delete own property traps & restore tabindex.
    sel.isConnected = false;
    containsSel = false;
    rootObs.trigger([{ removedNodes: [sel], addedNodes: [] }]);
    assert.equal(selectObs.disconnected, true, 'removed select must disconnect its per-select MutationObserver');
    assert.equal(sel.insertedButton.removed, true, 'removed select must clean up sibling button');
    assert.equal(Object.getOwnPropertyDescriptor(sel, 'value'), undefined, 'own value trap must be deleted on dispose');
    assert.equal(Object.getOwnPropertyDescriptor(sel, 'selectedIndex'), undefined, 'own selectedIndex trap must be deleted on dispose');
    assert.equal(sel.classList.contains('glass-select-native'), false);
    assert.equal(sel.getAttribute('aria-hidden'), null);
    assert.equal(sel.getAttribute('tabindex'), '2', 'original tabindex must be restored');
    disposeRoot();
  } finally {
    globalThis.HTMLSelectElement = prevHTMLSelectElement;
    globalThis.document = prevDocument;
    globalThis.window = prevWindow;
  }
});
