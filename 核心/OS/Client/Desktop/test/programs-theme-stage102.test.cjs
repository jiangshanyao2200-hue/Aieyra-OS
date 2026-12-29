'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createServers, sanitizeProbeSample, PROBE } = require('../../../Program/os/servers/service.cjs');
const { createServersProgram } = require('../../../Program/os/servers/desktop.cjs');
const { themeCssSafe } = require('../../../Theme/runtime/settings.cjs');
const { readPortfolio } = require('../../../Program/operations/reader.cjs');
const { chooseProfiles } = require('../../../Program/operations/ssh-profiles.cjs');
const { readOrder, writeOrder } = require('../../../Program/workspace/order-records.cjs');

test('servers sanitizeProbeSample allowlists fields, bounds arrays, strips control chars, and rejects prototypes', () => {
  const dirty = {
    cpu: '42.56',
    cores: 16,
    mem_total_kb: 1024,
    mem_avail_kb: 512,
    disks: Array.from({ length: 50 }, (_, i) => ({ mount: `/mnt/\x07disk${i}`, total_kb: 100, used_kb: 50 })),
    top: Array.from({ length: 40 }, (_, i) => ({ pid: i + 1, cpu: 12.34, mem: 3.2, name: `proc\n${i}` })),
    containers: Array.from({ length: 100 }, (_, i) => ({ name: `box\r${i}`, status: 'Up 2h\x1b' })),
    host: 'prod\x00host\n'.repeat(30),
    evilExtraField: 'should-be-dropped',
    __proto__: { polluted: true },
  };
  const clean = sanitizeProbeSample(dirty);
  assert.equal(clean.cpu, 42.6);
  assert.equal(clean.disks.length, 32);
  assert.equal(clean.top.length, 16);
  assert.equal(clean.containers.length, 64);
  assert.equal(clean.disks[0].mount, '/mnt/disk0');
  assert.equal(clean.top[0].name, 'proc0');
  assert.equal(clean.containers[0].name, 'box0');
  assert.equal(clean.containers[0].status, 'Up 2h');
  assert.equal(clean.host.length, 120);
  assert.equal('evilExtraField' in clean, false);
  assert.match(PROBE, /\\001-\\037/);
});

test('servers desktop rejects UNC/device avatar paths and service validates persisted image data URLs', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage102-srv-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const srv = createServers({ dataDir: tmpDir });
  const saved = await srv.call({ action: 'save', name: 'box', host: '10.0.0.2', port: 22, user: 'ops', auth: 'agent' });
  const id = saved.server.id;

  // Corrupt persisted .image with non-data-URL payload -> pub() must not return it
  const serversDir = path.join(tmpDir, 'servers');
  fs.writeFileSync(path.join(serversDir, id + '.image'), 'https://evil.example/x.svg', 'utf8');
  const listed = await srv.call({ action: 'list' });
  assert.equal(listed.servers[0].image, '');

  // Desktop avatar pick rejects UNC & device paths cleanly
  for (const badPath of ['\\\\server\\share\\a.png', '//server/share/a.png', '\\\\?\\C:\\a.png']) {
    const prog = createServersProgram({
      dataDir: tmpDir,
      pickImage: async () => ({ canceled: false, filePaths: [badPath] }),
    });
    await assert.rejects(() => prog.user({ action: 'image_pick', id }), /普通图片文件/);
    prog.close();
  }
  srv.close();
});

test('Theme settings layoutVariables blocks Program & Center layout variables from theme_css overrides', () => {
  // --ws-split (Program/workspace), --launch-size / --iris-left (Program/os), etc. must not be overridable by theme_css
  const sampleBlocked = [
    ':root { --ws-split: 999px; }',
    ':root { --launch-size: 999px; }',
    ':root { --iris-left: 999px; }',
  ];
  for (const css of sampleBlocked) {
    assert.equal(themeCssSafe(css), false, `expected themeCssSafe to reject ${css}`);
  }
  assert.equal(themeCssSafe(':root { color: #ffaa00; }'), true);
});

test('operations reader and ssh-profiles reject UNC paths and read valid bounded files', async (t) => {
  const resUnc = await readPortfolio('\\\\evil-host\\share');
  assert.equal(resUnc.ok, false);

  const profUnc = await chooseProfiles(async () => ({ canceled: false, filePaths: ['//evil-host/share/config'] }));
  assert.equal(profUnc.ok, false);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage102-ssh-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  const sshCfg = path.join(tmpDir, 'config');
  fs.writeFileSync(sshCfg, 'Host app1\n  HostName 192.168.1.50\n  User deploy\n  Port 2222\n', 'utf8');
  const okProf = await chooseProfiles(async () => ({ canceled: false, filePaths: [sshCfg] }));
  assert.equal(okProf.ok, true);
  assert.equal(okProf.items.length, 1);
  assert.equal(okProf.items[0].alias, 'app1');
  assert.equal(okProf.items[0].port, 2222);
});

test('workspace order-records round-trips via single-fd O_NOFOLLOW bounded read and transfer caps deep drops', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage102-ord-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  const orderFile = path.join(tmpDir, 'order-1.json');
  const job = {
    projectId: 'proj-1',
    id: 'ord-1',
    owner: { project_id: 'proj-1', actor_id: 'artist-default', session_id: 'sess-1', region_id: 'artist-default' },
    prompt: 'draw a mountain',
    state: 'done',
    started: 1700000000000,
    changed: 1700000001000,
    artifactId: 'art-1',
    coord: { x: 0, y: 0 },
    model: { profile_id: 'p1', model_id: 'm1', config_revision: 'r1' },
  };
  const ok = await writeOrder(orderFile, job);
  assert.equal(ok, true);
  const loaded = await readOrder(orderFile, 'proj-1', 'ord-1');
  assert.equal(loaded.prompt, 'draw a mountain');

  const { imageDrops } = await import(pathToFileURL(path.resolve(__dirname, '../../../Program/workspace/transfer.mjs')).href);
  // Build a deeply nested synthetic directory > depth 8
  function makeDir(depth) {
    let readOnce = false;
    return {
      isDirectory: true,
      isFile: false,
      name: `d${depth}`,
      createReader() {
        return {
          readEntries(cb) {
            if (readOnce) return cb([]);
            readOnce = true;
            if (depth >= 12) return cb([{ isFile: true, isDirectory: false, name: 'deep.png', file: f => f({ name: 'deep.png' }) }]);
            cb([makeDir(depth + 1)]);
          },
        };
      },
    };
  }
  const groups = await imageDrops({
    items: [{ kind: 'file', webkitGetAsEntry: () => makeDir(0) }],
    files: [],
  });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].files.length, 0);
  assert.ok(groups[0].errors.some(e => /层级/.test(e.error)));
});
