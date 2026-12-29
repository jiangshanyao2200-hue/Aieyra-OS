// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; os; cpuTicks; sampleNetwork; classifyAnomalies; createCenterTelemetry; sanitizeTelemetryPayload; createHostTelemetryWriter
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/center-telemetry.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';

const defaultFs = require('node:fs/promises');
const defaultOs = require('node:os');

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const DEFAULT_MIN_INTERVAL_MS = 1000;
const GPU_RETRY_COOLDOWN_MS = 30_000;

function safeErrCode(error) {
 const raw = String(error?.code || error?.name || '').trim();
 return /^[A-Za-z0-9_.-]{1,48}$/.test(raw) ? raw : 'UNAVAILABLE';
}

function round2(n) {
 return Math.round(n * 100) / 100;
}

function cpuTicks(osMod) {
 let busy = 0, total = 0;
 const cores = osMod.cpus();
 if (!Array.isArray(cores) || cores.length === 0) return null;
 for (const entry of cores) {
  const times = entry?.times;
  if (!times) continue;
  const ticks = (times.user || 0) + (times.nice || 0) + (times.sys || 0) + (times.irq || 0);
  busy += ticks;
  total += ticks + (times.idle || 0);
 }
 return {cores, busy, total};
}

// Local interface counts only. Never emit IP addresses, MACs, SSIDs or interface names.
function sampleNetwork(osMod) {
 try {
  const table = osMod.networkInterfaces();
  if (!table || typeof table !== 'object') {
   return {network: null, source: {state: 'unavailable', code: 'EMPTY'}};
  }
  let externalInterfaces = 0;
  let ipv4Up = false;
  let ipv6Up = false;
  let loopbackUp = false;
  for (const entries of Object.values(table)) {
   if (!Array.isArray(entries)) continue;
   let hasExternal = false;
   for (const addr of entries) {
    if (!addr || typeof addr.address !== 'string' || !addr.address) continue;
    const fam = String(addr.family || '');
    if (addr.internal === true) {
     loopbackUp = true;
     continue;
    }
    hasExternal = true;
    if (fam === 'IPv4' || fam === '4') ipv4Up = true;
    else if (fam === 'IPv6' || fam === '6') ipv6Up = true;
   }
   if (hasExternal) externalInterfaces++;
  }
  return {
   network: {externalInterfaces, ipv4Up, ipv6Up, loopbackUp},
   source: {state: 'measured', code: null},
  };
 } catch (error) {
  return {network: null, source: {state: 'unavailable', code: safeErrCode(error)}};
 }
}

