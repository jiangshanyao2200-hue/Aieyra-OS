'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('../../../Contracts/official-services.json');

test('renderer service mirror stays identical to the public directory', async () => {
  const {default: mirror} = await import('../../../Contracts/official-services.mjs');
  assert.deepEqual(mirror, source);
  const changed = {...source, schema: 'fixture-only'};
  assert.notDeepEqual(mirror, changed);
});
