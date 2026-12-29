'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('look.matchesAppearanceBase rejects concurrent edits to assistant size, line_height, and user region', async () => {
  const { matchesAppearanceBase } = await import(
    pathToFileURL(path.resolve(__dirname, '../../../Program/settings/look.mjs')).href
  );
  const assistant = {
    font_latin: 'Inter',
    font_cjk: 'Noto',
    color: '#fff',
    weight: 400,
    letter_spacing: 0,
    paragraph_spacing: 8,
    stroke_width: 0,
    shadow_blur: 0,
    stroke_color: '#000',
    shadow_color: '#000',
    size: 15,
    line_height: 1.6,
  };
  const user = { ...assistant, color: '#eee' };
  const settings = {
    spread_animation: 'clear',
    work_animation: 'pulse',
    name_animation: 'none',
    inner_animation: 'quiet',
    first_line_indent: false,
    thinking_animation: 'mist',
    status_animation: 'fade',
    regions: { identity: { color: '#fff' }, assistant, user, status: { color: '#aaa' } },
  };
  const read = { version: 'v1', settings };
  const baseline = {
    motion: { spread_animation: 'clear', work_animation: 'pulse', name_animation: 'none', inner_animation: 'quiet' },
    text: {
      stroke_color: '#000',
      shadow_color: '#000',
      font_latin: 'Inter',
      font_cjk: 'Noto',
      color: '#fff',
      weight: 400,
      letter_spacing: 0,
      paragraph_spacing: 8,
      stroke_width: 0,
      shadow_blur: 0,
    },
    indent: false,
    status: { color: '#aaa' },
    thinkingAnimation: 'mist',
    statusAnimation: 'fade',
  };

  // Counterexample: identical settings allow safe retry.
  assert.equal(matchesAppearanceBase({ ok: true, version: 'v2', settings: structuredClone(settings) }, read, baseline), true);

  // Concurrent assistant.size change must NOT auto-retry.
  const sizeChanged = structuredClone(settings);
  sizeChanged.regions.assistant.size = 18;
  assert.equal(matchesAppearanceBase({ ok: true, version: 'v2', settings: sizeChanged }, read, baseline), false);

  // Concurrent assistant.line_height change must NOT auto-retry.
  const lhChanged = structuredClone(settings);
  lhChanged.regions.assistant.line_height = 1.9;
  assert.equal(matchesAppearanceBase({ ok: true, version: 'v2', settings: lhChanged }, read, baseline), false);

  // Concurrent regions.user change must NOT auto-retry.
  const userChanged = structuredClone(settings);
  userChanged.regions.user.color = '#123456';
  assert.equal(matchesAppearanceBase({ ok: true, version: 'v2', settings: userChanged }, read, baseline), false);
});

test('contacts.mjs update path promotes updated CAS revisions before commitModels', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../../Program/contacts/contacts.mjs'), 'utf8');
  const idx = src.indexOf('const updated=await store.update(p);');
  assert.ok(idx > 0, 'store.update return value must be captured');
  // History bookkeeping can move the assignments. Only the first model
  // commit in this save path bounds the revision updates.
  const commit = src.indexOf('await commitModels(c.id);', idx);
  const end = src.indexOf('}catch(', idx);
  assert.ok(commit > idx && commit < end, 'model commit must follow the update in the same save path');
  const block = src.slice(idx, commit);
  assert.match(block, /mine\.contact=updated;/);
  assert.match(block, /mine\.prompt=prompt;/);
  assert.match(block, /mine\.promptHash=updated\.prompt_hash\|\|mine\.promptHash;/);
  assert.match(block, /mine\.avatarChanged=false;/);
  assert.match(block, /mine\.avatarRotationChanged=false;/);
});
