'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function makeNode(tag, doc) {
  const attrs = new Map();
  const node = {
    tagName: tag.toUpperCase(),
    ownerDocument: doc,
    children: [],
    dataset: {},
    style: { setProperty() {} },
    className: '',
    textContent: '',
    hidden: false,
    disabled: false,
    open: true,
    value: '',
    parentNode: null,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    toggleAttribute(k, on) { if (on) attrs.set(k, ''); else attrs.delete(k); },
    append(...kids) { for (const k of kids) { if (k && typeof k === 'object') { k.parentNode = this; this.children.push(k); } } },
    replaceChildren(...kids) { this.children = []; this.append(...kids); },
    after(el) { this._after = el; el.parentNode = this; },
    remove() { this._removed = true; },
    closest() { return null; },
    querySelectorAll() { return []; },
  };
  return node;
}

test('settings updates resists prototype phases, invalid dates, partial impact, missing tab, and cleans onclick on close', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../../../Program/settings/updates.mjs')).href);
  const byId = new Map();
  const doc = {
    getElementById(id) {
      if (id === 'updates-tab') return null; // missing tab must not crash
      if (!byId.has(id)) byId.set(id, makeNode('div', doc));
      return byId.get(id);
    },
    createElement: (tag) => makeNode(tag, doc),
  };
  let statusCalls = 0;
  const api = {
    async settingsUpdates(p) {
      statusCalls++;
      assert.equal(p.action, 'status');
      return {
        ok: true,
        enabled: true,
        phase: 'toString',
        currentVersion: '1.0.0',
        checkedAt: 'not-a-date',
        local: { state: 'constructor', builtAt: 'invalid-date' },
        impact: { counts: { config: 1 }, conflicts: null },
      };
    },
    onAccountChanged: () => () => {},
    onSettingsChanged: () => () => {},
  };
  const ctrl = mod.setupUpdates(api, doc);
  ctrl.visibility(true);
  await new Promise(r => setImmediate(r));
  assert.equal(statusCalls, 1);
  assert.equal(doc.getElementById('release-phase').textContent, '正在核对');
  const factsText = doc.getElementById('release-facts').children
    .flatMap(div => div.children.map(c => c.textContent)).join(' ');
  assert.doesNotMatch(factsText, /Invalid Date|native code|undefined/);
  assert.match(factsText, /配置 1 · 扩展 0 · 源码与资源 0 · 程序 0/);
  ctrl.close();
  for (const key of ['check', 'review', 'quick', 'defer', 'assist']) {
    assert.equal(doc.getElementById('update-' + key).onclick, null);
  }
});

test('contacts grant-hints filters blank IDs, ignores non-array blockedBy, guards prototype labels and missing label parent, and removes notice on close', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../../../Program/contacts/grant-hints.mjs')).href);
  const explained = mod.explainGrants(['', 'a', 'b'], [
    { id: 'a', enabled: true, blockedBy: 'not-an-array' },
    { id: 'b', enabled: false },
  ]);
  assert.equal(explained.missing.size, 0);
  assert.equal(explained.blocked.has('a'), false);
  assert.deepEqual(explained.blocked.get('b'), ['b']);

  const listeners = new Map();
  const win = {
    addEventListener(t, fn) { listeners.set(t, fn); },
    removeEventListener(t, fn) { if (listeners.get(t) === fn) listeners.delete(t); },
  };
  const doc = { defaultView: win, createElement: (tag) => makeNode(tag, doc) };
  const roleTools = makeNode('details', doc);
  const blankInput = makeNode('input', doc);
  blankInput.value = ' , ';
  const protoInput = makeNode('input', doc);
  protoInput.value = 'toString';
  const grantList = makeNode('div', doc);
  grantList.querySelectorAll = () => [blankInput, protoInput];
  const currentState = { toolMode: 'all' };
  const hints = mod.bindGrantHints({
    api: { async computer() { return { ok: true, revision: 3, rows: [{ id: 'toString', enabled: false }] }; } },
    doc,
    roleTools,
    grantList,
    labels: { fs: '文件' },
    readState: () => currentState,
    selected: () => [],
  });
  await hints.read();
  assert.doesNotMatch(grantList._after.textContent, /native code|function/);
  assert.match(grantList._after.textContent, /工具库已关闭toString/);
  hints.close();
  assert.equal(grantList._after._removed, true);
  assert.equal(listeners.size, 0);
});

test('code project-map ignores prototype action/section keys and invalid receipt timestamps', async () => {
  const mod = await import(pathToFileURL(path.resolve(__dirname, '../../../Program/code/project-map.mjs')).href);
  const model = {
    data: {
      name: 'demo',
      files: 1,
      agreement: [{ section: 'toString', text: 'keep clean' }],
      steps: [{ role: 'executor', action: 'constructor', path: 'a.js', at: 'invalid-date', receipt: 'abc1234567' }],
      notes: [],
    },
    cards: [{ path: 'a.js', type: 'constructor', imports: 0, users: 0 }],
    groups: [],
    links: [],
  };
  const fileInspect = mod.inspectMap(model, 'file:a.js');
  const projInspect = mod.inspectMap(model, 'project');
  const dump = JSON.stringify([fileInspect, projInspect]);
  assert.doesNotMatch(dump, /native code|Invalid Date|function/);
  assert.match(dump, /项目操作/);
  assert.match(dump, /记录/);
});
