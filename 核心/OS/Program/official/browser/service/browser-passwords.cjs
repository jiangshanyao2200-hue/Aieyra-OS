'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {profileId} = require('./browser-profiles.cjs');
const TRANSIENT_FS_CODES = new Set(['EBUSY', 'EPERM', 'EACCES', 'ETXTBSY']);

function waitTransient(attempt) {
 const delayMs = Math.min(160, 20 * (2 ** Math.max(0, attempt)));
 try {
  if (typeof Atomics?.wait === 'function') {
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delayMs);
   return;
  }
 } catch {}
 const deadline = Date.now() + delayMs;
 while (Date.now() < deadline) {}
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const isUnsafePath = p => typeof p !== 'string' || !p || /[\x00-\x1f\x7f]/.test(p) || /^[\\/]{2}/.test(p);

function assertOrdinaryAncestors(target) {
 if (isUnsafePath(target)) throw Error('Invalid password store');
 const parts = [];
 for (let cur = path.resolve(target); ; cur = path.dirname(cur)) {
  parts.push(cur);
  if (path.dirname(cur) === cur) break;
 }
 for (let i = parts.length - 1; i >= 0; i--) {
  let st;
  try { st = fs.lstatSync(parts[i]); } catch (e) { if (e.code === 'ENOENT') break; throw e; }
  if (st.isSymbolicLink()) throw Error('Invalid password store');
 }
}

function readRegularUtf8WithRetry(target, maxBytes) {
 assertOrdinaryAncestors(target);
 let lastError = null;
 for (let attempt = 0; attempt < 5; attempt++) {
  try {
   const info = fs.lstatSync(target);
   if (!info.isFile() || info.isSymbolicLink() || info.size > maxBytes) throw Error('Invalid password store');
   const fd = fs.openSync(target, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
   try {
    const fst = fs.fstatSync(fd);
    if (!fst.isFile() || fst.size > maxBytes || (info.ino && fst.ino && (fst.dev !== info.dev || fst.ino !== info.ino))) throw Error('Invalid password store');
    const chunks = [], buf = Buffer.allocUnsafe(Math.min(65536, fst.size + 1));
    let total = 0;
    for (;;) {
     const n = fs.readSync(fd, buf, 0, Math.min(buf.length, maxBytes + 1 - total), null);
     if (n <= 0) break;
     total += n;
     if (total > maxBytes) throw Error('Invalid password store');
     chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    return Buffer.concat(chunks, total).toString('utf8');
   } finally {
    fs.closeSync(fd);
   }
  } catch (error) {
   lastError = error;
   if (!TRANSIENT_FS_CODES.has(String(error?.code || '').toUpperCase()) || attempt >= 4) throw error;
   waitTransient(attempt);
  }
 }
 throw lastError;
}

function credentialOrigin(value) {
 try {
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!url.username && !url.password &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && local)) &&
      !url.hostname.endsWith('.artifact.aieyra.invalid')) return url.origin;
 } catch {}
 return null;
}

function validate(value) {
 return value && typeof value === 'object' && !Array.isArray(value) &&
  typeof value.username === 'string' && value.username.length <= 320 && !/[\x00-\x1f\x7f]/.test(value.username) &&
  typeof value.password === 'string' && value.password.length > 0 && value.password.length <= 4096;
}

function createBrowserPasswords(storage, safeStorage, atomicWriteJson) {
 const dir = path.join(storage, 'passwords');
 const loaded = new Map();
 const available = () => !!safeStorage?.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text';
 const file = id => path.join(dir, id + '.json');
 function read(profile) {
  const id = profileId(profile);
  if (loaded.has(id)) return loaded.get(id);
  const target = file(id);
  let result;
  try {
   const data = JSON.parse(readRegularUtf8WithRetry(target, 32 * 1024 * 1024));
   if (!data || typeof data !== 'object' || Array.isArray(data) || data.version !== 1 || typeof data.save !== 'boolean' || !data.entries ||
       typeof data.entries !== 'object' || Array.isArray(data.entries)) throw Error('Invalid password store');
   const cleanEntries = new Map();
   for (const [k, v] of Object.entries(data.entries)) {
    if (!FORBIDDEN_KEYS.has(k) && typeof v === 'string' && v.length <= 65536) cleanEntries.set(k, v);
   }
   result = {save:data.save, entries:cleanEntries};
  } catch (error) {
   if (error.code !== 'ENOENT') throw error;
   result = {save:true, entries:new Map()};
  }
  loaded.set(id,result);
  return result;
 }
 function write(profile, data) {
  const id = profileId(profile);
  const payload = {version:1, save:data.save, entries:Object.fromEntries(data.entries)};
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 32 * 1024 * 1024) throw Error('Password store exceeds size limit');
  assertOrdinaryAncestors(dir);
  fs.mkdirSync(dir, {recursive:true});
  atomicWriteJson(file(id), payload);
  loaded.set(id,data);
 }
 function originFor(profile, url) {
  try {
   if (profileId(profile) === 'aieyra-account') return null;
  } catch {
   return null;
  }
  return credentialOrigin(url);
 }
 return {
  status(profile, url) {
   try {
    const id = profileId(profile);
    if (id === 'aieyra-account') return {available:false};
    const data = read(id), origin = originFor(id, url);
    return {available:available(), save:data.save, saved:!!origin && data.entries.has(origin), origins:[...data.entries.keys()].filter(key=>credentialOrigin(key)===key).sort(), origin};
   } catch {
    return {available:false};
   }
  },
  setSaving(profile, save) {
   if (typeof save !== 'boolean' || !available()) throw Error('Password storage is unavailable');
   const id = profileId(profile);
   if (id === 'aieyra-account') throw Error('Password storage is unavailable');
   const data = read(id);
   if (save !== data.save) write(id, {...data, save});
  },
  save(profile, url, credentials) {
   const origin = originFor(profile, url);
   if (!origin || !available() || !validate(credentials)) return false;
   const data = read(profile);
   if (!data.save) return false;
   const previous = data.entries.get(origin);
   if (previous) {
    let decoded = null;
    try { decoded = JSON.parse(safeStorage.decryptString(Buffer.from(previous, 'base64'))); }
    catch { decoded = null; }
    if (decoded && decoded.username === credentials.username && decoded.password === credentials.password) return true;
   }
   const entries=new Map(data.entries);
   const sanitized={username:credentials.username,password:credentials.password};
   entries.set(origin, safeStorage.encryptString(JSON.stringify(sanitized)).toString('base64'));
   write(profile, {...data,entries});
   return true;
  },
  get(profile, url) {
   const origin = originFor(profile, url);
   if (!origin || !available()) return null;
   try {
    const saved = read(profile).entries.get(origin);
    if (!saved) return null;
    const value = JSON.parse(safeStorage.decryptString(Buffer.from(saved, 'base64')));
    return validate(value) ? value : null;
   } catch {
    return null;
   }
  },
  clear(profile, url) {
   const origin = originFor(profile, url);
   if (!origin || !available()) throw Error('Password storage is unavailable');
   const data = read(profile);
   const entries=new Map(data.entries);
   if (entries.delete(origin)) write(profile, {...data,entries});
  },
 };
}

module.exports = {createBrowserPasswords,credentialOrigin};
