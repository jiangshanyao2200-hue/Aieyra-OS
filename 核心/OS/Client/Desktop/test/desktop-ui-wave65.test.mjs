import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PasteDraft } from '../ui/paste-blocks.mjs';
import { cssUrlValue, paintBackground } from '../ui/background.mjs';
import { createDecisionSession } from '../ui/ask-user.mjs';
import { setupAccount } from '../ui/account.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('PasteDraft handles literal paste-token text safely without crashing and preserves dangling-token integrity', () => {
  const draft = new PasteDraft();
  const literalText = 'error log near ⟦粘贴 99 · 5 行⟧ in output';
  const token = draft.pack(literalText, { literal: true });
  assert.notEqual(token, literalText, 'literal paste containing token syntax must be wrapped in an owned raw block');
  assert.equal(draft.expand(token), literalText);

  // Round-trip serialize/restore keeps raw block literal without falsely throwing.
  const meta = draft.serialize(token);
  const restored = new PasteDraft();
  restored.restore(token, meta);
  assert.equal(restored.expand(token), literalText);

  // Counterexample: an actually missing/unowned token still throws the integrity error.
  const broken = new PasteDraft();
  assert.throws(() => broken.expand('dangling ⟦粘贴 42 · 3 行⟧'), /粘贴块已失效/);
});

test('cssUrlValue and paintBackground escape quotes/backslashes and reject control-char injection', () => {
  assert.equal(cssUrlValue('https://cdn.example/a"b\\c.png'), 'url("https://cdn.example/a\\"b\\\\c.png")');
  assert.equal(cssUrlValue('x") red;\n--injected: 1'), '');
  assert.equal(cssUrlValue('data:image/png;base64,abc\r\n'), '');
  assert.equal(cssUrlValue('data:image/png;base64,abc\0'), '');

  const props = new Map();
  const classes = new Set();
  const body = {
    style: {
      setProperty: (k, v) => props.set(k, v),
      removeProperty: (k) => props.delete(k),
    },
    classList: {
      toggle: (cls, on) => (on ? classes.add(cls) : classes.delete(cls)),
      contains: (cls) => classes.has(cls),
    },
    ownerDocument: null,
  };

  paintBackground(body, { background: 'x") red;\n--evil:1' });
  assert.equal(classes.has('has-space-background'), false);
  assert.equal(props.has('--space-background'), false);

  paintBackground(body, { background: 'file:///C:/wall"paper\\1.png' });
  assert.equal(classes.has('has-space-background'), true);
  assert.equal(props.get('--space-background'), 'url("file:///C:/wall\\"paper\\\\1.png")');
});

test('ask-user decision session blocks choose and choose_submit while retry submission is locked', async () => {
  let attempts = 0;
  const sent = [];
  let lastFrame = null;
  const session = createDecisionSession(
    {
      askReply: async (p) => {
        attempts++;
        sent.push(p);
        if (attempts === 1) throw Error('network glitch');
        return { ok: true };
      },
      humanReply: async () => ({ ok: true }),
    },
    {
      check: (r) => r,
      onError: () => {},
      onReply: () => {},
      getEditor: () => ({ value: '', pastes: '', selection: [0, 0, 'none'] }),
      setEditor: () => {},
      readText: () => '',
      available: () => true,
      hasInput: () => false,
      openChat: () => {},
      openInput: () => {},
      onFrame: (f) => { lastFrame = f; },
      focusInput: () => {},
      focusLater: () => {},
    },
  );

  session.update({
    core_epoch: 'ep-1',
    session_id: 'sess-1',
    ask_requests: [{
      id: 'q1',
      prompt: 'Pick one',
      state: 'pending',
      options: [{ id: 'opt-a', label: 'A' }, { id: 'opt-b', label: 'B' }],
    }],
  });

  // Choose A and submit -> first attempt fails, locking the retry batch.
  assert.equal(await session.action('choose', 'opt-a'), true);
  await session.action('submit');
  assert.equal(attempts, 1);
  assert.equal(lastFrame?.locked, true);
  assert.equal(lastFrame?.selected, 'opt-a');

  // While locked for retry, choose and choose_submit for opt-b MUST be refused.
  assert.equal(await session.action('choose', 'opt-b'), false);
  assert.equal(await session.action('choose_submit', 'opt-b'), false);
  assert.equal(lastFrame?.selected, 'opt-a');

  // Retrying submit resends the exact original decision opt-a.
  await session.action('submit');
  assert.equal(attempts, 2);
  assert.equal(sent[0].option_id || sent[0].answer, sent[1].option_id || sent[1].answer);
  session.close();
});

