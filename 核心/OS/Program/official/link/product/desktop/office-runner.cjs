'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const {watch} = require('node:fs');
const { ServiceHost } = require('./service-host.cjs');
const { readRecord, start, checkCandidate, sources, sourceRevision, startupExitCodes } = require('./office-process.cjs');

const isUnsafePath = value => typeof value !== 'string' || !value || /[\x00-\x1f\x7f]/.test(value) || /^(?:\\\\|\/\/)/.test(value);

async function writeSafeLog(logsDir, filename, text) {
  await fs.mkdir(logsDir, { recursive: true });
  const dirStat = await fs.lstat(logsDir);
  if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) throw Error('unsafe_log_dir');
  const target = path.join(logsDir, filename);
  try {
    const st = await fs.lstat(target);
    if (st.isSymbolicLink() || !st.isFile()) throw Error('unsafe_log_target');
  } catch (err) {
    if (err?.code !== 'ENOENT') throw err;
  }
  const tmp = `${target}.${crypto.randomUUID()}.tmp`;
  const handle = await fs.open(tmp, 'wx', 0o600);
  try {
    try { await handle.writeFile(text, 'utf8'); await handle.sync(); } finally { await handle.close(); }
    await fs.rename(tmp, target);
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }
}

// Only the runner that owns the Python child can drain it for a source update.
// Start the successor via a new Node process so its JS and Python imports are fresh.
function watchCode(onChange,onError) {
  const watchers=[];
  let timer;
  function changed() {clearTimeout(timer);timer=setTimeout(onChange,1200);}
  for(const [folder,accept,recursive] of sources) {
    try {
      const watcher=watch(folder,{recursive,persistent:false},(_,name)=>{if(!name || accept(String(name)))changed();});
      watcher.on('error',onError);
      watchers.push(watcher);
    } catch(error) {onError(error);}
  }
  changed(); // Reconcile changes made between loading the service and attaching the watchers.
  return ()=>{clearTimeout(timer);for(const watcher of watchers)watcher.close();};
}

async function run(dataRoot, port, crashCount) {
  const runtimeRoot = path.join(dataRoot, 'runtime');
  const watching=process.env.AIEYRA_SERVICE_RELOAD!=='0';
  const loadedRevision=watching?await sourceRevision():null;
  const office = new ServiceHost({
    linkRoot: path.resolve(__dirname, '..'), dataRoot, runtimeRoot, port, localLink: true, nodeExecutable:process.execPath,
  });
  try {
    await office.start();
  } catch (error) {
    if (error.message !== 'already_running') throw error;
    return;
  }
  const current = await readRecord(path.join(runtimeRoot, 'office.json'));
  if (current?.pid !== office.child.pid) {
    await office.stop();
    throw new Error('office_identity_unconfirmed');
  }
  const stopRequest = path.join(runtimeRoot, 'office-stop.json');
  const readyAt=Date.now();
  let reading = false, reload=false, explicitlyStopped=false;
  let checking = false, pending = false;
  async function report(error) {
    const logs=path.join(dataRoot,'logs');
    try {
      await writeSafeLog(logs,'office-update.log',new Date().toISOString()+' '+error.message);
    } catch(logError) {console.error(logError.message);}
  }
  // Editors can keep saving while an isolated office opens its database. Keep
  // only one automatic probe alive and re-read the latest bytes afterwards.
  async function checkUpdates() {
    pending = true;
    if (checking) return;
    checking = true;
    try {
      while (pending && !office.stopping && !explicitlyStopped) {
        pending = false;
        try {
          const candidate = await sourceRevision();
          if (candidate === loadedRevision || pending) continue;
          await checkCandidate(process.execPath, candidate);
          if (pending || office.stopping || explicitlyStopped) continue;
          reload = true;
          await office.stop();
        } catch (error) {
          if (!pending && !office.stopping && !explicitlyStopped) await report(error);
        }
      }
    } finally {
      checking = false;
    }
  }
  const unwatch = watching ? watchCode(checkUpdates, report) : () => {};
  const stopProjection=require('./public-office.cjs').publishOffice({dataRoot,origin:office.origin,report});
  const timer = setInterval(async () => {
    if (reading) return;
    reading = true;
    try {
      const request = await readRecord(stopRequest);
      if (request?.runtime_id === current.runtime_id) {explicitlyStopped=true;await office.stop();}
    } catch (error) {
      console.error(error.message);
    } finally {
      reading = false;
    }
  }, 350);
  let result;
  try {
    result = await office.exited;
  } finally {
    clearInterval(timer);
    unwatch();
    await stopProjection();
  }
  if(explicitlyStopped || (await readRecord(stopRequest))?.runtime_id===current.runtime_id)return;
  if(reload){
    await start(process.execPath,dataRoot,current.port);
  }else if(result.code || result.signal){
    const failure=new Error('office_exit_'+(result.code??result.signal));
    if(Date.now()-readyAt>=60000)crashCount=0;
    if(crashCount>=3)throw failure;
    await report(failure);
    await new Promise(resolve=>setTimeout(resolve,500*2**crashCount));
    if((await readRecord(stopRequest))?.runtime_id===current.runtime_id)return;
    await start(process.execPath,dataRoot,current.port,crashCount+1);
  }
}

const [, , dataRoot, port, attempts='0'] = process.argv;
const portText = String(port ?? '').trim();
const portNum = /^\d+$/.test(portText) ? Number(portText) : -1;
if (isUnsafePath(dataRoot) || !path.isAbsolute(dataRoot) || !Number.isInteger(portNum) || portNum < 0 || portNum > 65535 || !/^[0-3]$/.test(attempts)) process.exit(2);
void run(dataRoot, portNum, Number(attempts)).catch(async error => {
  // An attached starter observes this exit even if the profile log is unwritable.
  process.exitCode = startupExitCodes.get(error.message) ?? 1;
  const log = path.join(dataRoot, 'logs');
  try {
    await writeSafeLog(log, 'office-startup.log', new Date().toISOString() + ' ' + error.message + '\n');
  } catch (logError) {
    console.error(logError.message);
  }
});
