'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

async function createFixture(t) {
  const {createContactStore} = await import('../../../Program/contacts/contacts.mjs');
  const contact = {id: 'temp', avatar_rev: 1};
  const state = {rows: [contact], reads: 0, requests: 0, notices: []};
  let resolveImage, started;
  const image = new Promise(resolve => { resolveImage = resolve; });
  const reading = new Promise(resolve => { started = resolve; });
  const store = createContactStore({
    async conversation({action}) {
      if (action === 'contacts') { state.reads++; return state.rows; }
      if (action === 'groups') return [];
      assert.equal(action, 'contact_avatar');
      state.requests++;
      if (state.requests > 1) return {avatar_rev: 2, avatar: 'new'};
      started();
      return image;
    }
  }, {
    doc: new EventTarget(),
    onError: message => state.notices.push(message)
  });
  t.after(() => store.close());
  await reading;
  const pending = store.loadAvatar(contact);
  const fail = async () => {
    resolveImage({ok: false, error: '联系人不存在或已删除'});
    await pending;
  };
  return {store, state, fail};
}

test('contact polling confirms a deletion when an avatar fails before the next poll', async t => {
  const {store, state, fail} = await createFixture(t);
  state.rows = [];
  await fail();
  assert.deepEqual(state.notices, []);
  assert.equal(store.find('temp'), undefined);
  assert.equal(state.requests, 1);
  assert.equal(state.reads, 2);
});

test('a delayed failure cannot reintroduce an already removed contact', async t => {
  const {store, state, fail} = await createFixture(t);
  state.rows = [];
  await store.refresh();
  const reads = state.reads;
  await fail();
  assert.deepEqual(state.notices, []);
  assert.equal(state.reads, reads);
  assert.equal(store.avatar('temp'), '');
});

test('the same failure for an existing contact stays visible and respects retry backoff', async t => {
  const {store, state, fail} = await createFixture(t);
  await fail();
  await store.refresh();
  assert.deepEqual(state.notices, ['联系人不存在或已删除']);
  assert.equal(state.requests, 1);
  assert.equal(store.find('temp').id, 'temp');
});

test('a newer avatar revision survives an older failure in flight', async t => {
  const {store, state, fail} = await createFixture(t);
  state.rows = [{id: 'temp', avatar_rev: 2}];
  await fail();
  await store.loadAvatar(state.rows[0]);
  assert.deepEqual(state.notices, []);
  assert.equal(store.avatar('temp'), 'new');
  assert.equal(state.requests, 2);
});

test('a suspended contact list never restarts polling after a pending failure', async t => {
  const {store, state, fail} = await createFixture(t);
  store.suspend();
  await fail();
  assert.deepEqual(state.notices, []);
  assert.equal(state.reads, 1);
});
