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

function writeHandoff(config, plan) {
  const file = handoffFile(config);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  atomicWriteJson(file, plan);
  return file;
}

function clearHandoff(config) {
  try { fs.unlinkSync(handoffFile(config)); } catch {}
}

function consumeHandoff(config, {maxAgeMs = DEFAULT_MAX_AGE_MS, now = Date.now()} = {}) {
  const file = handoffFile(config);
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); }
  catch { return null; }
  // Consume immediately so an interrupted startup never replays stale layout state.
  try { fs.unlinkSync(file); } catch {}
  if (raw.length > 16384) return null;
  let value;
  try { value = JSON.parse(raw); }
  catch { return null; }
  if (!value || value.schema !== SCHEMA || typeof value.main_open !== 'boolean' || !Number.isFinite(value.created_at)) return null;
  const age = now - value.created_at;
  if (age < -5000 || age > maxAgeMs) return null;
  const detached = uniqueModules(value.detached);
  const chats = chatKeys(value.chat_windows);
  const activePage = typeof value.active_page === 'string' && VALID_MODULE_ID.test(value.active_page) ? value.active_page : 'home';
  return {
    schema: SCHEMA,
    created_at: value.created_at,
    main_open: value.main_open,
    active_page: value.main_open && !detached.includes(activePage) ? activePage : 'home',
    detached,
    ...(chats.length ? {chat_windows: chats} : {}),
  };
}

module.exports = {handoffFile, computeHandoffPlan, writeHandoff, clearHandoff, consumeHandoff, windowOwners, chatRequest, checkOfficeDraft};
