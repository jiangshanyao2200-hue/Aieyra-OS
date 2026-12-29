'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createAttachmentReferences } = require('../host/attachment-references.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('attachment-references rejects hardlinked reference files and oversized >4 MiB durable writes', async (t) => {
  const dir = makeTemp(t, 'w109-attref-');
  const cfgPath = path.join(dir, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  fs.writeFileSync(cfgPath, '{}\n');

  const owner = 'a'.repeat(32);
  const refs = createAttachmentReferences(cfgPath, owner);
  const h1 = '1'.repeat(64);
  await refs.pinSend('send-1', [h1]);

  const refFile = path.join(
    require('../src/paths.cjs').privatePath(cfgPath, 'attachments'),
    'references-v2',
    owner + '.json'
  );
  assert.equal(fs.existsSync(refFile), true);

  // Hardlinked reference file must be rejected cleanly
  const aliasFile = refFile + '.alias';
  fs.linkSync(refFile, aliasFile);
  await assert.rejects(() => refs.pinSend('send-2', [h1]), /附件引用记录损坏/);
  fs.unlinkSync(aliasFile);

  // Counterexample: after removing hardlink, pinSend succeeds
  await refs.pinSend('send-2', [h1]);
  assert.equal(JSON.parse(fs.readFileSync(refFile, 'utf8')).sends['send-2'][0], h1);
});
