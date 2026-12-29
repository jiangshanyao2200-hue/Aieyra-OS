import {test} from 'node:test';
import assert from 'node:assert/strict';

const tidyRangeUrl = new URL('../ui/tidy-range.mjs', import.meta.url).href;
const boardObserverUrl = new URL('../../../../../中枢/AIDEBUG/board-observer.mjs', import.meta.url).href;
const mapInspectionUrl = new URL('../../../Program/code/map-inspection.mjs', import.meta.url).href;

function makeTrackedTarget() {
 const target = new EventTarget();
 const active = new Map();
 const origAdd = target.addEventListener.bind(target);
 const origRemove = target.removeEventListener.bind(target);
 const keyOf = (type, fn, opts) => {
  const capture = typeof opts === 'boolean' ? opts : !!opts?.capture;
  return `${type}:${capture}`;
 };
 target.addEventListener = function(type, fn, opts) {
  const k = keyOf(type, fn, opts);
  if (!active.has(k)) active.set(k, new Set());
  active.get(k).add(fn);
  if (opts?.signal) {
   opts.signal.addEventListener('abort', () => active.get(k)?.delete(fn), {once: true});
  }
  return origAdd(type, fn, opts);
 };
 target.removeEventListener = function(type, fn, opts) {
  active.get(keyOf(type, fn, opts))?.delete(fn);
  return origRemove(type, fn, opts);
 };
 target._activeCount = type => {
  let n = 0;
  for (const [k, set] of active) {
   if (!type || k.startsWith(type + ':')) n += set.size;
  }
  return n;
 };
 return target;
}

function makeUiDom() {
 const timers = new Map();
 let nextTimer = 1;
 const rafQueue = new Map();
 let nextRaf = 1;

 const win = Object.assign(makeTrackedTarget(), {
  innerWidth: 1200,
  innerHeight: 800,
  MutationObserver: class { observe() {} disconnect() {} },
  ResizeObserver: class { observe() {} disconnect() {} },
  setTimeout(fn) { const id = nextTimer++; timers.set(id, fn); return id; },
  clearTimeout(id) { timers.delete(id); },
  requestAnimationFrame(fn) { const id = nextRaf++; rafQueue.set(id, fn); return id; },
  cancelAnimationFrame(id) { rafQueue.delete(id); },
  flushRaf() { for (const [id, fn] of [...rafQueue]) { rafQueue.delete(id); fn(Date.now()); } },
  flushTimers() { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } }
 });

 function makeEl(tag) {
  const el = makeTrackedTarget();
  const classes = new Set(), attrs = new Map(), styles = new Map();
  let capturedPointer = null;
  Object.defineProperties(el, {
   className: {
    get() { return [...classes].join(' '); },
    set(v) { classes.clear(); for (const c of String(v || '').split(/\s+/).filter(Boolean)) classes.add(c); }
   },
   textContent: {
    get() { return this.children.length ? this._text + this.children.map(c => c.textContent).join('') : this._text; },
    set(v) { this.children = []; this._text = String(v ?? ''); }
   },
   innerHTML: {
    get() { return this._html; },
    set(v) {
     this._html = String(v ?? '');
     // Minimal structure for createBoardReadout(stage)
     if (this.className === 'hub-readout') {
      const head = makeEl('div'), moments = makeEl('dl'), demo = makeEl('div'), plot = makeEl('div');
      const locus = makeEl('svg'); locus.append(makeEl('path'));
      const h2 = makeEl('h2'), health = makeEl('span'), count = makeEl('span');
      count.className = 'hub-readout-count';
      head.append(locus, h2, health, count);
      const inWrap = makeEl('div'); inWrap.className = 'hub-flow-in'; inWrap.append(makeEl('b'));
      const svg = makeEl('svg'); const circle = makeEl('circle'); circle.className = 'hub-in';
      svg.append(circle, makeEl('text'));
      const outWrap = makeEl('div'); outWrap.className = 'hub-flow-out'; outWrap.append(makeEl('b'));
      plot.append(inWrap, svg, outWrap);
      this.replaceChildren(head, moments, demo, plot);
     }
    }
   }
  });
  Object.assign(el, {
   tagName: String(tag).toUpperCase(),
   ownerDocument: doc,
   parentElement: null,
   children: [],
   dataset: {},
   hidden: false,
   disabled: false,
   inert: false,
   value: '',
   min: '',
   max: '',
   step: '',
   title: '',
   scrollTop: 0,
   _text: '',
   _html: '',
   clientWidth: 1000,
   clientHeight: 700,
   offsetWidth: 320,
   offsetHeight: 200,
   style: new Proxy({}, {
    get(_, k) {
     if (k === 'setProperty') return (p, v) => styles.set(p, String(v));
     if (k === 'getPropertyValue') return p => styles.get(p) || '';
     if (k === 'removeProperty') return p => styles.delete(p);
     return styles.get(k) || '';
    },
    set(_, k, v) { styles.set(k, String(v)); return true; }
   }),
   classList: {
    add: (...xs) => xs.forEach(x => { if (x) classes.add(x); }),
    remove: (...xs) => xs.forEach(x => classes.delete(x)),
    contains: x => classes.has(x)
   },
   append(...xs) {
    for (const n of xs) {
     if (!n) continue;
     if (typeof n === 'string') { this._text += n; continue; }
     if (n.parentElement) n.remove();
     n.parentElement = this;
     this.children.push(n);
    }
   },
   replaceChildren(...xs) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this._text = '';
    this.append(...xs);
   },
   remove() {
    if (!this.parentElement) return;
    this.parentElement.children = this.parentElement.children.filter(c => c !== this);
    this.parentElement = null;
   },
   contains(n) { for (let c = n; c; c = c.parentElement) if (c === this) return true; return false; },
   setAttribute(k, v) { attrs.set(k, String(v)); },
   getAttribute: k => attrs.has(k) ? attrs.get(k) : null,
   removeAttribute(k) { attrs.delete(k); },
   hasAttribute: k => attrs.has(k),
   toggleAttribute(k, force) { const on = force === undefined ? !attrs.has(k) : !!force; if (on) attrs.set(k, ''); else attrs.delete(k); return on; },
   matches(sel) {
    return String(sel).split(',').some(s => {
     s = s.trim();
     if (s === ':disabled') return !!this.disabled;
     if (s.startsWith('.')) return classes.has(s.slice(1));
     if (s.startsWith('[') && s.endsWith(']')) return attrs.has(s.slice(1, -1));
     return s.toLowerCase() === this.tagName.toLowerCase();
    });
   },
   closest(sel) { for (let c = this; c; c = c.parentElement) if (c.matches(sel)) return c; return null; },
   querySelector(sel) {
    for (const c of this.children) {
     if (c.matches(sel)) return c;
     const hit = c.querySelector(sel);
     if (hit) return hit;
    }
    return null;
   },
   focus() {},
   blur() { this.onblur?.(); },
   setPointerCapture(id) { capturedPointer = id; },
   hasPointerCapture(id) { return capturedPointer === id; },
   releasePointerCapture(id) { if (capturedPointer === id) capturedPointer = null; },
   getBoundingClientRect: () => ({left: 40, top: 40, right: 360, bottom: 240, width: 320, height: 200})
  });
  return el;
 }

 const doc = Object.assign(makeTrackedTarget(), {
  hidden: false,
  defaultView: win,
  createElement: makeEl,
  createDocumentFragment: () => makeEl('#frag'),
  querySelector: () => null,
  elementFromPoint: () => null
 });
 doc.body = makeEl('body');

 return {doc, win, makeEl};
}

