'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const telemetryMod = require('../host/center-telemetry.cjs');
const {createCenterTelemetry, createHostTelemetryWriter} = telemetryMod;

function makeDeps(overrides = {}) {
 let clock = 1_798_280_000_000;
 let cpuCalls = 0;
 let statfsCalls = 0;
 let metricsCalls = 0;
 let netCalls = 0;
 const cpuSeq = overrides.cpuSeq || [
  [{model: 'Test CPU', times: {user: 100, nice: 0, sys: 50, idle: 850, irq: 0}}],
  [{model: 'Test CPU', times: {user: 200, nice: 0, sys: 100, idle: 1700, irq: 0}}],
  [{model: 'Test CPU', times: {user: 350, nice: 0, sys: 150, idle: 2500, irq: 0}}],
 ];
 const state = {
  now: () => clock,
  advance: ms => { clock += ms; },
  counts: () => ({cpuCalls, statfsCalls, metricsCalls, netCalls}),
  statfsImpl: overrides.statfs || (async () => ({blocks: 100_000_000, bavail: 40_000_000, bsize: 4096})),
  totalmemImpl: overrides.totalmem || (() => 16 * 1024 ** 3),
  freememImpl: overrides.freemem || (() => 8 * 1024 ** 3),
  netImpl: overrides.networkInterfaces || (() => ({
   lo: [{address: '127.0.0.1', family: 'IPv4', internal: true, mac: '00:00:00:00:00:00'}],
   eth0: [{address: '192.168.10.42', family: 'IPv4', internal: false, mac: 'aa:bb:cc:dd:ee:ff'}],
  })),
  metricsImpl: overrides.getAppMetrics || (() => [
   {pid: 100, type: 'Browser', cpu: {percentCPUUsage: 4.5}, memory: {workingSetSize: 256 * 1024}},
  ]),
  displaysImpl: overrides.getAllDisplays || (() => [
   {size: {width: 1920, height: 1080}, scaleFactor: 1.25, displayFrequency: 60},
  ]),
  gpuImpl: overrides.getGPUInfo || (async () => ({
   gpuDevice: [{vendorId: 0x10de, deviceId: 0x2684, deviceString: 'Test GPU', active: true}],
  })),
 };
 const deps = {
  app: {
   getGPUInfo: (...args) => state.gpuImpl(...args),
   getAppMetrics: () => { metricsCalls++; return state.metricsImpl(); },
  },
  screen: {
   getAllDisplays: () => state.displaysImpl(),
  },
  dataDir: 'C:\\Users\\private-user\\AppData\\Local\\AieyraOS-PublicSource\\CoreData',
  minIntervalMs: overrides.minIntervalMs ?? 1000,
  now: state.now,
  fs: {
   statfs: async dir => { statfsCalls++; return state.statfsImpl(dir); },
  },
  os: {
   cpus: () => { const idx = Math.min(cpuCalls++, cpuSeq.length - 1); return cpuSeq[idx]; },
   totalmem: () => state.totalmemImpl(),
   freemem: () => state.freememImpl(),
   availableParallelism: () => 8,
   platform: () => 'win32',
   version: () => 'Windows 11',
   release: () => '10.0.26100',
   arch: () => 'x64',
   uptime: () => 7200,
   networkInterfaces: () => { netCalls++; return state.netImpl(); },
  },
 };
 return {deps, state};
}

test('center-telemetry coalesces concurrent/burst samples via single-flight + TTL throttle and preserves warming CPU state', async () => {
 const {deps, state} = makeDeps({minIntervalMs: 1000});
 const sampleHost = createCenterTelemetry(deps);

 // Two concurrent calls + one burst call 100ms later must execute statfs & getAppMetrics only once.
 const [s1, s2] = await Promise.all([sampleHost(), sampleHost()]);
 assert.equal(s1.observedAt, s2.observedAt);
 assert.equal(s1.sources?.cpu?.state, 'warming', 'initial sample has no CPU delta yet and must report warming, not 0');
 assert.equal(s1.hardware.cpu.utilizationPercent, null);
 state.advance(100);
 const s3 = await sampleHost();
 assert.equal(s3.observedAt, s1.observedAt);
 assert.equal(s3.sampling?.cached, true);
 assert.equal(state.counts().statfsCalls, 1, 'concurrent and TTL burst calls must share one statfs');
 assert.equal(state.counts().metricsCalls, 1, 'concurrent and TTL burst calls must share one getAppMetrics');

 // After TTL elapses, a fresh sample runs and computes a measured CPU utilization.
 state.advance(1100);
 const s4 = await sampleHost();
 assert.equal(state.counts().statfsCalls, 2);
 assert.equal(s4.sampling?.cached, false);
 assert.equal(s4.sources?.cpu?.state, 'measured');
 assert.equal(Math.round(s4.hardware.cpu.utilizationPercent), 15);
 assert.equal(s4.resourceState, 'pass');
 assert.deepEqual(s4.anomalies, []);
});

