'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const {createHash} = require('node:crypto');

const nameKey = name => process.platform === 'win32' ? String(name).toLowerCase() : String(name);

// The name from fs.watch is only a hint. Never load it, scan a directory or
// follow an editor's temporary replacement to a different service.
function snapshot(file) {
  const stat = fs.lstatSync(file, {bigint:true});
  if (!stat.isFile() || nameKey(fs.realpathSync.native(file)) !== nameKey(file))
    throw Error('Service source changed location: ' + file);
  const bytes = fs.readFileSync(file);
  const after = fs.lstatSync(file, {bigint:true});
  if (!after.isFile() || stat.ino !== after.ino || stat.mtimeNs !== after.mtimeNs ||
      stat.ctimeNs !== after.ctimeNs || after.size !== BigInt(bytes.length))
    throw Error('Service source changed during read: ' + file);
  const digest = createHash('sha256').update(bytes).digest('hex');
  return {bytes, digest, revision:`${stat.ino}:${stat.mtimeNs}:${stat.ctimeNs}:${digest}`};
}

// Compiling the original filename keeps relative imports and self-references
// correct. Release the parent's reference to each rejected or retired module.
// Existing calls may still have a reference to their own service instance.
function compile(file, bytes, factory, args, validate) {
  const previous = require.cache[file];
  const candidate = new Module(file, module);
  candidate.filename = file;
  candidate.paths = Module._nodeModulePaths(path.dirname(file));
  require.cache[file] = candidate;
  try {
    candidate._compile(bytes.toString('utf8'), file);
    candidate.loaded = true;
    const service = candidate.exports[factory](...args);
    if (!service || typeof service !== 'object') throw Error('Invalid service: ' + factory);
    validate?.(service);
    return service;
  } catch (error) {
    if (previous) require.cache[file] = previous;
    else delete require.cache[file];
    throw error;
  } finally {
    const keep = require.cache[file];
    module.children = module.children.filter(child => child.filename !== file || child === keep);
  }
}

// The facade and its method identities survive reloads. A method invoked
// before a commit retains its original receiver until that call completes.
function bindings(current, factory) {
  const facade = {};
  const keys = Object.keys(current);
  for (const key of keys) {
    if (typeof current[key] === 'function') facade[key] = (...params) => current[key](...params);
    else Object.defineProperty(facade, key, {enumerable:true, get:() => current[key]});
  }
  return {
    facade,
    validate(next) {
      for (const key of keys) {
        if (!Object.hasOwn(next,key) || typeof next[key] !== typeof current[key])
          throw Error('Service interface changed: ' + factory + '.' + key);
      }
    },
    commit(next) { current = next; }
  };
}

function createLiveServices({enabled = true, onError = console.warn, onBatch} = {}) {
  const stops = [], pending = new Set();
  let quiet, deadline, closed = false, generation = 0;
  async function report(error) {
    if (closed) return;
    try { await onError(error); } catch { /* Reporting must not stop the host. */ }
  }
  async function publish(event) {
    try { await onBatch(event); } catch (error) { report(error); }
  }
  function cancel() {
    clearTimeout(quiet); clearTimeout(deadline);
    quiet = deadline = undefined;
  }
  function flush() {
    cancel();
    const work = [...pending], files = new Set();
    pending.clear();
    let applied = 0, failed = 0;
    for (const service of work) {
      if (closed) return;
      try {
        if (!service.reload()) continue;
        applied++;
      } catch (error) {
        failed++;
        report(error);
      }
      files.add(service.file);
    }
    if (!closed && files.size && onBatch) {
      publish({kind:'services', files:[...files], applied, failed, generation:++generation});
    }
  }
  function enqueue(service) {
    if (closed) return;
    pending.add(service);
    clearTimeout(quiet);
    quiet = setTimeout(flush, 85);
    quiet.unref();
    // A steady stream of saves must not starve this or another service.
    if (!deadline) {
      deadline = setTimeout(flush, 350);
      deadline.unref();
    }
  }
  function open(file, factory, args, check) {
    if (closed) throw Error('Service manager is closed');
    if (!enabled) return require(file)[factory](...args);
    file = require.resolve(file);
    const initial = snapshot(file);
    const view = bindings(compile(file, initial.bytes, factory, args), factory);
    let accepted = initial.digest, seen = initial.revision, misses = 0;
    const service = {file, reload() {
      let source;
      try { source = snapshot(file); }
      catch (error) {
        // A rename normally completes before the debounce window. Allow
        // another short gap without dropping the last working generation.
        if (++misses <= 2) enqueue(service);
        else if (misses === 3) throw error;
        return false;
      }
      misses = 0;
      if (seen === source.revision) return false;
      seen = source.revision;
      if (accepted === source.digest) return false;
      const next = compile(file, source.bytes, factory, args, candidate => {
        view.validate(candidate);
        // Validation and publication must finish in one turn while this
        // module owns the cache slot. Never commit a pending verdict.
        const verdict = check?.(candidate);
        if (verdict && typeof verdict.then === 'function') {
          Promise.resolve(verdict).catch(() => {});
          throw Error('Service check must be synchronous: ' + factory);
        }
        if (verdict === false) throw Error('Service check failed: ' + factory);
        if (closed) throw Error('Service manager is closed');
      });
      view.commit(next);
      accepted = source.digest;
      return true;
    }};
    const basename = nameKey(path.basename(file));
    const changed = () => enqueue(service);
    try {
      const watcher = fs.watch(path.dirname(file), {persistent:false}, (_event, name) => {
        if (!name || nameKey(name) === basename) changed();
      });
      watcher.on('error', report);
      stops.push(() => watcher.close());
    } catch (error) { report(error); }
    // Poll only the registered path. This covers dropped events and replacing
    // the parent directory. Duplicate notifications are skipped by digest.
    if (!closed) try {
      fs.watchFile(file, {persistent:false, interval:1200}, changed);
      stops.push(() => fs.unwatchFile(file, changed));
    } catch (error) { report(error); }
    // A save may have landed during initial construction, before either
    // watcher was ready. Reconcile once after both registrations.
    if (!closed) try {
      if (snapshot(file).revision !== initial.revision) changed();
    } catch { changed(); }
    return view.facade;
  }
  return {open, close() {
    if (closed) return;
    closed = true;
    cancel();
    pending.clear();
    for (const stop of stops.splice(0)) stop();
  }};
}
module.exports = {createLiveServices};