function classifyAnomalies({cpuPercent, memory, disk, network, processCount, totalResidentBytes, sources}) {
 const anomalies = [];
 // 1) Storage anomalies
 if (sources.disk.state === 'unavailable') {
  anomalies.push({
   code: 'disk_unavailable',
   category: 'storage',
   severity: 'warning',
   nodeId: 'core.storage',
   detail: `数据目录磁盘空间不可读(${sources.disk.code || 'UNAVAILABLE'})`,
  });
 } else if (disk) {
  if (disk.availableBytes < GIB || disk.usedPercent >= 95) {
   anomalies.push({
    code: 'disk_critical',
    category: 'storage',
    severity: 'critical',
    nodeId: 'core.storage',
    detail: `磁盘可用空间严重不足(已用 ${disk.usedPercent}%)`,
   });
  } else if (disk.availableBytes < 5 * GIB || disk.usedPercent >= 90) {
   anomalies.push({
    code: 'disk_low',
    category: 'storage',
    severity: 'warning',
    nodeId: 'core.storage',
    detail: `磁盘可用空间偏低(已用 ${disk.usedPercent}%)`,
   });
  }
 }

 // 2) Network anomalies
 if (sources.network.state === 'measured' && network) {
  if (!network.loopbackUp) {
   anomalies.push({
    code: 'loopback_unavailable',
    category: 'network',
    severity: 'critical',
    nodeId: 'core.provider',
    detail: '本机回环网络接口不可用',
   });
  }
  if (network.externalInterfaces === 0) {
   anomalies.push({
    code: 'network_offline',
    category: 'network',
    severity: 'warning',
    nodeId: 'core.provider',
    detail: '未检测到可用外部网络接口',
   });
  }
 }

 // 3) Host & process resource anomalies
 if (sources.memory.state === 'measured' && memory.usedPercent !== null) {
  if (memory.usedPercent >= 95 || memory.freeBytes < 512 * MIB) {
   anomalies.push({
    code: 'memory_critical',
    category: 'resource',
    severity: 'critical',
    nodeId: 'hub.desktop-host',
    detail: `系统内存严重紧张(已用 ${memory.usedPercent}%)`,
   });
  } else if (memory.usedPercent >= 90) {
   anomalies.push({
    code: 'memory_high',
    category: 'resource',
    severity: 'warning',
    nodeId: 'hub.desktop-host',
    detail: `系统内存占用偏高(已用 ${memory.usedPercent}%)`,
   });
  }
 }

 if (cpuPercent !== null && cpuPercent >= 92) {
  anomalies.push({
   code: 'cpu_high',
   category: 'resource',
   severity: 'warning',
   nodeId: 'hub.desktop-host',
   detail: `主机 CPU 持续高负载(${round2(cpuPercent)}%)`,
  });
 }

 if (totalResidentBytes !== null && totalResidentBytes >= 4 * GIB) {
  anomalies.push({
   code: 'process_rss_high',
   category: 'resource',
   severity: 'warning',
   nodeId: 'hub.desktop-host',
   detail: `应用进程常驻内存偏高(${round2(totalResidentBytes / GIB)} GiB)`,
  });
 }

 if (processCount !== null && processCount >= 48) {
  anomalies.push({
   code: 'process_count_high',
   category: 'resource',
   severity: 'warning',
   nodeId: 'hub.desktop-host',
   detail: `应用子进程数偏高(${processCount})`,
  });
 }

 const hasCritical = anomalies.some(a => a.severity === 'critical');
 const hasWarning = anomalies.some(a => a.severity === 'warning');
 const allCoreUnavailable = sources.memory.state === 'unavailable' &&
  sources.disk.state === 'unavailable' &&
  sources.network.state === 'unavailable';
 const resourceState = hasCritical ? 'fail' : hasWarning ? 'watch' : allCoreUnavailable ? 'unknown' : 'pass';
 return {anomalies, resourceState};
}

