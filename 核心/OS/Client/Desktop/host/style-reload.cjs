'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {fileURLToPath, pathToFileURL} = require('node:url');

// Runs only in the identified first-party document. No navigation, inline CSS
// or module evaluation: owners opt in to their own presentation updates.
async function updateDocument(href, styles, scripts, revision) {
  if (location.href !== href) return;
  const token = Symbol.for('aieyra.style-reload'), ticket = {};
  document[token] = ticket;
  const retire = () => { if (document[token] === ticket) delete document[token]; };
  const current = () => document[token] === ticket && location.href === href;
  const result = {applied:0, failed:0, scripts:[]};
  const tasks = [];
  for (const old of styles.length ? document.querySelectorAll('link[rel~="stylesheet"]') : []) {
    if (old.dataset.styleCandidate) continue;
    const original = old.href, url = new URL(original, document.baseURI);
    const clean = new URL(url);
    clean.search = clean.hash = '';
    if (!styles.includes(clean.href)) continue;
    tasks.push(new Promise(resolve => {
      const next = old.cloneNode(true);
      url.searchParams.set('_aieyra_style', revision);
      next.dataset.styleCandidate = '1';
      next.href = url.href;
      next.media = 'not all';
      next.removeAttribute('id');
      const finish = loaded => {
        clearTimeout(timer);
        next.onload = next.onerror = null;
        if (loaded && current() && old.isConnected && next.isConnected && old.href === original) {
          next.media = old.media;
          next.disabled = old.disabled;
          if (old.id) next.id = old.id;
          delete next.dataset.styleCandidate;
          old.remove();
          result.applied++;
        } else {
          next.remove();
          result.failed++;
        }
        resolve();
      };
      const timer = setTimeout(() => finish(false), 3000);
      next.onload = () => finish(true);
      next.onerror = () => finish(false);
      old.after(next);
    }));
  }
  if (scripts.length) {
    const detail = scripts.slice();
    detail.receipts = [];
    window.dispatchEvent(new CustomEvent('aieyra:presentation-updated', {detail}));
    if (detail.receipts.length) {
      let timer;
      const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), 2200); });
      tasks.push(Promise.all(detail.receipts.map(async value => {
        const receipt = await Promise.race([Promise.resolve(value).catch(() => null), timeout]);
        if (!current() || !scripts.includes(receipt?.file)) { result.failed++; return; }
        const applied = receipt.applied === true;
        result.scripts.push({file:receipt.file, applied});
        if (applied) result.applied++;
        else result.failed++;
      })).finally(() => clearTimeout(timer)));
    }
  }
  window.addEventListener('pagehide', retire, {once:true});
  try {
    await Promise.all(tasks);
    return current() ? result : undefined;
  } finally {
    window.removeEventListener('pagehide', retire);
    retire();
  }
}

function inside(dir, file) {
  if (!dir) return false;
  const rel = path.relative(dir, file);
  return !!rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}
function regular(file, directory = false) {
  try {
    const info = fs.lstatSync(file);
    if (directory ? !info.isDirectory() : !info.isFile() || info.nlink !== 1) return false;
    return !path.relative(file, fs.realpathSync.native(file));
  } catch { return false; }
}
function children(folder) {
  if (!regular(folder, true)) return [];
  return fs.readdirSync(folder, {withFileTypes:true}).filter(e => e.isDirectory()).map(e => e.name);
}
function bounded(work, ms) {
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('界面更新等待超时')), ms);
    timer.unref();
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

// file: documents often cannot inspect CSSStyleSheet.cssRules. Index actual
// local imports once and then reread only edited sheets, including cycles.
function importIndex(dirs, allowed) {
  const parents = new Map();
  let ready;
  async function read(file) {
    if (!allowed(file) || !regular(file)) return;
    const source = (await fs.promises.readFile(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    const deps = new Set();
    for (const m of source.matchAll(/@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^\s);]+))/gi)) {
      try {
        const url = new URL(m[1] || m[2] || m[3], pathToFileURL(file));
        if (url.protocol !== 'file:' || url.host) continue;
        const dep = fileURLToPath(url);
        if (allowed(dep)) deps.add(dep);
      } catch { /* Malformed imports do not grant access to another file. */ }
    }
    parents.set(file, deps);
  }
  async function scan(dir) {
    if (!regular(dir, true)) return;
    for (const entry of await fs.promises.readdir(dir, {withFileTypes:true})) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== 'node_modules') await scan(file);
      else if (entry.isFile() && /\.css$/i.test(file)) await read(file);
    }
  }
  return async changed => {
    if (!changed.length) return [];
    if (!ready) ready = Promise.all(dirs.map(scan)).catch(error => { ready = null; throw error; });
    await ready;
    await Promise.all(changed.map(read));
    const affected = new Set(changed);
    for (const dep of affected) for (const [file, deps] of parents) {
      if (deps.has(dep)) affected.add(file);
    }
    return [...affected];
  };
}

