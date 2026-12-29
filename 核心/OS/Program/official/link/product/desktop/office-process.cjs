'use strict';

const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const runFile = require('node:util').promisify(execFile);
const { setTimeout: delay } = require('node:timers/promises');
const { createHash, randomUUID } = require('node:crypto');
const { Script } = require('node:vm');
const { officePort } = require('./profile.cjs');

const runner = path.join(__dirname, 'office-runner.cjs');
const product = path.resolve(__dirname, '..');
const startupExitCodes = new Map([['office_port_in_use', 3], ['office_port_access_denied', 4]]);
const sources = [
  [__dirname, name => ['office-runner.cjs', 'office-process.cjs', 'service-host.cjs','public-office.cjs','profile.cjs'].includes(name), false],
  [path.join(product, 'office/service'), name => name.endsWith('.py'), true],
  [path.join(product, 'runtime/coordination_core'), name => name.endsWith('.py'), true],
  [path.join(product, 'runtime'), name => name === 'office.py', false],
  [path.dirname(product), name => ['package.json','os-assets.json'].includes(name), false],
];

// The watcher and the restart menu must agree on the bytes they are testing.
// Saving the same bytes can change timestamps on Windows.
async function sourceRevision() {
  const files = [];
  for (const [folder, accept, recursive] of sources) {
    for (const name of await fs.readdir(folder, {recursive})) {
      if (accept(name)) files.push(path.join(folder, name));
    }
  }
  const hash = createHash('sha256');
  for (const file of files.sort()) {
    const bytes = await fs.readFile(file);
    hash.update(JSON.stringify([path.relative(product, file), bytes.length])).update(bytes);
  }
  return hash.digest('hex');
}

function sameRealPath(a, b) {
  const normA = process.platform === 'win32' ? path.resolve(a).toLowerCase() : path.resolve(a);
  const normB = process.platform === 'win32' ? path.resolve(b).toLowerCase() : path.resolve(b);
  return path.relative(normA, normB) === '';
}

async function readBoundedText(file, maxBytes = 65536) {
  if (typeof file !== 'string' || !file || /[\x00-\x1f\x7f]/.test(file) || /^[\\/]{2}/.test(file)) {
    throw new Error('invalid_record_path');
  }
  const lstat = await fs.lstat(file);
  if (lstat.isSymbolicLink() || !lstat.isFile() || lstat.size > maxBytes) {
    throw new Error('invalid_record_file');
  }
  const flags = fsSync.constants.O_RDONLY | (fsSync.constants.O_NOFOLLOW || 0);
  const handle = await fs.open(file, flags);
  try {
    const fstat = await handle.stat();
    if (!fstat.isFile() || fstat.size > maxBytes || (lstat.ino && fstat.ino && (fstat.dev !== lstat.dev || fstat.ino !== lstat.ino))) {
      throw new Error('invalid_record_file');
    }
    const buf = Buffer.allocUnsafe(Math.min(maxBytes + 1, fstat.size + 1));
    let total = 0;
    while (total < buf.length) {
      const { bytesRead } = await handle.read(buf, total, buf.length - total, null);
      if (!bytesRead) break;
      total += bytesRead;
    }
    if (total > maxBytes) throw new Error('invalid_record_file');
    return buf.subarray(0, total).toString('utf8');
  } finally {
    await handle.close();
  }
}

async function readRecord(file) {
  // On Windows the departing runtime can have its record pending deletion
  // while a new opener is checking the same path.
  for (let attempt = 0; ; attempt++) {
    try {
      return JSON.parse(await readBoundedText(file, 65536));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      if (process.platform !== 'win32' || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt >= 5) throw error;
      await delay(20 * (attempt + 1));
    }
  }
}

async function instance(dataRoot) {
  return readRecord(path.join(dataRoot, 'runtime', 'office.json'));
}