function createCenterTelemetry({
 app,
 screen,
 dataDir,
 fs: fsMod = defaultFs,
 os: osMod = defaultOs,
 now = Date.now,
 minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
}) {
 const intervalMs = Math.max(0, Number(minIntervalMs) || 0);
 let previous = null;
 let gpu = null;
 let gpuState = 'pending';
 let gpuCode = null;
 let gpuLastAttempt = 0;
 let gpuInflight = null;
 let lastSample = null;
 let lastSampleAt = -Infinity;
 let inflight = null;

 function refreshGpu() {
  if (gpuState === 'measured' || gpuInflight) return;
  const ts = now();
  if (gpuState === 'unavailable' && ts - gpuLastAttempt < GPU_RETRY_COOLDOWN_MS) return;
  gpuLastAttempt = ts;
  gpuInflight = Promise.resolve()
   .then(() => app?.getGPUInfo?.('basic'))
   .then(info => {
    if (Array.isArray(info?.gpuDevice)) {
     gpu = info.gpuDevice.slice(0, 16).map(device => ({
      vendorId: device.vendorId ?? null,
      deviceId: device.deviceId ?? null,
      name: typeof device.deviceString === 'string' ? device.deviceString.slice(0, 120) : null,
      active: device.active === true,
     }));
     gpuState = 'measured';
     gpuCode = null;
    } else {
     gpu = null;
     gpuState = 'unavailable';
     gpuCode = 'EMPTY';
    }
   })
   .catch(error => {
    gpu = null;
    gpuState = 'unavailable';
    gpuCode = safeErrCode(error);
   })
   .finally(() => {
    gpuInflight = null;
   });
 }

 // Warm GPU metadata asynchronously without blocking host startup.
 refreshGpu();

 async function collectFresh() {
  const sampleTs = now();
  const observedAt = new Date(sampleTs).toISOString();
  refreshGpu();

  let current = null;
  let cpuSource = {state: 'unavailable', code: null};
  let cpuPercent = null;
  try {
   current = cpuTicks(osMod);
   if (!current) {
    cpuSource = {state: 'unavailable', code: 'EMPTY'};
   } else if (!previous) {
    // First sample establishes baseline ticks; never report missing delta as 0%.
    previous = current;
    cpuSource = {state: 'warming', code: null};
   } else {
    const elapsed = current.total - previous.total;
    const used = current.busy - previous.busy;
    previous = current;
    if (elapsed > 0 && used >= 0 && used <= elapsed) {
     cpuPercent = round2(100 * used / elapsed);
     cpuSource = {state: 'measured', code: null};
    } else {
     cpuSource = {state: 'warming', code: null};
    }
   }
  } catch (error) {
   cpuSource = {state: 'unavailable', code: safeErrCode(error)};
  }

  let totalBytes = null;
  let freeBytes = null;
  let memUsedPercent = null;
  let memSource = {state: 'unavailable', code: null};
  try {
   const t = osMod.totalmem();
   const f = osMod.freemem();
   if (Number.isFinite(t) && t > 0 && Number.isFinite(f) && f >= 0 && f <= t) {
    totalBytes = t;
    freeBytes = f;
    memUsedPercent = round2(100 * (1 - f / t));
    memSource = {state: 'measured', code: null};
   } else {
    memSource = {state: 'unavailable', code: 'INVALID'};
   }
  } catch (error) {
   memSource = {state: 'unavailable', code: safeErrCode(error)};
  }

  let disk = null;
  let diskSource = {state: 'unavailable', code: null};
  if (typeof dataDir === 'string' && dataDir.trim()) {
   try {
    const value = await fsMod.statfs(dataDir);
    const total = Number(value?.blocks) * Number(value?.bsize);
    const avail = Number(value?.bavail) * Number(value?.bsize);
    if (Number.isFinite(total) && total > 0 && Number.isFinite(avail) && avail >= 0 && avail <= total) {
     disk = {
      totalBytes: total,
      availableBytes: avail,
      usedPercent: round2(100 * (1 - avail / total)),
     };
     diskSource = {state: 'measured', code: null};
    } else {
     diskSource = {state: 'unavailable', code: 'INVALID_STATFS'};
    }
   } catch (error) {
    diskSource = {state: 'unavailable', code: safeErrCode(error)};
   }
  } else {
   diskSource = {state: 'unavailable', code: 'NO_DATADIR'};
  }

  const {network, source: networkSource} = sampleNetwork(osMod);

  let processCount = null;
  let processes = [];
  let totalResidentBytes = null;
  let maxProcessResidentBytes = null;
  let processSource = {state: 'unavailable', code: null};
  try {
   const rawMetrics = app?.getAppMetrics?.();
   if (Array.isArray(rawMetrics)) {
    processCount = rawMetrics.length;
    let rssSum = 0;
    let rssCount = 0;
    let rssMax = 0;
    processes = rawMetrics.slice(0, 128).map(proc => {
     const residentBytes = Number.isFinite(proc?.memory?.workingSetSize) && proc.memory.workingSetSize >= 0
      ? 1024 * proc.memory.workingSetSize
      : null;
     if (residentBytes !== null) {
      rssSum += residentBytes;
      rssCount++;
      if (residentBytes > rssMax) rssMax = residentBytes;
     }
     return {
      pid: proc.pid,
      type: proc.type,
      cpuPercent: Number.isFinite(proc?.cpu?.percentCPUUsage) ? round2(proc.cpu.percentCPUUsage) : null,
      residentBytes,
     };
    });
    if (rssCount > 0) {
     totalResidentBytes = rssSum;
     maxProcessResidentBytes = rssMax;
    }
    processSource = {state: 'measured', code: null};
   } else {
    processSource = {state: 'unavailable', code: 'EMPTY'};
   }
  } catch (error) {
   processSource = {state: 'unavailable', code: safeErrCode(error)};
  }

  let displays = null;
  let displaySource = {state: 'unavailable', code: null};
  try {
   const rawDisplays = screen?.getAllDisplays?.();
   if (Array.isArray(rawDisplays)) {
    displays = rawDisplays.map(display => ({
     width: display.size.width,
     height: display.size.height,
     scale: display.scaleFactor,
     refreshHz: Number.isFinite(display.displayFrequency) && display.displayFrequency > 0 ? display.displayFrequency : null,
    }));
    displaySource = {state: 'measured', code: null};
   } else {
    displaySource = {state: 'unavailable', code: 'EMPTY'};
   }
  } catch (error) {
   displaySource = {state: 'unavailable', code: safeErrCode(error)};
  }

  const sources = {
   cpu: cpuSource,
   memory: memSource,
   disk: diskSource,
   network: networkSource,
   gpu: {state: gpuState, code: gpuCode},
   processes: processSource,
   displays: displaySource,
  };
  const memory = {totalBytes, freeBytes, usedPercent: memUsedPercent};
  const {anomalies, resourceState} = classifyAnomalies({
   cpuPercent,
   memory,
   disk,
   network,
   processCount,
   totalResidentBytes,
   sources,
  });

  const sample = {
   observedAt,
   source: 'node:os + Electron app/screen + statfs',
   resourceState,
   sources,
   anomalies,
   operatingSystem: {
    platform: osMod.platform(),
    version: osMod.version(),
    release: osMod.release(),
    architecture: osMod.arch(),
    uptimeSeconds: osMod.uptime(),
   },
   hardware: {
    cpu: {
     model: current?.cores?.[0]?.model || null,
     logicalCores: current?.cores?.length ?? null,
     availableParallelism: typeof osMod.availableParallelism === 'function' ? osMod.availableParallelism() : null,
     utilizationPercent: cpuPercent,
    },
    memory,
    disk,
    gpu,
    displays,
   },
   network,
   processCount,
   totalResidentBytes,
   maxProcessResidentBytes,
   processes,
   sampling: {cached: false, intervalMs},
  };
  lastSample = sample;
  lastSampleAt = sampleTs;
  return sample;
 }

 return async function sampleHost(options = {}) {
  const force = options?.force === true;
  const ts = now();
  if (!force && lastSample && intervalMs > 0 && ts - lastSampleAt < intervalMs) {
   return {...lastSample, sampling: {cached: true, intervalMs}};
  }
  if (inflight) return inflight;
  inflight = collectFresh().finally(() => {
   inflight = null;
  });
  return inflight;
 };
}

