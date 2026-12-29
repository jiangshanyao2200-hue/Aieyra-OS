'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const settingsMod = require('../../../Theme/runtime/settings.cjs');
const presetsMod = require('../../../Theme/runtime/presets.cjs');
const overridesMod = require('../../../Theme/runtime/overrides.cjs');

const { createAppearanceStore, defaults, merge, themeCssSafe } = settingsMod;
const { parsePreset, savePreset, applyAuthorPreset } = presetsMod;
const { selectTheme, editTheme } = overridesMod;

function mkProfileDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-appearance-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const config = path.join(dir, 'config.json');
  fs.writeFileSync(config, '{}\n');
  return { dir, config };
}

test('themeCssSafe blocks imported Theme/Halo layout vars, dead @media @keyframes hijack, URL strings, and UNIT_MAX prototype keys', () => {
  // 1. Variables defined in @imported official Theme/Halo stylesheets must be blocked.
  for (const bad of [
    ':root{--caption-events:none}',
    ':root{--caption-position:fixed}',
    ':root{--os-assistant-size:0px}',
    ':root{--space-still-filter:opacity(0)}',
    ':root{--halo-spread:none}',
  ]) {
    assert.equal(themeCssSafe(bad), false, `imported layout var bypass accepted: ${bad}`);
  }
  // 2. Host @keyframes hijack via dead @media / @supports must be rejected.
  const deadMediaHijack = '@media (max-width: 0px) { @keyframes st-out { from { color: red; } } } body { animation-name: st-out !important; }';
  assert.equal(themeCssSafe(deadMediaHijack), false, 'dead @media @keyframes hijack accepted');
  // 3. Quoted URLs and image() function must be rejected before string blanking.
  assert.equal(themeCssSafe('body{background-image:image("https://example.invalid/x")}'), false);
  assert.equal(themeCssSafe('body{color:"https://example.invalid/x"}'), false);
  assert.equal(themeCssSafe('body{color:"javascript:alert(1)"}'), false);
  // 4. Prototype property lookup on UNIT_MAX must be rejected.
  assert.equal(themeCssSafe('body { box-shadow: 0 0 0 9999constructor black; }'), false);
  assert.equal(themeCssSafe('body { box-shadow: 0 0 0 12toString black; }'), false);
  // 5. Unbalanced braces must be rejected.
  assert.equal(themeCssSafe('body { color: #fff; }}'), false);
  assert.equal(themeCssSafe('body { color: #fff;'), false);

  // Counterexample: legitimate color + top-level @keyframes theme CSS remains allowed.
  const good = '@keyframes my-glow { from { color: #aabbcc; } to { color: #ddeeff; } } body { color: #eef2ff; animation-name: my-glow; animation-duration: 2s; }';
  assert.equal(themeCssSafe(good), true, 'valid theme CSS with top-level @keyframes rejected');
  assert.doesNotThrow(() => merge(defaults(), { theme_css: good }));
});

test('createAppearanceStore rejects symlinked/directory os-appearance.json and non-object JSON while persisting durable updates', (t) => {
  const { dir, config } = mkProfileDir(t);
  const store = createAppearanceStore(config);
  const initial = store.read();
  assert.equal(initial.ok, true);
  assert.equal(initial.version, 'missing');

  // Durable update roundtrip.
  const saved = store.update({ first_line_indent: 2 }, initial.version);
  assert.equal(saved.ok, true);
  assert.equal(saved.settings.first_line_indent, 2);

  // Non-object JSON fails closed as appearance_invalid.
  const appFile = path.join(dir, 'os-appearance.json');
  fs.writeFileSync(appFile, '[]\n');
  const arrRead = store.read();
  assert.equal(arrRead.ok, false);
  assert.equal(arrRead.code, 'appearance_invalid');

  // Directory planted at os-appearance.json fails closed.
  fs.rmSync(appFile);
  fs.mkdirSync(appFile);
  const dirRead = store.read();
  assert.equal(dirRead.ok, false);
  assert.equal(dirRead.code, 'appearance_invalid');
  fs.rmdirSync(appFile);

  // Symlink planted at os-appearance.json must be rejected (skip only if symlink privilege unavailable).
  const outside = path.join(dir, 'outside.json');
  fs.writeFileSync(outside, JSON.stringify({ first_line_indent: 4 }) + '\n');
  let linked = false;
  try {
    fs.symlinkSync(outside, appFile);
    linked = true;
  } catch {}
  if (linked) {
    const symRead = store.read();
    assert.equal(symRead.ok, false, 'symlinked os-appearance.json was read');
    assert.equal(symRead.code, 'appearance_invalid');
  }
});

