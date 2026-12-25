// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: normalizeId; parseList; findEditionsDir; loadRegistry; resolveEdition; resolveNodeModule; readRuntimeEdition
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/edition.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs = require('node:fs');
const path = require('node:path');

function normalizeId(id) {
  const clean = String(id || '').trim().toLowerCase();
  return clean || 'research';
}

function parseList(value) {
  if (Array.isArray(value)) return [...new Set(value.map(item => String(item || '').trim()).filter(Boolean))];
  if (typeof value === 'string') return [...new Set(value.split(/[\s,]+/).map(item => item.trim()).filter(Boolean))];
  return [];
}

function findEditionsDir(startDir = __dirname) {
  let current = path.resolve(startDir);
  for (let i = 0; i < 8; i++) {
    const candidate = path.join(current, '中枢', 'Core', 'editions');
    if (fs.existsSync(path.join(candidate, 'modules.json'))) return candidate;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function loadRegistry(editionsDir = findEditionsDir()) {
  if (!editionsDir) throw Error('未找到模块登记目录 中枢/Core/editions');
  const raw = readJson(path.join(editionsDir, 'modules.json'));
  const modules = Array.isArray(raw.modules) ? raw.modules : [];
  const moduleMap = new Map();
  for (const mod of modules) {
    if (!mod?.id) throw Error('模块登记缺少 id');
    if (moduleMap.has(mod.id)) throw Error('重复登记的模块：' + mod.id);
    moduleMap.set(mod.id, mod);
  }
  return {
    schema: raw.schema || 1,
    dockOrder: Array.isArray(raw.dockOrder) ? raw.dockOrder : [],
    modules,
    moduleMap,
    ledger: raw.ledger || {},
    editionsDir,
  };
}

function listEditions(editionsDir = findEditionsDir()) {
  if (!editionsDir) return [];
  return fs.existsSync(path.join(editionsDir, 'research.json')) ? ['research'] : [];
}

function loadRecipe(id, editionsDir = findEditionsDir()) {
  if (!editionsDir) throw Error('未找到版本配方目录 中枢/Core/editions');
  const clean = normalizeId(id);
  if (!/^[a-z0-9_-]+$/.test(clean)) throw Error('无效版本名：' + String(id));
  if (clean !== 'research') throw Error('未知版本配方：' + clean);
  const file = path.join(editionsDir, clean + '.json');
  if (!fs.existsSync(file)) throw Error('未知版本配方：' + clean);
  const recipe = readJson(file);
  if (recipe.id !== clean || recipe.output !== '.') throw Error('当前产品的配方或安装路径不符');
  return recipe;
}

function assertNoCycles(registry) {
  const state = new Map();
  function visit(id, stack) {
    const status = state.get(id) || 0;
    if (status === 1) {
      const start = stack.indexOf(id);
      const cycle = [...stack.slice(start), id];
      throw Error('模块依赖存在环路：' + cycle.join(' -> '));
    }
    if (status === 2) return;
    const mod = registry.moduleMap.get(id);
    if (!mod) throw Error('引用了未登记模块：' + id);
    state.set(id, 1);
    const nextStack = [...stack, id];
    for (const req of mod.requires || []) {
      if (!registry.moduleMap.has(req)) throw Error(`模块 ${id} 依赖未登记模块：${req}`);
      visit(req, nextStack);
    }
    state.set(id, 2);
  }
  for (const mod of registry.modules) visit(mod.id, []);
}

function resolveEdition(id, editionsDir = findEditionsDir()) {
  const registry = loadRegistry(editionsDir);
  assertNoCycles(registry);
  const recipe = loadRecipe(id, registry.editionsDir);
  const modules = [];
  const moduleSet = new Set();
  for (const modId of recipe.modules || []) {
    if (!registry.moduleMap.has(modId)) throw Error(`版本 ${recipe.id} 引用了未登记模块：${modId}`);
    if (!moduleSet.has(modId)) {
      moduleSet.add(modId);
      modules.push(modId);
    }
  }
  const capabilitySet = new Set();
  const capabilities = [];
  const roots = [];
  const rootSet = new Set();
  const files = [];
  const fileSet = new Set();
  const runtimeBundles = [];
  const bundleSet = new Set();
  const dockEntries = [];
  const summaries = {};

  for (const modId of modules) {
    const mod = registry.moduleMap.get(modId);
    for (const req of mod.requires || []) {
      if (!moduleSet.has(req)) throw Error(`版本 ${recipe.id} 的模块 ${modId} 缺少依赖：${req}`);
    }
    for (const cap of mod.capabilities || []) {
      if (!capabilitySet.has(cap)) {
        capabilitySet.add(cap);
        capabilities.push(cap);
      }
    }
    for (const rootPath of mod.roots || []) {
      if (!rootSet.has(rootPath)) {
        rootSet.add(rootPath);
        roots.push(rootPath);
      }
    }
    for (const filePath of mod.files || []) {
      if (!fileSet.has(filePath)) {
        fileSet.add(filePath);
        files.push(filePath);
      }
    }
    for (const bundlePath of mod.runtimeBundles || []) {
      if (!bundleSet.has(bundlePath)) {
        bundleSet.add(bundlePath);
        runtimeBundles.push(bundlePath);
      }
    }
    if (mod.dock) {
      const { summary, ...dockRow } = mod.dock;
      dockEntries.push(dockRow);
      if (Array.isArray(summary) && summary.length) summaries[dockRow.id] = summary;
    }
  }

  // Files explicitly claimed by unshipped modules (e.g. hub-window.* or contacts-module.mjs)
  // are omitted even if they reside inside a shipped module's root directory.
  const excludedFiles = new Set();
  for (const mod of registry.modules) {
    if (moduleSet.has(mod.id)) continue;
    for (const filePath of mod.files || []) {
      if (!fileSet.has(filePath)) excludedFiles.add(filePath);
    }
  }

  const order = registry.dockOrder;
  const rank = modId => (order.includes(modId) ? order.indexOf(modId) : order.length);
  dockEntries.sort((a, b) => rank(a.id) - rank(b.id));

  return {
    ...recipe,
    modules,
    moduleSet,
    capabilities,
    capabilitySet,
    roots,
    files,
    fileSet,
    excludedFiles,
    runtimeBundles,
    dockCatalog: dockEntries,
    summaries,
    registry,
  };
}

function buildModuleMatcher(editionsDir = findEditionsDir()) {
  const registry = loadRegistry(editionsDir);
  const editionsByModule = new Map(registry.modules.map(mod => [mod.id, []]));
  for (const editionId of listEditions(registry.editionsDir)) {
    const resolved = resolveEdition(editionId, registry.editionsDir);
    for (const modId of resolved.modules) editionsByModule.get(modId)?.push(editionId);
  }
  const exactMap = new Map();
  const prefixMap = new Map();
  const pathOwners = [];
  for (const mod of registry.modules) {
    for (const id of mod.aidebug?.exact || []) exactMap.set(id, mod.id);
    for (const prefix of mod.aidebug?.prefixes || []) prefixMap.set(prefix, mod.id);
    for (const f of mod.files || []) pathOwners.push({ prefix: f, len: f.length, exact: true, module: mod.id });
    for (const r of mod.roots || []) pathOwners.push({ prefix: r.replace(/\/+$/, '') + '/', len: r.length + 1, exact: false, module: mod.id });
  }
  pathOwners.sort((a, b) => b.len - a.len);

  return function match(node) {
    const id = typeof node === 'string' ? node : node?.id || '';
    const file = typeof node === 'string' ? '' : String(node?.source?.file || node?.entry?.file || '').replaceAll('\\', '/');
    let modId = exactMap.get(id) || prefixMap.get(id.split('.')[0]) || '';
    if (!modId && file) {
      const hit = pathOwners.find(row => (row.exact ? file === row.prefix : file.startsWith(row.prefix)));
      if (hit) modId = hit.module;
    }
    const mod = modId ? registry.moduleMap.get(modId) : null;
    return {
      module: mod ? mod.id : null,
      moduleTitle: mod ? mod.title : null,
      editions: mod ? [...(editionsByModule.get(mod.id) || [])] : [],
      zone: mod?.aidebug?.zone || null,
    };
  };
}

function toRuntimeManifest(resolved) {
  return {
    schema: 1,
    id: resolved.id,
    title: resolved.title,
    product: resolved.product,
    brandHtml: resolved.brandHtml,
    exe: resolved.exe,
    appId: resolved.appId,
    channel: resolved.channel || undefined,
    modules: resolved.modules,
    capabilities: resolved.capabilities,
    summaries: resolved.summaries,
  };
}

function readRuntimeEdition({ build = null, env = process.env, hostDir = __dirname } = {}) {
  let manifest = null;

  // Prefer explicit build/env manifest or workspace recipe before falling back to disk edition.json.
  const editionsDir = findEditionsDir(hostDir);
  const localFile = path.join(hostDir, 'edition.json');
  let local = null;
  try {
    if (fs.existsSync(localFile)) local = readJson(localFile);
  } catch {}

  const targetId = normalizeId(build?.edition || env.AIEYRA_PRODUCT_EDITION || local?.id || 'research');
  if (targetId !== 'research') throw Error('不支持的桌面版本：' + targetId);
  if (local && normalizeId(local.id) === targetId) {
    manifest = local;
  }
  if (!manifest && editionsDir) {
    try {
      manifest = toRuntimeManifest(resolveEdition(targetId, editionsDir));
    } catch {}
  }
  if (!manifest) {
    manifest = {
      id: targetId, product: 'Aieyra OS', brandHtml: 'Aieyra <b>OS</b>',
      exe: 'Aieyra OS.exe', appId: 'Aieyra.OS.PublicSource',
      modules: ['core', 'shell', 'home', 'settings'],
      capabilities: ['core.runtime', 'desktop.shell', 'runtime.immune', 'home', 'settings', 'program-agent.settings'],
      summaries: {},
    };
  }

  const buildModules = parseList(build?.modules);
  const envModules = parseList(env.AIEYRA_EDITION_MODULES);
  const modules = buildModules.length ? buildModules : envModules.length ? envModules : parseList(manifest.modules);

  const buildCaps = parseList(build?.capabilities);
  const envCaps = parseList(env.AIEYRA_EDITION_CAPABILITIES);
  const capabilities = buildCaps.length ? buildCaps : envCaps.length ? envCaps : parseList(manifest.capabilities);

  const product = build?.product || env.AIEYRA_PRODUCT_NAME || manifest.product || 'Aieyra OS';
  const exe = env.AIEYRA_PRODUCT_EXE || manifest.exe || `${product}.exe`;
  const appId = env.AIEYRA_APP_ID || manifest.appId || 'Aieyra.OS.PublicSource';
  const channel = build?.channel || manifest.channel;
  const moduleSet = new Set(modules);
  const capSet = new Set(capabilities);

  return Object.freeze({
    id: targetId,
    product,
    brandHtml: manifest.brandHtml || product,
    exe,
    appId,
    channel,
    modules: Object.freeze(modules),
    capabilities: Object.freeze(capabilities),
    summaries: manifest.summaries || {},
    hasModule: name => moduleSet.has(name),
    can: cap => capSet.has(cap),
    is: editionId => targetId === normalizeId(editionId),
  });
}

module.exports = {
  normalizeId,
  parseList,
  findEditionsDir,
  loadRegistry,
  listEditions,
  loadRecipe,
  assertNoCycles,
  resolveEdition,
  buildModuleMatcher,
  toRuntimeManifest,
  readRuntimeEdition,
};