test('center-telemetry classifies storage, network and resource anomalies without turning missing sensors into 0 or leaking IPs/paths', async () => {
 // 1) Critical disk space + offline external network + high memory + high RSS.
 const {deps, state} = makeDeps({
  minIntervalMs: 0,
  statfs: async () => ({blocks: 25_000_000, bavail: 100_000, bsize: 4096}), // ~100GB total, ~400MB free
  totalmem: () => 16 * 1024 ** 3,
  freemem: () => 256 * 1024 ** 2, // 256MB free (98.4% used)
  networkInterfaces: () => ({
   lo: [{address: '127.0.0.1', family: 'IPv4', internal: true, mac: '00:00:00:00:00:00'}],
  }),
  getAppMetrics: () => [
   {pid: 10, type: 'Browser', cpu: {percentCPUUsage: 12}, memory: {workingSetSize: 5 * 1024 * 1024}}, // 5 GiB RSS
  ],
 });
 const sampleHost = createCenterTelemetry(deps);
 const bad = await sampleHost();
 assert.equal(bad.resourceState, 'fail');
 assert.equal(bad.network?.externalInterfaces, 0);
 assert.equal(bad.network?.loopbackUp, true);
 assert.ok(bad.hardware.disk.usedPercent > 99);
 const codes = new Set(bad.anomalies.map(a => a.code));
 assert.ok(codes.has('disk_critical'), 'must flag critical storage anomaly');
 assert.ok(codes.has('network_offline'), 'must flag offline external network');
 assert.ok(codes.has('memory_critical'), 'must flag critical memory pressure');
 assert.ok(codes.has('process_rss_high'), 'must flag excessive process RSS');

 // Privacy check: no IP, MAC, or private filesystem path in sample output.
 const serialized = JSON.stringify(bad);
 for (const secret of ['127.0.0.1', '192.168.', '00:00:00', 'aa:bb:cc', 'private-user', 'AppData']) {
  assert.ok(!serialized.includes(secret), 'center-telemetry leaked private detail: ' + secret);
 }

 // 2) Unavailable / zero-block statfs, failing getAppMetrics & failing networkInterfaces -> stay null/unavailable, NEVER 0.
 state.statfsImpl = async () => ({blocks: 0, bavail: 0, bsize: 4096});
 state.metricsImpl = () => { throw Object.assign(Error('metrics unavailable'), {code: 'EACCES'}); };
 state.netImpl = () => { throw Object.assign(Error('net unavailable'), {code: 'EPERM'}); };
 state.totalmemImpl = () => 0;
 state.freememImpl = () => 0;
 const unavail = await sampleHost();
 assert.equal(unavail.hardware.disk, null, 'zero-block statfs must become null, never 0-byte disk');
 assert.equal(unavail.sources.disk.state, 'unavailable');
 assert.equal(unavail.processCount, null, 'throwing getAppMetrics must return processCount=null, never 0');
 assert.equal(unavail.sources.processes.state, 'unavailable');
 assert.equal(unavail.network, null, 'throwing networkInterfaces must return network=null, never offline 0');
 assert.equal(unavail.sources.network.state, 'unavailable');
 assert.equal(unavail.hardware.memory.usedPercent, null);
 assert.equal(unavail.sources.memory.state, 'unavailable');
 assert.ok(unavail.anomalies.some(a => a.code === 'disk_unavailable'));
});

