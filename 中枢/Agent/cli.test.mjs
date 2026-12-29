import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlags, BOOLEAN_FLAGS } from './cli.mjs';

test('parseFlags treats boolean flags as standalone switches without swallowing positional arguments', () => {
  const rpc = parseFlags(['shell', 'rpc', '--allow-live-write', 'workspace.send', '--args', '{"x":1}']);
  assert.deepEqual(rpc.positional, ['shell', 'rpc', 'workspace.send']);
  assert.equal(rpc.flags['allow-live-write'], true);
  assert.equal(rpc.flags.args, '{"x":1}');

  const growth = parseFlags(['eco', 'growth', '--no-local', '--profile-dir', '/tmp/p']);
  assert.deepEqual(growth.positional, ['eco', 'growth']);
  assert.equal(growth.flags['no-local'], true);
  assert.equal(growth.flags['profile-dir'], '/tmp/p');

  const turns = parseFlags(['brain', 'turns', '--pending', '--raw', 'extra-pos']);
  assert.deepEqual(turns.positional, ['brain', 'turns', 'extra-pos']);
  assert.equal(turns.flags.pending, true);
  assert.equal(turns.flags.raw, true);

  const eq = parseFlags(['eco', 'verify', '--run=false', '中枢/Agent/cli.mjs']);
  assert.deepEqual(eq.positional, ['eco', 'verify', '中枢/Agent/cli.mjs']);
  assert.equal(eq.flags.run, 'false');

  for (const key of ['run', 'allow-live-write', 'pending', 'raw', 'no-risk', 'no-local', 'enable-sandbox', 'realistic-models', 'no-stream', 'visible', 'replace']) {
    assert.equal(BOOLEAN_FLAGS.has(key), true, `missing boolean flag: ${key}`);
  }
});