const SAFE_RESOURCE_STATES = new Set(['pass', 'watch', 'warn', 'fail', 'unknown']);
const SAFE_SENSOR_STATES = new Set(['measured', 'warming', 'unavailable', 'unknown']);
const SAFE_ANOMALY_SEVERITIES = new Set(['critical', 'warning', 'advisory']);
const LEGACY_ANOMALY_SEVERITY_MAP = {fail: 'critical', warn: 'warning'};
const SAFE_ANOMALY_CATEGORIES = new Set(['storage', 'network', 'resource']);
const SAFE_NETWORK_STATES = new Set(['online', 'loopback_only', 'offline', 'unavailable']);
const SAFE_NODE_ID_PATTERN = /^[a-z][a-z0-9._-]{1,47}$/;
const SENSITIVE_TEXT_PATTERN = /(?:[A-Za-z]:\\|\\\\[^\s\\]+\\|(?:^|[\s"'(=])\/(?:etc|Users|home|var|tmp|mnt|proc|root|Library|ProgramData)\/|[a-z][a-z0-9+.-]*:\/\/|\b(?:Bearer|Basic)\s+\S+|\bsk-[A-Za-z0-9_-]{4,}|\b(?:password|passwd|secret|token|api[_-]?key)\s*[:=]|\b\d{1,3}(?:\.\d{1,3}){3}\b|\b[0-9a-f]{2}(?::[0-9a-f]{2}){5}\b)/i;

function safeFinite(value) {
 return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function safeNonNeg(value) {
 return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function safeText(value, maxLen = 96) {
 if (typeof value !== 'string') return null;
 const cleaned = value.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
 if (!cleaned || SENSITIVE_TEXT_PATTERN.test(cleaned)) return null;
 return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function sanitizeSensorMap(rawSources) {
 const out = {};
 for (const key of ['cpu', 'memory', 'disk', 'network', 'gpu', 'processes', 'displays']) {
  const entry = rawSources && typeof rawSources === 'object' ? rawSources[key] : null;
  const state = SAFE_SENSOR_STATES.has(entry?.state) ? entry.state : 'unknown';
  const code = typeof entry?.code === 'string' && /^[A-Za-z0-9_.-]{1,48}$/.test(entry.code) ? entry.code : null;
  out[key] = {state, code};
 }
 return out;
}

function sanitizeAnomalies(rawAnomalies) {
 if (!Array.isArray(rawAnomalies)) return [];
 const out = [];
 for (const item of rawAnomalies.slice(0, 16)) {
  if (!item || typeof item !== 'object') continue;
  const code = typeof item.code === 'string' && /^[a-z][a-z0-9_]{1,47}$/.test(item.code) ? item.code : null;
  if (!code) continue;
  const mappedSeverity = LEGACY_ANOMALY_SEVERITY_MAP[item.severity] || item.severity;
  const nodeId = typeof item.nodeId === 'string' && SAFE_NODE_ID_PATTERN.test(item.nodeId) ? item.nodeId : null;
  out.push({
   code,
   severity: SAFE_ANOMALY_SEVERITIES.has(mappedSeverity) ? mappedSeverity : 'warning',
   category: SAFE_ANOMALY_CATEGORIES.has(item.category) ? item.category : 'resource',
   ...(nodeId ? {nodeId} : {}),
   value: safeFinite(item.value),
   threshold: safeFinite(item.threshold),
  });
 }
 return out;
}

// Strict privacy allowlist for persisted center/telemetry.json snapshots.
// Compatible with both 中枢/AIDEBUG/runtime-telemetry.mjs and 中枢/AIDEBUG/local/subconscious.py.
function sanitizeTelemetryPayload(sample, meta = {}) {
 const rawObserved = typeof sample?.observedAt === 'string' && Number.isFinite(Date.parse(sample.observedAt))
  ? new Date(Date.parse(sample.observedAt)).toISOString()
  : new Date().toISOString();
 const hw = sample?.hardware && typeof sample.hardware === 'object' ? sample.hardware : {};
 const rawOs = sample?.operatingSystem && typeof sample.operatingSystem === 'object' ? sample.operatingSystem : {};
 const rawCpu = hw.cpu && typeof hw.cpu === 'object' ? hw.cpu : {};
 const rawMem = hw.memory && typeof hw.memory === 'object' ? hw.memory : {};
 const rawDisk = hw.disk && typeof hw.disk === 'object' ? hw.disk : null;
 const rawNet = sample?.network && typeof sample.network === 'object' ? sample.network : null;
 const rawGpu = hw.gpu && typeof hw.gpu === 'object' ? hw.gpu : null;

 const host = {
  observedAt: rawObserved,
  source: 'node:os + Electron app/screen + statfs',
  resourceState: SAFE_RESOURCE_STATES.has(sample?.resourceState) ? sample.resourceState : 'unknown',
  sources: sanitizeSensorMap(sample?.sources),
  anomalies: sanitizeAnomalies(sample?.anomalies),
  operatingSystem: {
   platform: safeText(rawOs.platform, 32),
   version: safeText(rawOs.version, 96),
   release: safeText(rawOs.release, 64),
   architecture: safeText(rawOs.architecture, 32),
   uptimeSeconds: safeNonNeg(rawOs.uptimeSeconds),
  },
  hardware: {
   cpu: {
    model: safeText(rawCpu.model, 128),
    logicalCores: safeNonNeg(rawCpu.logicalCores),
    availableParallelism: safeNonNeg(rawCpu.availableParallelism),
    utilizationPercent: safeNonNeg(rawCpu.utilizationPercent),
   },
   memory: {
    totalBytes: safeNonNeg(rawMem.totalBytes),
    freeBytes: safeNonNeg(rawMem.freeBytes),
    usedPercent: safeNonNeg(rawMem.usedPercent),
   },
   disk: rawDisk ? {
    totalBytes: safeNonNeg(rawDisk.totalBytes),
    freeBytes: safeNonNeg(rawDisk.freeBytes),
    availableBytes: safeNonNeg(rawDisk.availableBytes),
    usedPercent: safeNonNeg(rawDisk.usedPercent),
   } : null,
   gpu: Array.isArray(rawGpu) ? rawGpu.slice(0, 16).map(d => ({
    vendorId: safeFinite(d?.vendorId),
    deviceId: safeFinite(d?.deviceId),
    name: safeText(d?.name, 120),
    active: Boolean(d?.active),
   })) : rawGpu ? {
    activeDevices: safeNonNeg(rawGpu.activeDevices),
    vendors: Array.isArray(rawGpu.vendors) ? rawGpu.vendors.slice(0, 8).map(v => safeText(v, 32)).filter(Boolean) : [],
    devices: Array.isArray(rawGpu.devices) ? rawGpu.devices.slice(0, 8).map(d => ({
     vendorId: safeFinite(d?.vendorId),
     deviceId: safeFinite(d?.deviceId),
     active: Boolean(d?.active),
     description: safeText(d?.description, 96),
    })) : [],
   } : null,
   displays: Array.isArray(hw.displays) ? hw.displays.slice(0, 16).map(d => ({
    width: safeNonNeg(d?.width),
    height: safeNonNeg(d?.height),
    scale: safeNonNeg(d?.scale),
    refreshHz: safeNonNeg(d?.refreshHz),
   })) : null,
  },
  network: rawNet ? (() => {
   const externalInterfaces = safeNonNeg(rawNet.externalInterfaces);
   const loopbackUp = typeof rawNet.loopbackUp === 'boolean' ? rawNet.loopbackUp : null;
   const derivedState = SAFE_NETWORK_STATES.has(rawNet.state)
    ? rawNet.state
    : externalInterfaces !== null
     ? (externalInterfaces > 0 ? 'online' : loopbackUp === true ? 'loopback_only' : 'offline')
     : 'unavailable';
   return {
    state: derivedState,
    totalInterfaces: safeNonNeg(rawNet.totalInterfaces),
    externalInterfaces,
    ipv4Interfaces: safeNonNeg(rawNet.ipv4Interfaces),
    ipv6Interfaces: safeNonNeg(rawNet.ipv6Interfaces),
    ipv4Up: typeof rawNet.ipv4Up === 'boolean' ? rawNet.ipv4Up : null,
    ipv6Up: typeof rawNet.ipv6Up === 'boolean' ? rawNet.ipv6Up : null,
    loopbackInterfaces: safeNonNeg(rawNet.loopbackInterfaces),
    loopbackUp,
   };
  })() : null,
  processCount: safeNonNeg(sample?.processCount),
  totalResidentBytes: safeNonNeg(sample?.totalResidentBytes),
  maxProcessResidentBytes: safeNonNeg(sample?.maxProcessResidentBytes),
  processes: Array.isArray(sample?.processes) ? sample.processes.slice(0, 32).map(p => ({
   type: safeText(p?.type, 48),
   name: safeText(p?.name, 64),
   cpuPercent: safeNonNeg(p?.cpuPercent),
   residentBytes: safeNonNeg(p?.residentBytes),
   privateBytes: safeNonNeg(p?.privateBytes),
   sandboxed: typeof p?.sandboxed === 'boolean' ? p.sandboxed : null,
  })) : null,
  sampling: {
   cached: Boolean(sample?.sampling?.cached),
   intervalMs: safeNonNeg(sample?.sampling?.intervalMs),
  },
 };

 const buildId = typeof meta.buildId === 'string' && /^[a-f0-9]{8,64}$/i.test(meta.buildId.trim()) ? meta.buildId.trim() : null;
 const appVersion = typeof meta.appVersion === 'string' && /^[0-9A-Za-z._+-]{1,32}$/.test(meta.appVersion.trim()) ? meta.appVersion.trim() : null;
 return {
  schema: 'aieyra.center-telemetry/1',
  observedAt: host.observedAt,
  buildId,
  appVersion,
  host,
 };
}

// Low-frequency atomic writer for Desktop host resource telemetry (center/telemetry.json).
// Never revives retired programs; uses unref'd timers, single-flight coalescing, exponential backoff, and strict shutdown cleanup.
function createHostTelemetryWriter({
 sampleHost,
 file,
 buildId = null,
 appVersion = null,
 writeBytes,
 intervalMs = 60_000,
 initialDelayMs = 15_000,
 maxBackoffMs = 600_000,
 autoStart = true,
 isActive = () => true,
 report = null,
} = {}) {
 if (typeof sampleHost !== 'function') throw TypeError('sampleHost must be a function');
 if (typeof file !== 'string' || !file.trim()) throw TypeError('file must be a non-empty path');
 const persist = typeof writeBytes === 'function'
  ? writeBytes
  : (target, bytes) => require('./json-storage.cjs').atomicWriteBytesAsync(target, bytes);
 const baseInterval = Math.max(10, Number.isFinite(intervalMs) ? Math.floor(intervalMs) : 60_000);
 const startDelay = Math.max(0, Number.isFinite(initialDelayMs) ? Math.floor(initialDelayMs) : 15_000);
 const backoffCap = Math.max(baseInterval, Number.isFinite(maxBackoffMs) ? Math.floor(maxBackoffMs) : 600_000);

 let closed = false;
 let started = false;
 let timer = null;
 let inflight = null;
 let consecutiveFailures = 0;
 let nextIntervalMs = baseInterval;
 let lastErrorCode = null;
 let lastReportedErrorCode = null;
 let lastWrittenObservedAt = null;

 function clearScheduled() {
  if (timer) {
   clearTimeout(timer);
   timer = null;
  }
 }

 function scheduleNext(delayMs) {
  clearScheduled();
  if (closed || !started) return;
  timer = setTimeout(() => {
   timer = null;
   void flush().finally(() => {
    if (!closed && started) scheduleNext(nextIntervalMs);
   });
  }, delayMs);
  if (typeof timer.unref === 'function') timer.unref();
 }

 async function executeFlush(options = {}) {
  const force = options?.force === true;
  if (closed) return {ok: false, skipped: 'closed'};
  let active = true;
  try {
   active = Boolean(isActive());
  } catch {
   active = false;
  }
  if (!active) return {ok: false, skipped: 'inactive'};

  try {
   const sample = await sampleHost({force});
   if (closed) return {ok: false, skipped: 'closed'};
   try {
    if (!isActive()) return {ok: false, skipped: 'inactive'};
   } catch {
    return {ok: false, skipped: 'inactive'};
   }
   if (!force && sample?.sampling?.cached === true && sample?.observedAt && sample.observedAt === lastWrittenObservedAt) {
    return {ok: true, skipped: 'unchanged', observedAt: lastWrittenObservedAt};
   }
   const payload = sanitizeTelemetryPayload(sample, {buildId, appVersion});
   const serialized = JSON.stringify(payload) + '\n';
   await persist(file, serialized);
   consecutiveFailures = 0;
   nextIntervalMs = baseInterval;
   lastErrorCode = null;
   lastReportedErrorCode = null;
   lastWrittenObservedAt = payload.observedAt;
   return {ok: true, observedAt: payload.observedAt, bytes: Buffer.byteLength(serialized, 'utf8')};
  } catch (error) {
   const code = safeErrCode(error);
   consecutiveFailures += 1;
   lastErrorCode = code;
   nextIntervalMs = Math.min(backoffCap, baseInterval * (2 ** Math.min(consecutiveFailures, 4)));
   if (typeof report === 'function' && code !== lastReportedErrorCode) {
    lastReportedErrorCode = code;
    try { report('host-telemetry-write-failed', code); } catch {}
   }
   return {ok: false, code};
  }
 }

 function flush(options = {}) {
  if (closed) return Promise.resolve({ok: false, skipped: 'closed'});
  if (inflight) return inflight;
  inflight = executeFlush(options).finally(() => {
   inflight = null;
  });
  return inflight;
 }

 function start() {
  if (closed || started) return;
  started = true;
  scheduleNext(startDelay);
 }

 async function close() {
  if (closed) {
   if (inflight) await inflight.catch(() => {});
   return {ok: true, closed: true};
  }
  closed = true;
  started = false;
  clearScheduled();
  if (inflight) await inflight.catch(() => {});
  return {ok: true, closed: true};
 }

 function status() {
  return {
   started,
   closed,
   consecutiveFailures,
   nextIntervalMs,
   lastErrorCode,
   lastWrittenObservedAt,
  };
 }

 if (autoStart) start();
 return {start, flush, close, status};
}

module.exports = {createCenterTelemetry, sanitizeTelemetryPayload, createHostTelemetryWriter};
