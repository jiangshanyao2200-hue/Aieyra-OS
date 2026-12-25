'use strict';

// Local developer enrollment belongs to this account and this exact source tree.
// Neither a package manifest nor a renderer request can select a native source root.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash, randomUUID} = require('node:crypto');

function binding(root) {
  const source = fs.realpathSync.native(root);
  const key = createHash('sha256').update(process.platform === 'win32' ? source.toLowerCase() : source).digest('hex');
  const state = process.env.LOCALAPPDATA || process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state');
  return {source, file:path.join(state, 'Aieyra', 'native-development', key + '.json')};
}

function enabled(root) {
  if (process.env.AIEYRA_SERVICE_RELOAD === '0') return false;
  try {
    const {source, file} = binding(root);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 8192 || path.relative(file, fs.realpathSync.native(file))) return false;
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    return record.schema === 1 && record.source === source;
  } catch { return false; }
}

// Directory events cover both an in-place write and an editor's atomic rename.
// A missing notification is harmless: every real program call also revalidates.
function watchSources(program, refresh, onError = console.warn) {
  let watcher, timer, closed = false;
  function schedule(_event, name) {
    if (closed || (name && !program.liveFiles.includes(String(name)))) return;
    clearTimeout(timer);
    timer = setTimeout(() => Promise.resolve().then(refresh).catch(onError), 150);
    timer.unref();
  }
  try {
    watcher = fs.watch(program.root, {persistent:false}, schedule);
    watcher.on('error', onError);
  } catch (error) { onError(error); }
  return () => { closed = true; clearTimeout(timer); watcher?.close(); };
}

if (require.main === module) {
  const root = path.resolve(__dirname, '../../..');
  const {source, file} = binding(root);
  switch (process.argv[2]) {
    case 'enable': {
      fs.mkdirSync(path.dirname(file), {recursive:true, mode:0o700});
      const stage = file + '.' + randomUUID();
      try {
        fs.writeFileSync(stage, JSON.stringify({schema:1, source}), {flag:'wx', mode:0o600});
        fs.renameSync(stage, file);
      } finally { fs.rmSync(stage, {force:true}); }
      break;
    }
    case 'disable': fs.rmSync(file, {force:true}); break;
    case 'status': break;
    default: throw Error('Use enable, disable or status');
  }
  console.log(JSON.stringify({source, enabled:enabled(root)}));
}
module.exports = {enabled, watchSources};
