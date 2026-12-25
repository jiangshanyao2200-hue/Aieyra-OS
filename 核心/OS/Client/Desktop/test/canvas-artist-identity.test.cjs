const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');

test('Iris is a canvas identity, preserving project aliases and the stable owner', async () => {
  const {artistAlias,artistIdentity,artistId} = await import('../../../Program/workspace/artist-identity.mjs');
  const {createScene,domainId} = await import('../../../Program/workspace/scene.mjs');
  assert.equal(artistAlias(),'Iris');
  assert.equal(artistAlias('绘图专家'),'Iris');
  assert.equal(artistAlias('墨青'),'墨青');
  assert.equal(domainId,'artist-default');
  assert.equal(createScene('project').expert.id,artistId);
  const data=fs.readFileSync(new URL(artistIdentity.avatar));
  assert.equal(data.readUInt32BE(16),384);
  assert.equal(data.readUInt32BE(20),384);
});
test('generation, cancellation and warnings map to existing Halo phases', async () => {
  const {artistPhase} = await import('../../../Program/workspace/artist-identity.mjs');
  assert.deepEqual(['active','stopping','warn','ready','idle'].map(artistPhase),['tool','waiting','error','idle','idle']);
});
