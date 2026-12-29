'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {atomicWriteJson} = require('./json-storage.cjs');

const SCHEMA = 1;
const DEFAULT_MAX_AGE_MS = 90_000;
const VALID_MODULE_ID = /^[a-z][a-z0-9_-]{0,47}$/;

const CHAT_KEY = /^(?:(?:conversation|group):[a-f0-9]{32}|public:eyra-growth)$/;
const chatKeys = keys => [...new Set((Array.isArray(keys) ? keys : []).filter(k => typeof k === 'string' && CHAT_KEY.test(k)))];

function chatRequest(key) {
  if (typeof key !== 'string' || !CHAT_KEY.test(key)) return null;
  if (key === 'public:eyra-growth') return {kind: 'growth', detached: true};
  const [kind, id] = key.split(':');
  return kind === 'group' ? {kind, id, detached: true} : {id, detached: true};
}

// An editor mounted while another page was saving has never acknowledged the
// close. Do not close either owner or replay a stale layout on the next launch.
function windowOwners(runtime, contents = () => null) {
  const {main_open, modules} = runtime.state();
  const rows = Object.entries(modules || {});
  if (rows.some(([, row]) => row?.starting)) throw Error('程序窗口正在切换，请稍后重试。');
  const detached = rows.filter(([, row]) => row?.detached).map(([id]) => id);
  const chats = chatKeys(runtime.independent()).sort();
  const signature = JSON.stringify([main_open, rows.map(([id, row]) => [id, row?.web_contents_id, !!row?.detached]),
    chats.map(key => [key, contents(key)?.id])]);
  return {wasMainOpen: main_open !== false, detached, chats, signature};
}

// Execute in the registered office only. Return a boolean, never form values,
// identities, retry tokens or any other renderer-owned payload.
const canLeaveOffice = () => {
  if (document.documentElement.dataset.linkReady !== 'true' || !document.querySelector('#canvas')) return null;
  if (document.querySelector('.gl-peer-form button:disabled, .gl-peer-form input:checked, #growth-details[aria-busy=true], #growth-details .gl-editor:not(:empty), #cloud-office[open]')) return false;
  return !Array.from(document.querySelectorAll('.gl-peer-form input:not([type=checkbox])'))
    .some(field => field.value !== field.defaultValue);
};

