'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const OS_ROOT = path.resolve(__dirname, '../../..');
const { createServers } = require(path.join(OS_ROOT, 'Program/os/servers/service.cjs'));

// Minimal 1x1 valid PNG (67 bytes)
const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

test('Stage 125: workspace desktop-store regenerates 0-byte/corrupt .preview and blocks symlink .preview', async () => {
  const { createCanvasStore } = require(path.join(OS_ROOT, 'Program/workspace/desktop-store.cjs'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage125-ws-'));
  try {
    let decodeCalls = 0;
    const store = createCanvasStore({
      dataRoot: dir,
      decodeImage: () => {
        decodeCalls++;
        return { data: VALID_PNG, width: 1, height: 1 };
      },
    });
    const opened = await store.open({});
    const id = opened.current;
    const saved = await store.importBytes(id, VALID_PNG, 'img.png');
    const imgFile = await store.media(id, saved.file);
    const previewFile = imgFile + '.preview';

    // 1) 0-byte .preview cache must regenerate instead of returning broken empty data URL.
    const beforeZero = decodeCalls;
    fs.writeFileSync(previewFile, Buffer.alloc(0));
    const p1 = await store.preview(id, saved.file, false);
    assert.equal(decodeCalls, beforeZero + 1);
    assert.equal(p1.url, 'data:image/png;base64,' + VALID_PNG.toString('base64'));

    // 2) Corrupt non-PNG .preview bytes must regenerate instead of serving garbage.
    const beforeCorrupt = decodeCalls;
    fs.writeFileSync(previewFile, Buffer.from('not-a-png-file-at-all'));
    const p2 = await store.preview(id, saved.file, false);
    assert.equal(decodeCalls, beforeCorrupt + 1);
    assert.equal(p2.url, 'data:image/png;base64,' + VALID_PNG.toString('base64'));

    // 3) Symlinked .preview on POSIX must NOT leak external file bytes.
    if (process.platform !== 'win32') {
      const secretFile = path.join(dir, 'secret.txt');
      fs.writeFileSync(secretFile, 'SUPER_SECRET_LEAK');
      fs.unlinkSync(previewFile);
      fs.symlinkSync(secretFile, previewFile);
      const p3 = await store.preview(id, saved.file, false).catch(() => ({ url: '' }));
      assert.equal((p3.url || '').includes(Buffer.from('SUPER_SECRET_LEAK').toString('base64')), false);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Stage 125: snapshots.cjs and project-index.cjs use bigint lstat/fstat inode verification', () => {
  const snapSrc = fs.readFileSync(path.join(OS_ROOT, 'Program/workspace/snapshots.cjs'), 'utf8');
  const projSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/host/project-index.cjs'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(OS_ROOT, 'Program/workspace/desktop-store.cjs'), 'utf8');
  assert.match(snapSrc, /fs\.lstat\(file,\{bigint:true\}\)/);
  assert.match(snapSrc, /fh\.stat\(\{bigint:true\}\)/);
  assert.match(projSrc, /fs\.lstat\(file,\{bigint:true\}\)/);
  assert.match(projSrc, /handle\.stat\(\{bigint:true\}\)/);
  assert.match(storeSrc, /fst\.dev!==original\.dev\|\|fst\.ino!==original\.ino/);
});

test('Stage 125: isolatedHTML handles <frameset> documents with null parsed.body without throwing', async () => {
  const mod = await import(pathToFileURL(path.join(OS_ROOT, 'Client/Desktop/ui/html-document.mjs')).href);
  const prevParser = globalThis.DOMParser;
  const prevDoc = globalThis.document;
  try {
    globalThis.document = { body: null, getElementById: () => null };
    globalThis.DOMParser = class FakeDOMParser {
      parseFromString() {
        const doc = {
          body: { tagName: 'FRAMESET', innerHTML: '<frame>', remove() { doc.body = null; } },
          querySelectorAll(sel) {
            if (sel.includes('frameset') && doc.body) return [doc.body];
            return [];
          },
          createElement: () => ({ className: '', append() {} }),
        };
        return doc;
      }
    };
    const out = mod.isolatedHTML('<frameset><frame src="https://evil.example"></frameset>');
    assert.match(out, /^<!doctype html>.*<body><\/body><\/html>$/);
  } finally {
    globalThis.DOMParser = prevParser;
    globalThis.document = prevDoc;
  }
  const digestSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/ui/tool-digest.mjs'), 'utf8');
  assert.match(digestSrc, /if\(parsed\.body\)\{/);
});

test('Stage 125: report-surface skips modal DIALOG/popover, conversation sends ok:false draft_prepared & guards settingsEpoch', () => {
  const rsSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/ui/report-surface.mjs'), 'utf8');
  assert.match(rsSrc, /const suspended=new Set\(\);/);
  assert.match(rsSrc, /\['SCRIPT','STYLE','LINK','DIALOG'\]\.includes\(node\.tagName\)\|\|node\.matches\?\.\('\[popover\]'\)/);
  assert.match(rsSrc, /document\.querySelector\?\.\('dialog:modal'\)/);

  const convSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/ui/conversation.mjs'), 'utf8');
  // catch(e) must NOT clear closingDraft before draft_prepared IPC is sent.
  assert.match(convSrc, /catch\(e\)\{error\(e\.message\);\}\s*if\(closingDraft\?\.id!==event\.id\)return;\s*try\{check\(await api\.conversation\(\{action:'draft_prepared',id:event\.id,ok\}\)\);\}\s*catch\{resumeDraft\(event\.id\);return;\}\s*if\(!ok\)resumeDraft\(event\.id\);/);
  assert.match(convSrc, /let settingsEpoch=0;/);
  assert.match(convSrc, /if\(closed\|\|ticket!==settingsEpoch\)return;/);

  const shSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/ui/shell-workspace.mjs'), 'utf8');
  assert.match(shSrc, /bind\(nextScope,nextRow,nextVisible\)\{\s*if\(closed\)return;/);
  assert.match(shSrc, /const startScope=scopeKey;/);
  assert.match(shSrc, /if\(closed\|\|scopeKey!==startScope\)return;/);

  const askSrc = fs.readFileSync(path.join(OS_ROOT, 'Client/Desktop/ui/ask-user.mjs'), 'utf8');
  assert.match(askSrc, /const withdrawn=new Set\(\),withdrawing=new Set\(\);/);
  assert.match(askSrc, /row\.button\.disabled=!!m\.transport\|\|withdrawing\.has\(m\.id\);/);
  assert.match(askSrc, /pendingCount=Math\.max\(0,pendingCount-1\);paintCount\(\);/);
  assert.match(askSrc, /return \{update,close\};/);
});

test('Stage 125: SSH servers service rejects prototype-key IDs, uses bigint/ancestor checks, and app-servers hardens xterm/close', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage125-srv-'));
  try {
    const srvDir = path.join(dir, 'servers');
    fs.mkdirSync(srvDir, { recursive: true });
    // 1) Prototype property name as server ID in servers.json must be rejected.
    fs.writeFileSync(path.join(srvDir, 'servers.json'), JSON.stringify({
      servers: [{ id: 'constructor', name: 'bad', host: '127.0.0.1', port: 22, user: 'u', auth: 'key', revision: 1 }],
    }));
    assert.throws(() => createServers({ dataDir: dir }), /服务器索引异常/);

    // 2) Valid server lifecycle: set image -> image_clear unlinks regular file cleanly.
    fs.writeFileSync(path.join(srvDir, 'servers.json'), JSON.stringify({ servers: [] }));
    const srv = createServers({
      dataDir: dir,
      safeStorage: {
        isEncryptionAvailable: () => true,
        encryptString: s => Buffer.from('enc:' + s, 'utf8'),
        decryptString: b => b.toString('utf8').replace(/^enc:/, ''),
      },
    });
    const saved = await srv.call({ action: 'save', name: 'box1', host: '10.0.0.1', port: 22, user: 'ops', auth: 'password', secret: 'pw123' });
    assert.equal(saved.ok, true);
    const id = saved.server.id;
    const pngDataUrl = 'data:image/png;base64,' + VALID_PNG.toString('base64');
    const imgRes = await srv.call({ action: 'image_data', id, data: pngDataUrl });
    assert.equal(imgRes.ok, true);
    assert.equal(fs.existsSync(path.join(srvDir, id + '.image')), true);
    const cleared = await srv.call({ action: 'image_clear', id });
    assert.equal(cleared.ok, true);
    assert.equal(fs.existsSync(path.join(srvDir, id + '.image')), false);
    srv.close();

    // 3) Symlinked servers/ directory on POSIX must be rejected.
    if (process.platform !== 'win32') {
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'stage125-srv-out-'));
      const symData = fs.mkdtempSync(path.join(os.tmpdir(), 'stage125-srv-sym-'));
      try {
        fs.writeFileSync(path.join(outside, 'servers.json'), JSON.stringify({ servers: [] }));
        fs.symlinkSync(outside, path.join(symData, 'servers'));
        assert.throws(() => createServers({ dataDir: symData }));
      } finally {
        fs.rmSync(outside, { recursive: true, force: true });
        fs.rmSync(symData, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const appSrc = fs.readFileSync(path.join(OS_ROOT, 'Program/os/servers/app-servers.mjs'), 'utf8');
  assert.match(appSrc, /linkHandler:\{activate\(\)\{\}\}/);
  assert.match(appSrc, /for\(const oscId of \[0,1,2,8,52\]\)current\.parser\?\.registerOscHandler\?\.\(oscId,\(\)=>true\);/);
  assert.match(appSrc, /close\(\)\{\s*closeTerminal\(\);clearTimeout\(revealTimer\);/);
});
