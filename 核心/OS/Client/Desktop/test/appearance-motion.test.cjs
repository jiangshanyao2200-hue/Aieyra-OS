'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function makeFakeAppearanceEnv() {
 const timers = new Map();
 let nextId = 1;
 const cleared = [];
 const docListeners = new Map();
 const winListeners = new Map();
 const prefListeners = new Map();
 const observers = [];

 const preference = {
  matches: false,
  addEventListener(type, fn) {
   if (!prefListeners.has(type)) prefListeners.set(type, new Set());
   prefListeners.get(type).add(fn);
  },
  removeEventListener(type, fn) { prefListeners.get(type)?.delete(fn); },
  setMatches(v) {
   this.matches = v;
   for (const fn of [...(prefListeners.get('change') || [])]) fn();
  },
 };

 class FakeMutationObserver {
  constructor(cb) { this.cb = cb; this.disconnected = false; this.target = null; this.opts = null; observers.push(this); }
  observe(target, opts) { this.target = target; this.opts = opts; }
  disconnect() { this.disconnected = true; }
  trigger(records) { if (!this.disconnected) this.cb(records); }
 }

 const win = {
  location: { search: '' },
  MutationObserver: FakeMutationObserver,
  matchMedia: () => preference,
  setInterval(fn, ms) {
   const id = nextId++;
   timers.set(id, { id, fn, ms });
   return id;
  },
  clearInterval(id) {
   if (timers.has(id)) {
    timers.delete(id);
    cleared.push(id);
   }
  },
  addEventListener(type, fn) {
   if (!winListeners.has(type)) winListeners.set(type, new Set());
   winListeners.get(type).add(fn);
  },
  removeEventListener(type, fn) { winListeners.get(type)?.delete(fn); },
  dispatchEvent(ev) {
   for (const fn of [...(winListeners.get(ev.type) || [])]) fn(ev);
  },
 };

 const elementsById = new Map();
 const makeStyle = () => {
  const map = new Map();
  return {
   setProperty(k, v) { map.set(k, String(v)); },
   getPropertyValue(k) { return map.get(k) || ''; },
  };
 };

 const doc = {
  hidden: false,
  defaultView: win,
  documentElement: { style: makeStyle() },
  head: { append(el) { if (el.id) elementsById.set(el.id, el); } },
  getElementById(id) { return elementsById.get(id) || null; },
  createElement(tag) {
   const el = { tagName: tag.toUpperCase(), id: '', textContent: '', remove() { elementsById.delete(el.id); } };
   return el;
  },
  addEventListener(type, fn) {
   if (!docListeners.has(type)) docListeners.set(type, new Set());
   docListeners.get(type).add(fn);
  },
  removeEventListener(type, fn) { docListeners.get(type)?.delete(fn); },
  dispatchEvent(ev) {
   for (const fn of [...(docListeners.get(ev.type) || [])]) fn(ev);
  },
 };

 const nameNode = {
  tagName: 'SPAN',
  isConnected: true,
  textContent: 'Eyra',
  closest() { return null; },
 };

 const classSet = new Set();
 const root = {
  ownerDocument: doc,
  style: makeStyle(),
  dataset: { visible: 'true' },
  classList: {
   add(c) { classSet.add(c); },
   remove(c) { classSet.delete(c); },
   contains(c) { return classSet.has(c); },
  },
  querySelectorAll(sel) { return sel.includes('.chat-name') ? [nameNode] : []; },
  querySelector() { return null; },
  contains() { return true; },
 };

 return { win, doc, root, nameNode, preference, timers, cleared, observers, docListeners, prefListeners };
}

function makeAppearanceArgs(overrides = {}) {
 const fields = {
  font_latin: { options: [{ id: 'inter', css: 'Inter, sans-serif' }, { id: 'system', css: 'system-ui, sans-serif' }] },
  font_cjk: { options: [{ id: 'yahei', css: 'Microsoft YaHei, sans-serif' }, { id: 'system', css: 'system-ui, sans-serif' }] },
 };
 const region = { font_latin: 'inter', font_cjk: 'yahei', size: 14, weight: 400, line_height: 1.5, letter_spacing: 0, paragraph_spacing: 8, color: '#ffffff' };
 const settings = {
  theme_css: '',
  layout_theme: '',
  first_line_indent: 0,
  regions: { interface: region, assistant: region, user: region, thinking: region, status: region },
  region_overrides: {},
  name_animation: 'relay',
  status_animation: 'none',
  ...overrides,
 };
 return { settings, fields };
}

test('bindNameScramble stops all timers on visibility/reduced-motion/pagehide and never overwrites renamed text mid-burst', async () => {
 const modUrl = pathToFileURL(path.resolve(__dirname, '../../../Theme/runtime/appearance.mjs')).href;
 const { applyAppearance } = await import(modUrl);
 const env = makeFakeAppearanceEnv();
 const { settings, fields } = makeAppearanceArgs();

 applyAppearance(env.root, settings, fields);
 // Outer 2600ms timer should be active.
 const outerTimers = [...env.timers.values()].filter(t => t.ms === 2600);
 assert.equal(outerTimers.length, 1, 'outer 2600ms pulse timer should start when visible');

 // Trigger one pulse -> starts a 42ms per-node burst interval.
 outerTimers[0].fn();
 const burstTimers = [...env.timers.values()].filter(t => t.ms === 42);
 assert.equal(burstTimers.length, 1, '42ms per-node burst timer should start');

 // Tick once -> scrambles text.
 burstTimers[0].fn();
 assert.notEqual(env.nameNode.textContent, 'Cota');

 // External caller switches conversation/renames contact mid-burst!
 env.nameNode.textContent = 'Cota';
 burstTimers[0].fn();
 assert.equal(env.nameNode.textContent, 'Cota', 'external rename mid-burst must NOT be reverted to stale Eyra');
 assert.equal([...env.timers.values()].filter(t => t.ms === 42).length, 0, 'burst timer must cancel on external rename');

 // Start another burst on Cota, then hide document -> both 2600ms and 42ms timers must clear via win.clearInterval!
 outerTimers[0].fn();
 assert.equal([...env.timers.values()].filter(t => t.ms === 42).length, 1);
 env.doc.hidden = true;
 env.doc.dispatchEvent({ type: 'visibilitychange' });
 assert.equal(env.timers.size, 0, 'visibilitychange hidden must clear both 2600ms and 42ms timers');
 assert.equal(env.nameNode.textContent, 'Cota', 'hiding restores clean Cota text');

 // Restore visibility -> outer timer resumes; then prefers-reduced-motion disables it again.
 env.doc.hidden = false;
 env.doc.dispatchEvent({ type: 'visibilitychange' });
 assert.equal([...env.timers.values()].filter(t => t.ms === 2600).length, 1);
 env.preference.setMatches(true);
 assert.equal(env.timers.size, 0, 'prefers-reduced-motion must clear timers');

 // Re-enable motion, start burst, fire pagehide -> every timer and observer cleaned up.
 env.preference.setMatches(false);
 const resumedOuter = [...env.timers.values()].find(t => t.ms === 2600);
 assert.ok(resumedOuter);
 resumedOuter.fn();
 assert.equal(env.timers.size, 2);
 env.win.dispatchEvent({ type: 'pagehide' });
 assert.equal(env.timers.size, 0, 'pagehide must clear both outer 2600ms and active 42ms timers via win.clearInterval');
 assert.ok(env.observers.every(o => o.disconnected), 'pagehide must disconnect all MutationObservers');
});