test('presets and overrides reject undefined/prototype lookups and prune no-op inherit history', () => {
  assert.throws(() => parsePreset(undefined), /主题预设格式无效/);
  assert.throws(() => applyAuthorPreset(undefined, { id: 'a.b' }, { action: 'author', id: 'p1' }), /请先应用一个主题/);
  assert.throws(() => savePreset({ profiles: {}, selection: { id: 'toString' }, presets: {} }, { action: 'save', id: 'p1', name: 'P' }), /请先应用一个主题/);

  const baseDef1 = { schema: 'aieyra.theme/1', elements: '1.0.0', tokens: { '--ui-accent': '#112233' } };
  const baseDef2 = { schema: 'aieyra.theme/1', elements: '1.0.0', tokens: { '--ui-accent': '#445566' } };
  const d1 = '1'.repeat(64);
  const d2 = '2'.repeat(64);
  const sel = selectTheme({}, { id: 'a.theme', digest: d2, version: '2.0.0', definition: baseDef2 });
  const res = editTheme(sel.profiles, 'a.theme', {
    action: 'inherit',
    base: { digest: d1, version: '1.0.0', definition: baseDef1 },
    definition: baseDef1,
  });
  assert.equal(Object.hasOwn(res.profiles['a.theme'].history, d1), false, 'no-op inherit leaked orphaned base digest into history');
});

test('createThemeSounds rearms silently after bounded-state exhaustion without replaying stale terminal sounds', async () => {
  const soundsUrl = pathToFileURL(path.resolve(__dirname, '../../../Theme/runtime/sounds.mjs')).href;
  const { createThemeSounds } = await import(soundsUrl);
  const played = [];
  let tNow = 0;
  const runtime = createThemeSounds({
    createAudio: () => ({
      play() { played.push(this.src); return Promise.resolve(); },
      pause() {},
      removeAttribute() {},
      load() {},
    }),
    now: () => (tNow += 5000),
  });
  const selection = {
    id: 'a.theme',
    digest: 'a'.repeat(64),
    definition: {
      schema: 'aieyra.theme/1',
      elements: '1.0.0',
      assets: { done: { path: 'assets/done.wav', kind: 'audio', mime: 'audio/wav' } },
      sounds: { 'task.completed': 'done' },
    },
  };
  runtime.configure({ layout_theme: selection, sounds: { enabled: true, volume: 50 } });
  // Initial baseline snapshot with 1 completed role.
  runtime.observe({ session_id: 's1', core_epoch: 'e1', cursor: 1, revision: 1, roles: [{ id: 'r0', generation: 1, state: 'completed' }] });
  assert.equal(played.length, 0);
  // Exhaust bounded roles map (>256).
  const many = Array.from({ length: 260 }, (_, i) => ({ id: 'r' + i, generation: 1, state: 'completed' }));
  runtime.observe({ session_id: 's1', core_epoch: 'e1', cursor: 2, revision: 2, roles: many });
  assert.equal(played.length, 0);
  // Next snapshot re-observing already-completed r0 must silently rebuild baseline, NOT replay task.completed.
  runtime.observe({ session_id: 's1', core_epoch: 'e1', cursor: 3, revision: 3, roles: [{ id: 'r0', generation: 1, state: 'completed' }] });
  assert.equal(played.length, 0, 'exhaustion guard failed to keep baseline armed across next observe()');
  // Counterexample: genuine new completion after rearm MUST still play.
  runtime.observe({ session_id: 's1', core_epoch: 'e1', cursor: 4, revision: 4, roles: [{ id: 'r0', generation: 2, state: 'completed' }] });
  assert.equal(played.length, 1, 'genuine new completion after rearm did not play');
});

test('applyTextOverrides ignores prototype keys safely without throwing TypeError', async () => {
  const appUrl = pathToFileURL(path.resolve(__dirname, '../../../Theme/runtime/appearance.mjs')).href;
  const { applyTextOverrides } = await import(appUrl);
  let textContent = '';
  const styleNode = { get textContent() { return textContent; }, set textContent(v) { textContent = v; } };
  const doc = {
    getElementById: () => styleNode,
    createElement: () => styleNode,
    head: { append() {} },
  };
  assert.doesNotThrow(() => applyTextOverrides(doc, {
    region_overrides: { toString: ['size'], assistant: ['constructor', 'size'] },
  }));
  assert.match(textContent, /font-size:var\(--os-assistant-size\)!important/);
});