test('createHostTelemetryWriter bridges missing center/telemetry.json to runtime-telemetry.mjs with strict privacy allowlist', async () => {
 assert.equal(typeof createHostTelemetryWriter, 'function', 'center-telemetry.cjs must export createHostTelemetryWriter');
 const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-host-telemetry-'));
 try {
  const telemetryFile = path.join(tmpDir, 'center', 'telemetry.json');
  const runtimeMod = await import(pathToFileURL(path.resolve(__dirname, '../../../../../中枢/AIDEBUG/runtime-telemetry.mjs')).href);

  // 1) Before-write missing measurement proof: Center reads unknown state + empty freshness, never fake pass.
  const before = runtimeMod.readHostResourceTelemetry(tmpDir, {force: true});
  assert.equal(before.state, 'unknown');
  assert.equal(before.freshness, 'empty');

  // 2) Hostile/leaky inputs + real atomic write into isolated tmpDir/center/telemetry.json.
  const {deps} = makeDeps({minIntervalMs: 0});
  const baseSample = createCenterTelemetry(deps);
  const hostileSampler = async opts => {
   const s = await baseSample(opts);
   return {
    ...s,
    hardware: {
     ...s.hardware,
     cpu: {...s.hardware.cpu, model: 'AMD Ryzen C:\\Users\\secret-user\\keys\\id_rsa Bearer sk-1234567890'},
    },
    anomalies: [
     ...(s.anomalies || []),
     {code: 'disk_high', severity: 'warn', category: 'storage', value: 88, threshold: 85, detail: 'password=hunter2 /etc/shadow'},
    ],
    local_changes: {files: ['C:\\Users\\secret-user\\private.txt']},
    prompt: 'never persist prompts',
   };
  };

  const writer = createHostTelemetryWriter({
   sampleHost: hostileSampler,
   file: telemetryFile,
   buildId: 'not-a-valid-build-id/../../etc/passwd',
   appVersion: '0.9.1-research',
   intervalMs: 60_000,
   initialDelayMs: 60_000,
   autoStart: false,
  });
  try {
   const res = await writer.flush({force: true});
   assert.equal(res.ok, true);
   const raw = await fs.readFile(telemetryFile, 'utf8');
   const parsed = JSON.parse(raw);
   assert.equal(parsed.schema, 'aieyra.center-telemetry/1', 'must match subconscious.py and Center schema');
   assert.equal(parsed.observedAt, parsed.host.observedAt);
   assert.equal(parsed.buildId, null, 'invalid buildId must be rejected as null');
   assert.equal(parsed.appVersion, '0.9.1-research');
   assert.ok(Buffer.byteLength(raw, 'utf8') < 16 * 1024, 'payload must stay compact (<16KB)');

   // Strict privacy check: zero paths, tokens, passwords, prompts, or local_changes.
   for (const secret of ['secret-user', 'id_rsa', 'sk-1234567890', 'hunter2', '/etc/shadow', 'etc/passwd', 'never persist prompts', 'local_changes', '192.168.', 'aa:bb:cc']) {
    assert.ok(!raw.includes(secret), 'persisted telemetry.json leaked private detail: ' + secret);
   }

   // Zero leftover temp files in center/.
   const entries = await fs.readdir(path.join(tmpDir, 'center'));
   assert.deepEqual(entries, ['telemetry.json']);

   // Joint readback via Center runtime-telemetry.mjs with matching clock -> fresh & measured.
   const after = runtimeMod.readHostResourceTelemetry(tmpDir, {force: true, now: Date.parse(parsed.observedAt) + 5000});
   assert.equal(after.freshness, 'fresh');
   assert.equal(after.state, 'watch');
   assert.equal(after.resources.memoryUsedPercent, 50);
   assert.equal(after.storage.diskUsedPercent, 60);
   assert.equal(after.network.externalInterfaces, 1);
  } finally {
   await writer.close();
  }
 } finally {
  await fs.rm(tmpDir, {recursive: true, force: true});
 }
});