test('tidy-range releases pointer magnetic mode on off-element pointerup and window blur while preserving active-drag snap', async () => {
 const {bindTidyRange} = await import(tidyRangeUrl);
 const {doc, win, makeEl} = makeUiDom();

 const wrap = makeEl('div');
 const range = makeEl('input');
 range.type = 'range';
 range.min = '0';
 range.max = '100';
 range.step = '0.1';
 range.value = '10';
 const output = makeEl('output');
 wrap.append(range, output);
 doc.body.append(wrap);

 const ctl = bindTidyRange(range, {value: 20});

 // Counterexample: active pointer drag on range near stop 20 (19.8 within 0.4 threshold) MUST snap to 20.
 range.dispatchEvent(new Event('pointerdown'));
 range.value = '19.8';
 range.dispatchEvent(new Event('input'));
 assert.equal(range.value, '20', 'active pointer drag near magnetic stop must still snap');

 // Bug 1: releasing pointer OUTSIDE the range element (pointerup on document, not input) must clear pointer mode
 // even before touching the companion number field.
 doc.dispatchEvent(new Event('pointerup'));
 range.value = '19.8';
 range.dispatchEvent(new Event('input'));
 assert.equal(range.value, '19.8', 'off-element pointerup must clear pointer flag directly on range input');
 ctl.number.onfocus();
 ctl.number.value = '19.8';
 ctl.number.oninput();
 ctl.number.onblur();
 assert.equal(range.value, '19.8', 'off-element pointerup must not leave magnetic snap stuck for exact number entry');

 // Bug 2: window blur mid-drag must also clear pointer mode directly.
 range.dispatchEvent(new Event('pointerdown'));
 win.dispatchEvent(new Event('blur'));
 range.value = '20.2';
 range.dispatchEvent(new Event('input'));
 assert.equal(range.value, '20.2', 'window blur must clear pointer flag directly on range input');
 ctl.number.onfocus();
 ctl.number.value = '20.2';
 ctl.number.oninput();
 ctl.number.onblur();
 assert.equal(range.value, '20.2', 'window blur must clear pointer mode so exact entry is not snapped to 20');

 // Teardown must remove document/window listeners cleanly.
 ctl.close();
 assert.equal(doc._activeCount('pointerup'), 0, 'close() must remove document pointerup listener');
 assert.equal(doc._activeCount('pointercancel'), 0, 'close() must remove document pointercancel listener');
 assert.equal(win._activeCount('blur'), 0, 'close() must remove window blur listener');
});

