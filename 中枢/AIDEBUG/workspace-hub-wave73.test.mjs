import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createWorkspaceMonitor } from './workspace-monitor.mjs';
import { goBuildTags } from './hub.mjs';

test('createWorkspaceMonitor.close() during in-flight scan does not leak watchers or spawn post-close scans', async () => {
  let watchCount = 0;
  let stopCount = 0;
  let scanCount = 0;
  let resolveScan;

  const watch = () => {
    watchCount++;
    const stop = () => {
      stopCount++;
    };
    stop.ensureRunsWatch = () => {};
    return stop;
  };
  const scan = () => {
    scanCount++;
    return new Promise((resolve) => {
      resolveScan = resolve;
    });
  };
  const monitor = createWorkspaceMonitor(
    { snapshotPath: 'snap.json', exe: 'os.exe' },
    { scan, watch, stat: () => '1/1/1/1', now: () => 1000 },
  );

  const pendingRead = monitor.read();
  assert.equal(watchCount, 1);
  assert.equal(scanCount, 1);

  monitor.close();
  assert.equal(stopCount, 1);

  resolveScan({ status: { workspace: { revision: 2 } } });
  const result = await pendingRead;
  assert.equal(result, null);
  assert.equal(watchCount, 1, 'close() must prevent probe() from recreating watchers');
  assert.equal(scanCount, 1, 'close() must prevent post-close scan retries');
  assert.equal(monitor.current(), null);
  assert.equal(await monitor.read(), null);
  assert.equal(watchCount, 1);
});

test('goBuildTags passes (edition, editionsDir) in correct order and emits no_official_programs tag when omitted', async (t) => {
  // Real research edition includes official-programs -> empty tags.
  assert.deepEqual(goBuildTags('research'), []);

  // Synthetic editions directory omitting official-programs -> emits -tags=aieyra_no_official_programs.
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-editions-w73-'));
  t.after(() => fs.rm(tmpDir, { recursive: true, force: true }));
  await fs.writeFile(
    path.join(tmpDir, 'modules.json'),
    JSON.stringify({
      schema: 1,
      dockOrder: [],
      modules: [
        { id: 'core', title: 'Core', ring: 0, roots: [], requires: [], capabilities: [] },
        { id: 'official-programs', title: 'Official', ring: 1, roots: [], requires: ['core'], capabilities: [] },
      ],
    }),
  );
  await fs.writeFile(
    path.join(tmpDir, 'research.json'),
    JSON.stringify({
      schema: 1,
      id: 'research',
      title: 'Minimal Research',
      product: 'Aieyra OS',
      brandHtml: 'Aieyra',
      exe: 'Aieyra OS.exe',
      appId: 'cn.aieyra.os',
      profile: { installation: 'AieyraOS-PublicSource', coreData: 'CoreData', locator: 'profile.json' },
      output: '.',
      modules: ['core'],
    }),
  );
  assert.deepEqual(goBuildTags('research', tmpDir), ['-tags=aieyra_no_official_programs']);
});
