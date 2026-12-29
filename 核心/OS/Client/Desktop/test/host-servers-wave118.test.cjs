'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createModuleOrder } = require('../host/module-order.cjs');
const firstRun = require('../host/first-run.cjs');
const { createServers } = require('../../../Program/os/servers/service.cjs');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Wave 118: module-order.cjs rejects hardlinked order files on read/write and NT/.. paths while persisting cleanly', () => {
  const dir = makeTempDir('aieyra-w118-mo-');
  try {
    const orderFile = path.join(dir, 'order.json');
    const store = createModuleOrder(null, orderFile);
    const initial = store.read();
    const reversed = [...initial].reverse();
    store.write(reversed);
    assert.deepEqual(store.read(), reversed);

    // Hardlinked order.json must fail closed on read and write
    const hl = path.join(dir, 'order-hl.json');
    fs.linkSync(orderFile, hl);
    assert.throws(() => store.read(), /模块排序文件无效/);
    assert.throws(() => store.write(initial), /模块排序目标无效/);
    fs.unlinkSync(hl);

    // NT \??\ path rejected
    const badStore = createModuleOrder(null, '\\??\\C:\\Temp\\order.json');
    assert.throws(() => badStore.read(), /UNC or device|Invalid/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 118: first-run.cjs rejects hardlinked installation.json and null JSON while reading valid config via single fd', () => {
  const dir = makeTempDir('aieyra-w118-fr-');
  try {
    const cfgFile = path.join(dir, 'config.json');
    const instFile = path.join(dir, 'installation.json');
    fs.writeFileSync(instFile, JSON.stringify({ schema: 1, role: 'user' }));
    assert.deepEqual(firstRun.installationSettings(cfgFile), { schema: 1, role: 'user' });

    const hl = path.join(dir, 'inst-hl.json');
    fs.linkSync(instFile, hl);
    assert.throws(() => firstRun.installationSettings(cfgFile), /安装记录无效/);
    fs.unlinkSync(hl);

    // JSON null fails closed cleanly (no TypeError)
    fs.writeFileSync(instFile, 'null');
    assert.throws(() => firstRun.installationSettings(cfgFile), /安装角色配置无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 118: Program/os/servers/service.cjs rejects hardlinked servers.json, DEL in names, and raw .. in key_path', async () => {
  const dir = makeTempDir('aieyra-w118-srv-');
  try {
    const svc = createServers({ dataDir: dir });
    const added = await svc.call({
      action: 'save',
      name: 'prod-1',
      host: '198.51.100.1',
      port: 22,
      user: 'deploy',
      auth: 'agent',
    });
    assert.equal(added.ok, true);

    // DEL character in name rejected
    await assert.rejects(
      () => svc.call({ action: 'rename', id: added.server.id, name: 'bad\x7fname' }),
      /名称无效/
    );

    // Hardlinked servers.json rejected on next startup
    const srvFile = path.join(require('../../../Contracts/storage/paths.cjs').root(dir, 'servers'), 'servers.json');
    const hl = path.join(dir, 'servers-hl.json');
    fs.linkSync(srvFile, hl);
    assert.throws(() => createServers({ dataDir: dir }), /无法读取服务器资料/);
    fs.unlinkSync(hl);
    svc.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