async function checkOfficeDraft(contents, timeoutMs = 1500) {
  const wc = contents();
  if (!wc || wc.isDestroyed()) return;
  const unknown = '无法确认 Link 的编辑状态，当前窗口已保留，请稍后重试。';
  const address = wc.getURL().split('#')[0];
  if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(address) || wc.isCrashed?.() || wc.isLoadingMainFrame?.()) throw Error(unknown);
  let timer;
  const value = await Promise.race([
    Promise.resolve().then(() => wc.executeJavaScript('(' + canLeaveOffice + ')()')).catch(() => null),
    new Promise(resolve => { timer = setTimeout(() => resolve(null), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
  if (value === false) throw Error('Link 中还有未完成的编辑或发送，已保留原窗口，请处理后再重启。');
  if (value !== true || contents() !== wc || wc.isDestroyed() || wc.isCrashed?.() || wc.isLoadingMainFrame?.() || wc.getURL().split('#')[0] !== address) throw Error(unknown);
}

function handoffFile(config) {
  return path.join(require('../src/paths.cjs').privatePath(config, 'runtime'), 'modules', 'handoff.json');
}

function uniqueModules(list) {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(list) ? list : []) {
    if (typeof item !== 'string' || !VALID_MODULE_ID.test(item)) continue;
    if (item === 'home' || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

// Preserve every detached module window and main-window visibility across a
// hot restart or build-upgrade handoff.
function computeHandoffPlan({wasMainOpen = true, activePage = 'home', detached = [], requestedModule = '', force = false, now = Date.now()} = {}) {
  const req = typeof requestedModule === 'string' && VALID_MODULE_ID.test(requestedModule) ? requestedModule : '';
  const targetDetached = uniqueModules(req && req !== 'home' ? [...detached, req] : detached);
  const mainOpen = force ? wasMainOpen === true : (wasMainOpen === true || !req);
  const page = typeof activePage === 'string' && VALID_MODULE_ID.test(activePage) ? activePage : 'home';
  const targetPage = mainOpen && page !== 'home' && !targetDetached.includes(page) ? page : 'home';
  return {
    schema: SCHEMA,
    created_at: now,
    main_open: mainOpen,
    active_page: targetPage,
    detached: targetDetached,
  };
}

// Coordinates are Electron DIPs, including negative origins to the left or
// above the primary screen. Never persist a native handle or a display ID.
function rectangle(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const {x, y, width, height} = value;
  if (![x, y, width, height].every(n => Number.isSafeInteger(n) && Math.abs(n) <= 1_000_000) ||
      width <= 0 || height <= 0 || (x === -32000 && y === -32000)) return null;
  return {x, y, width, height};
}

function mainWindowState(value) {
  const bounds = rectangle(value?.bounds);
  if (!bounds || typeof value.minimized !== 'boolean' || typeof value.maximized !== 'boolean') return null;
  return {bounds, minimized: value.minimized, maximized: value.maximized};
}

function captureMainWindow(win) {
  try {
    if (!win || win.isDestroyed()) return null;
    // Minimized and maximized rectangles do not describe the restored window.
    return mainWindowState({bounds: win.getNormalBounds(), minimized: win.isMinimized(), maximized: win.isMaximized()});
  } catch { return null; }
}

// Save the private layout alongside chat keys, never on the launcher reply.
// An absent or invalid optional field leaves schema 1's startup policy intact.
function mainWindowPlacement(plan, screen) {
  const saved = plan?.main_open === true && mainWindowState(plan.main_window);
  if (!saved) return null;
  const b = saved.bounds;
  let primary, areas;
  try {
    primary = rectangle(screen.getPrimaryDisplay().workArea);
    areas = screen.getAllDisplays().map(d => rectangle(d?.workArea)).filter(Boolean);
  } catch { return null; }
  let area = primary, best = 0;
  for (const a of areas) {
    const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    if (width > 0 && height > 0 && width * height > best) {
      best = width * height;
      area = a;
    }
  }
  if (!area) return null;
  const minWidth = Math.min(960, area.width), minHeight = Math.min(600, area.height);
  const width = Math.min(area.width, Math.max(minWidth, b.width));
  const height = Math.min(area.height, Math.max(minHeight, b.height));
  // Recenter only when the old display disappeared. Otherwise retain as much
  // of the user's position as possible, keeping the custom title bar in reach.
  const place = (at, start, room) => start + (best ? Math.min(room, Math.max(0, at - start)) : Math.floor(room / 2));
  return {bounds: {x: place(b.x, area.x, area.width - width), y: place(b.y, area.y, area.height - height), width, height},
    minWidth, minHeight, minimized: saved.minimized, maximized: saved.maximized};
}

// ready-to-show, did-finish-load and the Windows post-load fallback can all
// fire for one startup. A passive callback must never undo a user's minimize.
function mainPresenter(placement) {
  let first = true;
  return (win, userRequested = false) => {
    const initial = first;
    first = false;
    if (initial && placement?.minimized && !userRequested) {
      if (placement.maximized) win.once('restore', () => { if (!win.isDestroyed()) win.maximize(); });
      win.minimize();
      return;
    }
    if (!userRequested && !initial && placement && (placement.minimized || win.isMinimized())) return;
    if (win.isMinimized()) win.restore();
    if (initial && placement?.maximized) win.maximize();
    win.show();
    win.focus();
  };
}

function writeHandoff(config, plan, {mainWindow, chats} = {}) {
  const file = handoffFile(config);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  const state = plan.main_open && captureMainWindow(mainWindow);
  const keys = chatKeys(chats);
  atomicWriteJson(file, {...plan, ...(keys.length ? {chat_windows: keys} : {}), ...(state ? {main_window: state} : {})});
  return file;
}

function clearHandoff(config) {
  try { fs.unlinkSync(handoffFile(config)); } catch {}
}

function readBoundedHandoff(file, limit = 16384) {
  const st = fs.lstatSync(file, {bigint: true});
  if (!st.isFile() || st.isSymbolicLink() || st.nlink > 1n || st.size > BigInt(limit)) return null;
  const flags = (fs.constants?.O_RDONLY ?? 0) | (fs.constants?.O_NOFOLLOW || 0);
  const fd = fs.openSync(file, flags);
  try {
    const fst = fs.fstatSync(fd, {bigint: true});
    if (!fst.isFile() || fst.nlink > 1n || fst.size > BigInt(limit) || (st.ino !== 0n && (fst.dev !== st.dev || fst.ino !== st.ino))) return null;
    const chunks = [], buf = Buffer.allocUnsafe(Math.min(4096, limit + 1));
    let total = 0;
    for (;;) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, limit + 1 - total), null);
      if (n <= 0) break;
      total += n;
      if (total > limit) return null;
      chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    return Buffer.concat(chunks, total).toString('utf8');
  } finally {
    fs.closeSync(fd);
  }
}

function consumeHandoff(config, {maxAgeMs = DEFAULT_MAX_AGE_MS, now = Date.now()} = {}) {
  const file = handoffFile(config);
  let raw;
  try { raw = readBoundedHandoff(file, 16384); }
  catch { return null; }
  // Consume immediately so an interrupted startup never replays stale layout state.
  try { fs.unlinkSync(file); } catch {}
  if (typeof raw !== 'string' || raw.length > 16384) return null;
  let value;
  try { value = JSON.parse(raw); }
  catch { return null; }
  if (!value || value.schema !== SCHEMA || typeof value.main_open !== 'boolean' || !Number.isFinite(value.created_at)) return null;
  const age = now - value.created_at;
  if (age < -5000 || age > maxAgeMs) return null;
  const detached = uniqueModules(value.detached);
  const chats = chatKeys(value.chat_windows);
  const state = value.main_open && mainWindowState(value.main_window);
  const activePage = typeof value.active_page === 'string' && VALID_MODULE_ID.test(value.active_page) ? value.active_page : 'home';
  return {
    schema: SCHEMA,
    created_at: value.created_at,
    main_open: value.main_open,
    active_page: value.main_open && !detached.includes(activePage) ? activePage : 'home',
    detached,
    ...(chats.length ? {chat_windows: chats} : {}),
    ...(state ? {main_window: state} : {}),
  };
}

module.exports = {handoffFile, computeHandoffPlan, mainWindowPlacement, mainPresenter, writeHandoff, clearHandoff, consumeHandoff, windowOwners, chatRequest, checkOfficeDraft};