async function health(dataRoot) {
  const current = await instance(dataRoot);
  if (current?.state !== 'ready' || !Number.isInteger(current.port) ||
      current.port < 1 || current.port > 65535) return null;
  const origin = 'http://127.0.0.1:' + current.port;
  let reply;
  try {
    const response = await fetch(origin + '/api/health', { redirect: 'error', signal: AbortSignal.timeout(1200) });
    if (response.ok) reply = await response.json();
  } catch { return null; }
  if (reply?.service === 'aieyra-together-link' && !reply.runtime_id && !reply.aidebug) {
    throw new Error('legacy_office_close_window_to_upgrade');
  }
  if (reply?.service !== 'aieyra-together-link' || reply.pid !== current.pid ||
      reply.runtime_id !== current.runtime_id || reply.aidebug) {
    throw new Error('office_identity_unconfirmed');
  }
  if (!path.isAbsolute(reply.source_root || '') || !sameRealPath(await fs.realpath(path.dirname(product)), await fs.realpath(reply.source_root))) {
    throw new Error('office_development_source_mismatch');
  }
  return { ...reply, origin };
}

function launch(electron, dataRoot, port, crashCount) {
  const worker = spawn(electron, [runner, dataRoot, String(port), String(crashCount)], {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    detached: true, windowsHide: true, stdio: 'ignore',
  });
  worker.unref();
  return worker;
}

async function probeOffice(dataRoot) {
  const {ServiceHost} = require('./service-host.cjs');
  const office = new ServiceHost({linkRoot:product, dataRoot, runtimeRoot:path.join(dataRoot,'runtime'),
    port:0, localLink:true, verifyCanvas:true, nodeExecutable:process.execPath});
  try {
    const origin=await office.start();
    const live=await health(dataRoot);
    if(!live || live.origin!==origin || live.pid!==office.child.pid ||
        live.source_root!==await fs.realpath(path.dirname(product)) || !/^[a-f0-9]{32}$/.test(live.office_id))
      throw Error('office_candidate_identity_unconfirmed');
    const reply=await fetch(origin+'/api/local-stations?view=canvas',{redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{Referer:origin+'/', 'Sec-Fetch-Dest':'empty'}});
    if(!reply.ok)throw Error('office_candidate_canvas_unavailable');
    const canvas=await reply.json();
    if(canvas.office_id!==live.office_id || canvas.runtime_id!==live.runtime_id ||
        !/^[0-9a-f]{16}$/.test(canvas.canvas_revision) ||
        !['core','maintainer','center'].every(id=>canvas.permanent_stations?.some(row=>row.id===id)))
      throw Error('office_candidate_canvas_unconfirmed');
    return live;
  } finally {
    const exit=await office.stop();
    if(exit.code || exit.signal)throw Error('office_candidate_start_or_shutdown_failed\n'+office.diagnostics.trim());
  }
}

// A normal save exercises the real service once. Storage rehearsals can also
// exercise the second boot against the database left by the first process.
async function checkStartup(dataRoot) {
  new Script(await fs.readFile(runner,'utf8'),{filename:runner});
  await fs.mkdir(path.join(dataRoot,'config'),{recursive:true});
  await fs.writeFile(path.join(dataRoot,'config/control.json'),JSON.stringify({
    coordination_mode:'local',foreground_only:true,local_projects:[{id:'os',name:'OS',root:dataRoot,source:''}],
  }),{flag:'wx'});
  const first = await probeOffice(dataRoot);
  if(process.env.AIEYRA_LINK_VERIFY_REOPEN!=='1')return;
  try {
    const reopened = await probeOffice(dataRoot);
    if (reopened.office_id !== first.office_id || reopened.runtime_id === first.runtime_id)
      throw new Error('office_candidate_identity_unconfirmed');
  } catch (error) {
    throw new Error('office_candidate_reopen_failed: ' + error.message, {cause:error});
  }
}

// The probe loads this module, service-host and the active Python service.
async function preflightCandidate(electron) {
  const manifest=JSON.parse(await fs.readFile(path.join(product,'../package.json'),'utf8'));
  if(manifest.name!=='aieyra-link'||!manifest.version)throw Error('invalid_office_release');
  const temporary=await fs.mkdtemp(path.join(await fs.realpath(require('node:os').tmpdir()),'aieyra-link-preflight-'));
  try {
    await runFile(electron,[__filename,'--check-startup',temporary],{cwd:product,windowsHide:true,timeout:55000,
      env:{...process.env,ELECTRON_RUN_AS_NODE:'1',APPDATA:temporary,LOCALAPPDATA:temporary}});
  } finally {
    await fs.rm(temporary,{recursive:true,force:true,maxRetries:8,retryDelay:250});
  }
}