test('createHostTelemetryWriter handles write failures with exponential backoff, throttled reporting, and clean shutdown', async () => {
 assert.equal(typeof createHostTelemetryWriter, 'function');
 const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-host-telemetry-err-'));
 try {
  // 1) Simulated write failure (ENOSPC) -> no crash, exponential backoff, throttled report, clean recovery.
  const reports = [];
  let failCode = 'ENOSPC';
  let writeAttempts = 0;
  const {deps} = makeDeps({minIntervalMs: 0});
  const writer = createHostTelemetryWriter({
   sampleHost: createCenterTelemetry(deps),
   file: path.join(tmpDir, 'center', 'telemetry.json'),
   intervalMs: 60_000,
   maxBackoffMs: 300_000,
   autoStart: false,
   report: (phase, detail) => reports.push({phase, detail}),
   writeBytes: async (file, bytes) => {
    writeAttempts++;
    if (failCode) throw Object.assign(Error('disk full at C:\\Users\\alice\\secret'), {code: failCode});
    await fs.mkdir(path.dirname(file), {recursive: true});
    await fs.writeFile(file, bytes);
   },
  });
  try {
   const r1 = await writer.flush({force: true});
   const r2 = await writer.flush({force: true});
   assert.equal(r1.ok, false);
   assert.equal(r1.code, 'ENOSPC');
   assert.equal(r2.ok, false);
   assert.equal(writer.status().consecutiveFailures, 2);
   assert.equal(writer.status().nextIntervalMs, 240_000, 'backoff must double per consecutive failure');
   assert.equal(reports.length, 1, 'repeated identical failure code must be throttled, not flooded');
   assert.equal(reports[0].detail, 'ENOSPC', 'report detail must only contain safe code, never paths');

   // Error code changes -> report once more; backoff caps at maxBackoffMs.
   failCode = 'EACCES';
   await writer.flush({force: true});
   assert.equal(writer.status().nextIntervalMs, 300_000, 'backoff must cap at maxBackoffMs');
   assert.equal(reports.length, 2);
   assert.equal(reports[1].detail, 'EACCES');

   // Recovery resets failures and backoff.
   failCode = null;
   const rOk = await writer.flush({force: true});
   assert.equal(rOk.ok, true);
   assert.equal(writer.status().consecutiveFailures, 0);
   assert.equal(writer.status().nextIntervalMs, 60_000);
   assert.equal(writeAttempts, 4);
  } finally {
   await writer.close();
  }

  // 2) Real filesystem failure: target path is a directory -> fails cleanly with no leftover .tmp files.
  const dirTarget = path.join(tmpDir, 'bad-center', 'telemetry.json');
  await fs.mkdir(dirTarget, {recursive: true});
  const badWriter = createHostTelemetryWriter({
   sampleHost: createCenterTelemetry(deps),
   file: dirTarget,
   autoStart: false,
  });
  try {
   const badRes = await badWriter.flush({force: true});
   assert.equal(badRes.ok, false);
   const leftover = await fs.readdir(path.join(tmpDir, 'bad-center'));
   assert.deepEqual(leftover, ['telemetry.json'], 'failed atomic write must not leave .tmp files');
  } finally {
   await badWriter.close();
  }

  // 3) Clean shutdown aborts post-close write during an in-flight sample and rejects further flushes.
  let releaseSample;
  let wroteAfterClose = 0;
  const slowWriter = createHostTelemetryWriter({
   sampleHost: () => new Promise(resolve => {
    releaseSample = () => resolve({
     observedAt: '2026-12-26T10:00:00.000Z',
     resourceState: 'pass',
     sources: {},
     anomalies: [],
     hardware: {cpu: {}, memory: {}, disk: null, gpu: null, displays: null},
     network: null,
    });
   }),
   file: path.join(tmpDir, 'close-check', 'telemetry.json'),
   intervalMs: 20,
   initialDelayMs: 20,
   autoStart: true,
   writeBytes: async () => { wroteAfterClose++; },
  });
  const inflight = slowWriter.flush({force: true});
  const closing = slowWriter.close();
  releaseSample();
  const [flushRes] = await Promise.all([inflight, closing]);
  assert.equal(flushRes.ok, false);
  assert.equal(flushRes.skipped, 'closed');
  assert.equal(wroteAfterClose, 0, 'close() must prevent any late write from touching disk');
  const postClose = await slowWriter.flush({force: true});
  assert.equal(postClose.skipped, 'closed');
 } finally {
  await fs.rm(tmpDir, {recursive: true, force: true});
 }
});