function watchStyles({root, officeProduct, contents, officeContents = () => null,
  verifyProgram, onError = console.warn, onBatch, assemblyRoot = path.resolve(root, '../..'),
  programs = require('../../../Program/official/catalog.cjs').programs}) {
  const folders = ['Client/Desktop/ui', 'Client/Desktop/renderer', 'Agent/presentation',
    'Program/os', 'Program/settings', 'Program/contacts', 'Program/workspace', 'Program/code', 'Program/operations',
    'Theme/official', 'Theme/runtime', 'Theme/contract', 'Halo/official', 'Halo/runtime', 'Halo/contract',
    'Tool/presentation', 'Tool/workbox/presentation'];
  for (const base of ['Tool/base/official', 'Tool/toolbox/official']) {
    for (const name of children(path.join(root, base))) folders.push(base + '/' + name + '/presentation');
  }
  const programDirs = new Map(programs.map(p => [path.join(p.root, 'ui'), p]));
  const officeDir = officeProduct && path.resolve(officeProduct, 'product/office/web');
  const pageDirs = ['Client/Desktop/ui','Client/Desktop/renderer'].map(name => path.resolve(root, name));
  const localDirs = [...folders.map(name => path.resolve(root, name)), ...programDirs.keys(),
    path.resolve(assemblyRoot, '中枢/UI'), path.resolve(assemblyRoot, '中枢/AIDEBUG')].filter(dir => regular(dir, true));
  const owner = file => [...programDirs].find(([dir]) => inside(dir, file))?.[1];
  const declared = (program, file) => !program || Object.hasOwn(program.manifest.files, path.relative(program.root, file).split(path.sep).join('/'));
  const allowed = file => localDirs.some(dir => inside(dir, file)) && declared(owner(file), file);
  const affected = importIndex(localDirs, allowed);
  const watchers = [], pending = new Set();
  let closed = false, busy = false, timer, first = 0, revision = 0;

  function sharedRoutes() {
    const routes = new Map(), file = officeProduct && path.join(officeProduct, 'os-assets.json');
    if (!file || !regular(file)) return routes;
    try {
      const assets = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      for (const [route, name] of Object.entries(assets)) {
        if (!/^\/(?!api\/)[^\\?#%]+\.(?:css|mjs)$/.test(route) ||
            route.slice(1).split('/').some(s => !s || s === '.' || s === '..') ||
            typeof name !== 'string' || path.isAbsolute(name) || path.extname(name) !== path.extname(route)) continue;
        const local = path.resolve(assemblyRoot, name);
        if (!inside(assemblyRoot, local) || !allowed(local)) continue;
        if (!routes.has(local)) routes.set(local, []);
        routes.get(local).push(route);
      }
    } catch (error) { onError(error); }
    return routes;
  }

  function schedule() {
    if (closed || busy) return;
    const now = Date.now();
    if (!first) first = now;
    clearTimeout(timer);
    // Merge editor rename bursts without starving a continuously saved file.
    timer = setTimeout(refresh, Math.max(0, Math.min(90, first + 400 - now)));
    timer.unref();
  }
  function snapshot() {
    const pages = [];
    for (const wc of new Set(contents())) {
      try {
        if (wc.isDestroyed()) continue;
        const href = wc.getURL(), frame = wc.mainFrame, link = wc === officeContents();
        if (link) {
          if (!/^http:\/\/127\.0\.0\.1:\d+\/(?:#.*)?$/.test(href)) continue;
          pages.push({wc, href, frame, link});
        } else if (href.startsWith('file:') && !new URL(href).host) {
          const page = fileURLToPath(href);
          if (/\.html$/i.test(page) && (pageDirs.includes(path.dirname(page)) || owner(page)) && regular(page))
            pages.push({wc, href, frame, page});
        }
      } catch (error) { onError(error); }
    }
    return pages;
  }
  async function refresh() {
    if (busy || closed || !pending.size) return;
    busy = true;
    first = 0;
    const batch = {kind:'styles', files:[], applied:0, failed:0, generation:++revision, scripts:[], officeScripts:[]};
    const changed = [...pending];
    pending.clear();
    const local = [], scripts = new Map(), office = new Set(), checks = new Map();
    const admitted = async file => {
      const program = owner(file);
      if (!program) return true;
      if (!declared(program, file)) return false;
      if (!checks.has(program)) checks.set(program, bounded(Promise.resolve().then(() => verifyProgram(program)), 2500)
        .catch(error => { onError(error); return false; }));
      return await checks.get(program) === true;
    };
    try {
      const routes = sharedRoutes(), pages = snapshot();
      // Windows editors can briefly remove the destination before the final
      // rename. A failed write must not evict the last working stylesheet.
      await Promise.all(changed.map(async file => {
        for (let i = 0; i < 3 && !regular(file) && !closed; i++) await new Promise(resolve => setTimeout(resolve, 35));
        if (closed || !await admitted(file) || !regular(file)) { batch.failed++; return; }
        batch.files.push(file);
        const css = /\.css$/i.test(file);
        if (inside(officeDir, file)) {
          if (css) office.add('/' + path.relative(officeDir, file).split(path.sep).map(encodeURIComponent).join('/'));
          else batch.officeScripts.push(file);
        } else if (css) local.push(file);
        else {
          scripts.set(pathToFileURL(file).href, {file, applied:false});
          if (routes.has(file)) batch.officeScripts.push(file);
        }
      }));
      const styles = [];
      for (const file of await affected(local)) {
        if (!await admitted(file) || !regular(file)) { batch.failed++; continue; }
        styles.push(pathToFileURL(file).href);
        for (const route of routes.get(file) || []) office.add(route);
      }
      if (closed || !(styles.length || scripts.size || office.size)) return;
      await Promise.all(pages.map(async ({wc, href, frame, page, link}) => {
        try {
          let urls = styles, modules = [...scripts.keys()];
          if (link) {
            if (!office.size) return;
            urls = [...office].map(route => new URL(route, href).href);
            modules = [];
          } else {
            if (!(urls.length || modules.length)) return;
            if (!await admitted(page)) { batch.failed++; return; }
            if (!regular(page)) return;
          }
          // A sibling can still be completing the same document. Let ready
          // windows apply immediately, but never deliver to a new frame.
          const current = () => !closed && !wc.isDestroyed() && wc.getURL() === href &&
            wc.mainFrame === frame && (!link || wc === officeContents());
          for (let n = 0; current() && wc.isLoadingMainFrame?.(); n++) {
            if (n >= 20) { batch.failed++; return; }
            await new Promise(resolve => setTimeout(resolve, 35));
          }
          if (!current()) return;
          const args = [href, urls, modules, batch.generation].map(v => JSON.stringify(v)).join(',');
          const target = frame?.executeJavaScript ? frame : wc;
          const result = await bounded(target.executeJavaScript('(' + updateDocument + ')(' + args + ')'), 3800);
          if (!result || closed || wc.isDestroyed() || wc.mainFrame !== frame || wc.getURL() !== href) return;
          batch.applied += result.applied;
          batch.failed += result.failed;
          for (const receipt of result.scripts) {
            const entry = scripts.get(receipt.file);
            if (entry && receipt.applied) entry.applied = true;
          }
        } catch (error) { batch.failed++; if (!closed) onError(error); }
      }));
    } catch (error) { batch.failed++; if (!closed) onError(error); }
    finally {
      busy = false;
      if (!closed && onBatch) {
        batch.scripts = [...scripts.values()];
        try { Promise.resolve(onBatch(batch)).catch(onError); } catch (error) { onError(error); }
      }
      if (pending.size && !closed) schedule();
    }
  }
  for (const dir of new Set(officeDir ? [...localDirs, officeDir] : localDirs)) {
    if (!regular(dir, true)) continue;
    try {
      const watcher = fs.watch(dir, {recursive:true, persistent:false}, (_event, name) => {
        if (closed || !name) return;
        const file = path.resolve(dir, String(name));
        if (!inside(dir, file) || /\.test\.mjs$/i.test(file)) return;
        if (dir === officeDir ? !/\.(css|mjs|js|html)$/i.test(file) : !/\.(css|mjs)$/i.test(file) || !allowed(file)) return;
        pending.add(file);
        schedule();
      });
      watcher.on('error', onError);
      watchers.push(watcher);
    } catch (error) { onError(error); }
  }
  return () => {
    closed = true;
    clearTimeout(timer);
    pending.clear();
    for (const watcher of watchers) watcher.close();
  };
}
module.exports = {watchStyles};