test('board-observer bindInspectionDrag and bindBoardHover provide destroy() that removes all window/document/stage listeners', async () => {
 const {bindInspectionDrag, bindBoardHover} = await import(boardObserverUrl);
 const {doc, win, makeEl} = makeUiDom();

 const host = makeEl('div');
 const card = makeEl('section');
 const head = makeEl('header');
 head.className = 'hub-block-head';
 card.append(head);
 host.append(card);
 doc.body.append(host);

 let paints = 0, settled = 0;
 const drag = bindInspectionDrag(card, () => ({width: 1000, height: 700}), () => paints++, () => settled++);
 assert.equal(typeof drag.destroy, 'function', 'bindInspectionDrag must expose destroy()');

 // Start a real drag gesture
 head.dispatchEvent(Object.assign(new Event('pointerdown', {cancelable: true}), {button: 0, isPrimary: true, pointerId: 7, clientX: 50, clientY: 50}));
 head.dispatchEvent(Object.assign(new Event('pointermove'), {pointerId: 7, buttons: 1, clientX: 80, clientY: 90}));
 assert.equal(drag.busy, true, 'active drag must be tracked');
 assert.ok(paints >= 1);

 drag.destroy();
 assert.equal(drag.busy, false, 'destroy() must cancel any in-flight drag');
 assert.equal(win._activeCount('blur'), 0, 'drag.destroy() must remove window blur listener');
 assert.equal(win._activeCount('keydown'), 0, 'drag.destroy() must remove window keydown listener');
 assert.equal(head._activeCount(), 0, 'drag.destroy() must remove head listeners');

 // Hover observer lifecycle + pending dwell timer cancellation
 const stage = makeEl('div');
 const item = makeEl('div');
 stage.append(item);
 doc.body.append(stage);
 doc.elementFromPoint = () => item;

 let shown = 0, hidden = 0;
 const hover = bindBoardHover(stage, {
  locate: () => ({key: 'node-1'}),
  show: () => shown++,
  hide: () => hidden++
 });
 assert.equal(typeof hover.destroy, 'function', 'bindBoardHover must expose destroy()');

 // Counterexample: active hover dwell fires show() normally before destroy()
 stage.dispatchEvent(Object.assign(new Event('pointermove'), {buttons: 0, pointerType: 'mouse', isPrimary: true, clientX: 100, clientY: 120}));
 win.flushRaf();
 win.flushTimers();
 assert.equal(shown, 1, 'hover dwell must still show normally before destroy');

 // Start a second hover then destroy before dwell fires -> must cancel timer and remove all listeners
 stage.dispatchEvent(Object.assign(new Event('pointermove'), {buttons: 0, pointerType: 'mouse', isPrimary: true, clientX: 140, clientY: 160}));
 win.flushRaf();
 hover.destroy();
 win.flushTimers();
 assert.equal(shown, 1, 'hover.destroy() must cancel pending dwell timer');
 assert.equal(doc._activeCount('visibilitychange'), 0, 'hover.destroy() must remove document visibilitychange listener');
 assert.equal(win._activeCount('blur'), 0, 'hover.destroy() must remove window blur listener');
 assert.equal(stage._activeCount(), 0, 'hover.destroy() must remove all stage listeners');
});

test('code map-inspection aborts cleanly with zero leaked window/document listeners and no hover/detail overlays', async () => {
 const {setupMapInspection} = await import(mapInspectionUrl);
 const {doc, win, makeEl} = makeUiDom();

 const parent = makeEl('div');
 const viewport = makeEl('div');
 parent.append(viewport);
 doc.body.append(parent);

 const abort = new AbortController();
 const read = () => ({targets: new Map(), trace() {}});
 const insp = setupMapInspection(viewport, read, () => true, abort.signal);
 assert.ok(insp);
 assert.ok(win._activeCount('blur') >= 1, 'mounted inspection should register window blur listener');
 assert.ok(doc._activeCount('visibilitychange') >= 1, 'mounted inspection should register visibilitychange listener');
 assert.equal(viewport.querySelector('.code-detail'), null, 'direct on-canvas mode must not mount blocking detail modal');
 assert.equal(viewport.querySelector('.hub-readout'), null, 'direct on-canvas mode must not mount hover readout popup');

 abort.abort();
 assert.equal(win._activeCount('blur'), 0, 'abort must release all window blur listeners');
 assert.equal(win._activeCount('keydown'), 0, 'abort must release all window keydown listeners');
 assert.equal(doc._activeCount('visibilitychange'), 0, 'abort must release document visibilitychange listener');
 assert.equal(viewport._activeCount(), 0, 'abort must release all viewport listeners');
});