async function checkCandidate(electron, revision) {
  const expected = revision ?? await sourceRevision();
  let failure;
  try {
    await preflightCandidate(electron);
  } catch (error) {
    failure = error;
  }
  // A second save can break a probe that already imported the previous bytes.
  // In that case its startup result cannot describe the candidate on disk.
  const actual = await sourceRevision();
  if (actual !== expected) throw new Error('office_candidate_changed', {cause: failure});
  if (failure) throw failure;
}

async function start(electron, dataRoot, port = officePort, crashCount = 0) {
  let info = await health(dataRoot);
  if (!info) {
    let failure;
    const worker = launch(electron, dataRoot, port, crashCount);
    const onError = () => { failure = 'office_runner_spawn_failed'; };
    const onExit = (code, signal) => {
      // A redundant runner exits cleanly when another starter owns the office lock.
      if (code || signal) {
        failure = Array.from(startupExitCodes).find(([, status]) => status === code)?.[0] ?? 'office_runner_exited';
      }
    };
    worker.once('error', onError);
    worker.once('exit', onExit);
    const deadline = Date.now() + 32000;
    try {
      do {
        await delay(300);
        info = await health(dataRoot);
        if (!info && failure) throw new Error(failure);
      } while (!info && Date.now() < deadline);
    } finally {
      worker.removeListener('error', onError);
      worker.removeListener('exit', onExit);
    }
  }
  if (!info) throw new Error('office_start_timeout');
  const manifest=JSON.parse(await fs.readFile(path.join(__dirname,'../../package.json'),'utf8'));
  if (info.release !== manifest.version) throw new Error('office_release_mismatch');
  return info;
}

async function stop(dataRoot,expected) {
  const current = await instance(dataRoot);
  if(expected && current?.runtime_id!==expected) throw new Error('office_instance_changed');
  if (!current) return;
  if (current.state !== 'ready') throw new Error('office_starting_retry');
  await health(dataRoot);
  const runtime = path.join(dataRoot, 'runtime');
  const request = path.join(runtime, 'office-stop.json');
  const temporary = path.join(runtime, 'office-stop-' + randomUUID() + '.tmp');
  try {
    await fs.writeFile(temporary, JSON.stringify({ runtime_id: current.runtime_id }), { flag: 'wx' });
    await fs.rename(temporary, request);
  } finally {
    await fs.rm(temporary, { force: true });
  }
  const deadline = Date.now() + 32000;
  while ((await instance(dataRoot))?.runtime_id === current.runtime_id) {
    // The stop request also cancels the runner's crash recovery. A child that
    // has already exited cannot unlink its record or acknowledge shutdown.
    if(Number.isSafeInteger(current.pid) && current.pid>0){
      try {process.kill(current.pid,0);} catch(error){if(error.code==='ESRCH')return;throw error;}
    }
    if (Date.now() >= deadline) throw new Error('office_stop_timeout');
    await delay(250);
  }
}

async function restart(electron,dataRoot,port,expected) {
  const before=await health(dataRoot);
  if(expected && (!before || before.runtime_id!==expected)) throw new Error('office_instance_changed');
  if(!before) return start(electron,dataRoot,port);
  // An older office already publishes its CLI in the guide. Compare real
  // paths so a backup checkout cannot replace the running development source.
  const response = await fetch(before.origin + '/api/office/guide', {
    redirect:'error', signal:AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error('office_development_source_unconfirmed');
  const guide = await response.json();
  if (guide.origin !== before.origin || typeof guide.join_command !== 'string' || !path.isAbsolute(guide.join_command)) {
    throw new Error('office_development_source_unconfirmed');
  }
  const [running, candidate] = await Promise.all([
    fs.realpath(guide.join_command), fs.realpath(path.resolve(__dirname, '../../aieyra-link.cmd')),
  ]);
  if (!sameRealPath(running, candidate)) throw new Error('office_development_source_mismatch');
  await checkCandidate(electron);
  await stop(dataRoot,before.runtime_id);
  const next=await start(electron,dataRoot,Number(new URL(before.origin).port));
  if(next.office_id!==before.office_id || next.runtime_id===before.runtime_id) throw new Error('office_restart_identity_mismatch');
  return next;
}

module.exports = { start, stop, restart, health, readRecord, checkCandidate, sources, sourceRevision, startupExitCodes };

if(require.main===module && process.argv[2]==='--check-startup'){
  checkStartup(process.argv[3]).catch(error=>{console.error(error.message);process.exitCode=1;});
}