test('setupAccount subscribes once, releases the account listener once and ignores late events', async () => {
  const listeners = new Set(), changes = [];
  let accountUnsubbed = 0;
  let profileCalls = 0;

  const nodes = new Map();
  const makeNode = (id) => {
    const n = {
      id,
      hidden: false,
      disabled: false,
      textContent: '',
      title: '',
      dataset: {},
      style: { setProperty: () => {} },
      attrs: new Map(),
      setAttribute(k, v) { this.attrs.set(k, v); },
      getAttribute(k) { return this.attrs.get(k); },
      hasAttribute(k) { return this.attrs.has(k); },
      removeAttribute(k) { this.attrs.delete(k); },
      append: () => {},
      replaceChildren: () => {},
      querySelector: () => ({ textContent: '' }),
      checkVisibility: () => false,
      focus: () => {},
    };
    nodes.set(id, n);
    return n;
  };
  const prevDoc = globalThis.document;
  globalThis.document = {
    getElementById: (id) => nodes.get(id) || makeNode(id),
    querySelectorAll: () => [],
    createElement: (tag) => makeNode(tag + '-' + Math.random()),
  };
  try {
    const api = {
      profile: async () => { profileCalls++; return { profile: { avatar: 'a.png' } }; },
      account: async () => ({ ok: true }),
      onSettingsChanged: () => assert.fail('Account updates must not subscribe to unrelated settings events'),
      onAccountChanged: (cb) => {
        listeners.add(cb);
        return () => { accountUnsubbed++; listeners.delete(cb); };
      },
    };
    const account = setupAccount(api, (r) => r, {
      view: () => ({ connections: [], models: [] }),
      call: async () => ({ ok: true }),
      accountChanged: id => changes.push(id),
      editModel: () => {},
      remove: () => {},
    });
    assert.equal(typeof account.close, 'function');
    assert.equal(listeners.size, 1);
    const [accountCb] = listeners;
    const login = { signedIn: true, user: { id: 17, username: '甲' } };
    accountCb(login);
    accountCb(login);
    assert.deepEqual(changes, ['17']);
    assert.equal(nodes.get('aieyra-name').textContent, '甲');
    account.close();
    account.close();
    assert.equal(listeners.size, 0);
    assert.equal(accountUnsubbed, 1);

    // A callback already queued by IPC can still arrive after unsubscription.
    accountCb({ signedIn: false });
    accountCb({ signedIn: true, user: { id: 22, username: '乙' } });
    await Promise.resolve();
    assert.deepEqual(changes, ['17']);
    assert.equal(nodes.get('aieyra-name').textContent, '甲');
    assert.equal(nodes.get('aieyra-account').dataset.signedIn, 'true');
    assert.equal(profileCalls, 0);
  } finally {
    globalThis.document = prevDoc;
  }
});

test('main.cjs, folded-surface.mjs, and program-agent-surface.mjs enforce reference routing and outbox/draft invariants', () => {
  const mainSrc = fs.readFileSync(path.join(__dirname, '../host/main.cjs'), 'utf8');
  assert.equal(mainSrc.includes("typeof ref.projectId==='string'"), true, 'main.cjs must forward canvas reference_reveal to workspace:foldedAction');

  const foldedSrc = fs.readFileSync(path.join(__dirname, '../ui/folded-surface.mjs'), 'utf8');
  assert.equal(foldedSrc.includes("if(ref&&typeof ref.projectId==='string')return;"), true, 'folded-surface must ignore canvas refs');
  assert.equal(foldedSrc.includes('item.web_reference?.id===ref.id'), true, 'folded-surface must match web_reference JSON id');

  const surfaceSrc = fs.readFileSync(path.join(__dirname, '../ui/program-agent-surface.mjs'), 'utf8');
  assert.equal(surfaceSrc.includes("const primaryOk=e.partner?.route==='single'?hasPeer:ids.has(e.request_id);"), true, 'single-route outbox without peer must not auto-confirm');
  assert.equal(surfaceSrc.includes('validateAttachments(draft?.draft?.attachments||[]);'), true, 'remote draft must validate attachments before persistence.accept');

  const connSrc = fs.readFileSync(path.join(__dirname, '../ui/connection.mjs'), 'utf8');
  assert.equal(connSrc.includes('pages.account?.close?.();'), true, 'connection.close must close account');
  assert.equal(connSrc.includes('pages.providers?.reset?.();'), true, 'connection.close must reset providers');
  assert.equal(connSrc.includes("window.removeEventListener?.('pagehide',close);"), true, 'connection.close must remove pagehide listener');
});