test('createHostTelemetryWriter bounds burst CPU/IO overhead and main.cjs mounts it under hub.rpc without dead center keepalive', async () => {
 assert.equal(typeof createHostTelemetryWriter, 'function');
 const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-host-telemetry-io-'));
 try {
  let writes = 0;
  const {deps, state} = makeDeps({minIntervalMs: 15_000});
  const writer = createHostTelemetryWriter({
   sampleHost: createCenterTelemetry(deps),
   file: path.join(tmpDir, 'center', 'telemetry.json'),
   intervalMs: 60_000,
   autoStart: false,
   writeBytes: async (file, bytes) => {
    writes++;
    await fs.mkdir(path.dirname(file), {recursive: true});
    await fs.writeFile(file, bytes);
   },
  });
  try {
   // 20 concurrent burst calls -> single-flight coalesces to 1 sample & 1 disk write.
   const started = process.hrtime.bigint();
   await Promise.all(Array.from({length: 20}, () => writer.flush()));
   // Sequential burst inside minIntervalMs -> cached sample has unchanged observedAt -> skipped write (0 extra disk IO!).
   await writer.flush();
   await writer.flush();
   const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
   assert.equal(state.counts().statfsCalls, 1, 'burst must trigger only 1 statfs');
   assert.equal(writes, 1, 'unchanged cached sample must not rewrite telemetry.json');
   assert.ok(elapsedMs < 200, `burst overhead too high: ${elapsedMs.toFixed(2)}ms`);
  } finally {
   await writer.close();
  }

  // Static mount verification on Desktop/host/main.cjs: mounted under hub.rpc, closed via centerMonitor, no retired center keepalive.
  const mainSource = await fs.readFile(path.resolve(__dirname, '../host/main.cjs'), 'utf8');
  assert.match(mainSource, /createHostTelemetryWriter/, 'main.cjs must mount createHostTelemetryWriter');
  assert.match(mainSource, /edition\.can\('hub\.rpc'\)[\s\S]{0,600}createHostTelemetryWriter/, 'host telemetry writer must be gated by active hub.rpc capability');
  assert.match(mainSource, /centerMonitor\s*=\s*\{[\s\S]{0,160}hostTelemetry\.close\(\)/, 'host telemetry writer must be closed through centerMonitor during shutdown');
 } finally {
  await fs.rm(tmpDir, {recursive: true, force: true});
 }
});

test('sanitizeTelemetryPayload preserves critical anomalies, nodeId, watch state, GPU array, and IPv4/IPv6 network flags end-to-end into runtime-telemetry', async () => {
 const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-host-telemetry-crit-'));
 try {
  const telemetryFile = path.join(tmpDir, 'center', 'telemetry.json');
  const runtimeMod = await import(pathToFileURL(path.resolve(__dirname, '../../../../../中枢/AIDEBUG/runtime-telemetry.mjs')).href);

  // Critical disk (<1 GiB) + loopback down + IPv4 & IPv6 external interfaces + GPU array.
  const {deps} = makeDeps({
   minIntervalMs: 0,
   statfs: async () => ({blocks: 25_000_000, bavail: 100_000, bsize: 4096}),
   networkInterfaces: () => ({
    eth0: [
     {address: '192.168.10.42', family: 'IPv4', internal: false, mac: 'aa:bb:cc:dd:ee:ff'},
     {address: 'fe80::1', family: 'IPv6', internal: false, mac: 'aa:bb:cc:dd:ee:ff'},
    ],
   }),
   getGPUInfo: async () => ({
    gpuDevice: [{vendorId: 0x10de, deviceId: 0x2684, deviceString: 'NVIDIA RTX Test', active: true}],
   }),
  });
  const sampleHost = createCenterTelemetry(deps);
  // Prime GPU async refresh.
  await sampleHost({force: true});
  await new Promise(r => setTimeout(r, 10));

  const writer = createHostTelemetryWriter({
   sampleHost,
   file: telemetryFile,
   autoStart: false,
  });
  try {
   const res = await writer.flush({force: true});
   assert.equal(res.ok, true);
   const parsed = JSON.parse(await fs.readFile(telemetryFile, 'utf8'));
   assert.equal(parsed.host.resourceState, 'fail');
   assert.ok(Array.isArray(parsed.host.hardware.gpu), 'GPU array must survive sanitization');
   assert.equal(parsed.host.hardware.gpu.length, 1);
   assert.equal(parsed.host.hardware.gpu[0].name, 'NVIDIA RTX Test');
   assert.equal(parsed.host.hardware.gpu[0].active, true);
   assert.equal(parsed.host.network.state, 'online');
   assert.equal(parsed.host.network.ipv4Up, true);
   assert.equal(parsed.host.network.ipv6Up, true);
   assert.equal(parsed.host.network.loopbackUp, false);

   const diskAnom = parsed.host.anomalies.find(a => a.code === 'disk_critical');
   const loopAnom = parsed.host.anomalies.find(a => a.code === 'loopback_unavailable');
   assert.equal(diskAnom?.severity, 'critical', 'disk_critical must not be downgraded to warn');
   assert.equal(diskAnom?.nodeId, 'core.storage', 'disk_critical nodeId must be preserved');
   assert.equal(loopAnom?.severity, 'critical', 'loopback_unavailable must not be downgraded');
   assert.equal(loopAnom?.nodeId, 'core.provider', 'loopback_unavailable nodeId must be preserved');

   // End-to-end Center runtime-telemetry readback must keep state=fail, storage.state=fail, network.state=fail!
   const summary = runtimeMod.readHostResourceTelemetry(tmpDir, {force: true, now: Date.parse(parsed.observedAt) + 1000});
   assert.equal(summary.state, 'fail');
   assert.equal(summary.storage.state, 'fail');
   assert.equal(summary.network.state, 'fail');
   assert.equal(summary.network.ipv4Up, true);
   assert.equal(summary.network.ipv6Up, true);
   assert.equal(summary.anomalies.find(a => a.code === 'disk_critical')?.severity, 'critical');
   assert.equal(summary.anomalies.find(a => a.code === 'disk_critical')?.nodeId, 'core.storage');
  } finally {
   await writer.close();
  }
 } finally {
  await fs.rm(tmpDir, {recursive: true, force: true});
 }
});
