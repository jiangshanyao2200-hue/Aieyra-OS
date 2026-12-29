'use strict';

const fs = require('node:fs/promises');
const {realpathSync} = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');

const runFile = promisify(execFile);
const canvasScript = "({ready:document.documentElement.dataset.linkReady==='true'&&!!document.querySelector('#canvas'),release:document.documentElement.dataset.release,runtime:document.querySelector('#canvas')?.dataset.runtimeId})";
// Read facts in the same document evaluation as the existing runtime check.
// An older page or a broken observer must never affect office availability.
const proofScript = `(()=>{const result=${canvasScript};try{result.operation=window[Symbol.for('aieyra.link.station-proof')]?.();}catch{}return result;})()`;

// The host permits fragment navigation within the office's root document.
function isOfficePage(page, url) {
  return Boolean(page && !page.isDestroyed() && page.getURL().split('#')[0] === url);
}

// A suspended renderer must not hold up a service sample or a restart decision.
// Share each attempt until its deadline. A late reply cannot replace a subsequent read.
const canvasReads = new WeakMap();
function readCanvasIdentity(page, runtime, station=false) {
  const existing = canvasReads.get(page);
  if (existing && existing.runtime === runtime && (!station || existing.station)) return existing.result;
  let timer;
  const reply = Promise.resolve().then(() => page.executeJavaScript(station?proofScript:canvasScript)).catch(() => null);
  const result = Promise.race([reply, new Promise(resolve => {
    timer = setTimeout(() => resolve(null), 1500);
  })]).finally(() => {
    clearTimeout(timer);
    if (canvasReads.get(page)?.result === result) canvasReads.delete(page);
  });
  canvasReads.set(page, {runtime, result, station});
  return result;
}

// Chromium reports transient loopback disconnects both by name and by errno.
// ERR_ABORTED (-3), e.g. when another navigation takes ownership, must propagate.
const transientNavigation = new Set(['ERR_CONNECTION_CLOSED','ERR_CONNECTION_RESET',
  'ERR_CONNECTION_REFUSED','ERR_CONNECTION_TIMED_OUT','ERR_TIMED_OUT','ERR_EMPTY_RESPONSE',
  -100,-101,-102,-118,-7,-324]);

// A successful HTTP navigation does not guarantee that the module graph loaded.
// Offline canvases finish booting too. Never reload a healthy editor for a lost poll.
async function ensureOfficeCanvas(page, url, {fresh = false} = {}) {
  const loaded = async (reuse=false) => {
    if (!isOfficePage(page, url) || page.isCrashed?.()) return false;
    const identity = await readCanvasIdentity(page, 'boot');
    // An in-flight replacement or an unanswered probe is not evidence that
    // the current document is blank. Avoid discarding a draft in that case.
    if (reuse && !page.isCrashed?.() && (page.isLoadingMainFrame?.() || identity == null)) return isOfficePage(page,url);
    return isOfficePage(page, url) && (identity?.ready || Boolean(identity?.runtime));
  };
  if (!fresh && await loaded(true)) return;
  const attempts = fresh ? 2 : 1;
  for (let i = 0; i < attempts && !page.isDestroyed(); i++) {
    try {
      await page.loadURL(url);
    } catch (error) {
      if (i+1 >= attempts || page.isDestroyed() || page.isLoadingMainFrame?.() ||
          ![error?.code,error?.errno].some(code=>transientNavigation.has(code))) throw error;
      await new Promise(resolve=>setTimeout(resolve,200));
      if (page.isDestroyed() || page.isLoadingMainFrame?.()) throw error;
      continue;
    }
    if (await loaded()) return;
  }
  throw Error('Link 界面未能加载，请重新打开 Link。');
}

// Core sets the foreground marker only for an isolated AIDEBUG profile.
// Ordinary module launches always use the Link inside this OS installation.
function linkProductRoot(root, config, env=process.env) {
  if (typeof config === 'string' && path.isAbsolute(config) && env.AIEYRA_FOREGROUND_DEMO === config &&
      path.isAbsolute(env.AIEYRA_LINK_OFFICE_ROOT || ''))
    return env.AIEYRA_LINK_OFFICE_ROOT;
  const product = path.join(root, 'Program/official/link');
  // A grouped installation can still share the office already running at its former fixed address.
  if (path.basename(root) === 'Aieyra OS') {
    const previous = path.join(path.dirname(root), 'Program/official/link');
    try { if (!path.relative(previous, realpathSync.native(product))) return previous; }
    catch { /* Office discovery reports a missing or unreadable installation. */ }
  }
  return product;
}

async function officeCommand(productRoot, electron) {
  const manifestFile = path.join(productRoot, 'package.json');
  const script = path.join(productRoot, 'product/desktop/office-control.cjs');
  const executable = electron ?? path.join(productRoot, 'node_modules/electron/dist/electron.exe');
  // Discovery and every launch must resolve the same installed product.
  for (const file of [manifestFile, script, executable]) {
    if (path.relative(file, await fs.realpath(file)) || !(await fs.stat(file)).isFile())
      throw Error('office_product_unavailable');
  }
  const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
  if (manifest?.name !== 'aieyra-link' || typeof manifest.version !== 'string' || !manifest.version.trim())
    throw Error('office_product_unavailable');
  return {executable, script};
}

function officeEnvironment(env, profile) {
  // The office owns its profile. Keep its reload preference and OS environment.
  const keep = Object.entries(env).filter(([name]) =>
    /^AIEYRA_SERVICE_RELOAD$/i.test(name) ||
    !/^(?:AIEYRA_|ELECTRON_|NODE_OPTIONS$|CODEX_THREAD_ID$|CLAUDE_CODE_SESSION_ID$|CURSOR_CONVERSATION_ID$)/i.test(name));
  return {...Object.fromEntries(keep), ELECTRON_RUN_AS_NODE:'1',
    ...(profile && {AIEYRA_RESEARCH_LINK_PROFILE:profile.root,AIEYRA_RESEARCH_LINK_PORT:String(profile.port),
      AIEYRA_RESEARCH_LINK_PROJECT:profile.project})};
}

// Link's release-owned status command verifies both the service and the window.
function createLinkOfficeStatus({productRoot, profile, electron, env = process.env, run = runFile, now = Date.now, includeOffice = false, workspacePage}) {
  let pending, cached, identity, sampledAt = -Infinity;

  async function sample() {
    identity=null;
    let command;
    try {
      command = await officeCommand(productRoot, electron);
    } catch { return null; }

    try {
      const {stdout} = await run(command.executable, [command.script, 'status'], {
        cwd:productRoot, env:officeEnvironment(env,profile), timeout:5000, windowsHide:true, maxBuffer:16384,
      });
      const row = JSON.parse(stdout);
      const checked_at = new Date(now()).toISOString();
      if (row?.state === 'offline') {
        return {installed:true, available:false, service_state:'offline', desktop_state:'unconfirmed', checked_at};
      }
      if (row?.service === 'aieyra-together-link' && Number.isSafeInteger(row.pid) && row.pid > 0 &&
          (!profile || !profile.port || row.origin==='http://127.0.0.1:'+profile.port) &&
          /^[a-f0-9]{32}$/.test(row.runtime_id) && /^[a-f0-9]{32}$/.test(row.office_id) && !row.aidebug) {
        const desktop = row.desktop?.state;
        identity={url:row.origin+'/',release:row.release,runtime:row.runtime_id};
        const endpoint = includeOffice && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(row.origin) &&
          new URL(row.origin).origin === row.origin ? {origin:row.origin, office_id:row.office_id} : {};
        return {...endpoint,installed:true, available:true, service_state:'online', release:row.release,
          desktop_state:['current','mismatch'].includes(desktop) ? desktop : 'unconfirmed', checked_at};
      }
      return {installed:true, available:false, service_state:'unknown', reason:'office_identity_unconfirmed', checked_at};
    } catch (error) {
      let reason = error.killed ? 'office_probe_timeout' : 'office_probe_failed';
      try {
        const detail = JSON.parse(error.stderr).error;
        if (['office_identity_unconfirmed','legacy_office_close_window_to_upgrade'].includes(detail)) reason = detail;
      } catch {}
      return {installed:true, available:false, service_state:'unknown', reason, checked_at:new Date(now()).toISOString()};
    }
  }

  return async function readLink(refresh=false, {station=false,cachedOnly=false}={}) {
    const age = now() - sampledAt;
    // A passive diagnostic must not start a service command or wait on one.
    if (cachedOnly && (pending || !identity || !workspacePage?.() || age<0))return null;
    if (!cachedOnly && !pending && (refresh || age < 0 || age >= 15000)) {
      pending = sample().then(result => {
        cached = result;
        sampledAt = now();
        return result;
      }).finally(() => { pending = null; });
    }
    // Retry one superseded sample. Continuous restarts must not hold the reader open.
    for (let attempt = 0; attempt < 2; attempt++) {
      if(cachedOnly && pending)return null;
      const base = pending ? await pending : cached;
      if (pending || cached !== base) continue;
      const expected = identity, page = workspacePage?.();
      if (!base?.available || !expected || !isOfficePage(page, expected.url)) return base;
      const document = await readCanvasIdentity(page, expected.runtime,station);
      // Service evidence alone cannot confirm a docked page across a restart.
      if (pending || identity !== expected || cached !== base) continue;
      if (workspacePage() !== page || !isOfficePage(page, expected.url)) return base;
      if (!document?.release || !document.runtime) return {...base, desktop_state:'unconfirmed'};
      const matches = document.release === expected.release && document.runtime === expected.runtime;
      if (station && matches && document.ready && document.operation?.scenario==='link.station') {
        const {safeOperation}=await import('../ui/operation-evidence.mjs');
        const operation=safeOperation(document.operation,now());
        if(operation && !pending && identity===expected && workspacePage()===page && isOfficePage(page,expected.url))
          return {...base,desktop_state:'current',operation};
      }
      return {...base, desktop_state:matches ? 'current' : 'mismatch'};
    }
    if(cachedOnly)return null;
    const latest = pending ? await pending : cached;
    return latest?.available ? {...latest, desktop_state:'unconfirmed'} : latest;
  };
}

async function controlLinkOffice(productRoot,action,expectedRuntime,{profile,electron}={}){
  const {executable,script}=await officeCommand(productRoot,electron);
  const {stdout}=await runFile(executable,[script,action,...(expectedRuntime?[expectedRuntime]:[])],
    {cwd:productRoot,env:officeEnvironment(process.env,profile),timeout:95000,windowsHide:true,maxBuffer:16384});
  return JSON.parse(stdout);
}
const startLinkOffice=(root,options)=>controlLinkOffice(root,'start',undefined,options);
async function restartLinkOffice(root,contents,options) {
  if(!contents || contents.isDestroyed())throw Error('Link 工作页尚未打开');
  const before=await controlLinkOffice(root,'status',undefined,options);
  const currentPage=()=>isOfficePage(contents,before.origin+'/');
  if(!before.runtime_id || !before.office_id || !currentPage())
    throw Error('当前工作页和办公室尚未连接');
  const displayed=await readCanvasIdentity(contents,before.runtime_id);
  if(!currentPage() || !displayed?.release || displayed.release!==before.release || displayed.runtime!==before.runtime_id)
    throw Error('Link 工作页正在刷新，请在重新连接后重试。');
  const next=await controlLinkOffice(root,'restart',displayed.runtime,options);
  if(next.origin!==before.origin || next.office_id!==before.office_id || next.runtime_id===before.runtime_id)
    throw Error('Link 重启后未能确认原办公室');
  // The polling canvas reconnects in place. A changed frontend revision uses
  // its normal pagehide/restore path. Neither path changes the native shell.
  return next;
}
// Keep identities stable within a room. Only short public briefs of its current
// members may cross into the office renderer. Never forward model input or logs.
function stationBriefs(board, fixed, stateOf, now = Date.now()) {
  if (!board?.mother?.id) return fixed.map(row=>({...row}));
  const hash = value => require('node:crypto').createHash('sha256').update(value).digest('hex').slice(0, 24);
  const key = id => 'team-' + hash(JSON.stringify([board.mother.id, id]));
  const [mother,...programs]=fixed.map(row=>({...row}));
  mother.actor=key(board.mother.id);
  mother.completed=board.mother.state==='completed';
  const stations = new Map([[board.mother.id,mother]]);
  const defaults=new Map(programs.map(row=>[row.id,row]));
  const guests=[];
  const active = new Set(['working','waiting']);
  const events = new Set();
  const generation = new Map([[board.mother.id,board.mother.generation]]);
  for (const item of board.seats || []) {
    if (!item.current || !item.id || !item.name || stations.has(item.id)) continue;
    const state = stateOf(item.state);
    if (!active.has(state) && !['idle','error'].includes(state)) continue;
    generation.set(item.id,item.generation);
    const canonical=defaults.get(item.program);
    if(canonical){
      // A personal chat with the same role must not impersonate this desk.
      if(!canonical.bound||!canonical.sessionBound||canonical.actor)continue;
      canonical.actor=key(item.id);
      canonical.completed=item.state==='completed';
      stations.set(item.id,canonical);
    }else{
      const guest={id:key(item.id),actor:key(item.id),label:item.name,state,bound:true,
        source:'internal_link',completed:item.state==='completed'};
      guests.push(guest);
      stations.set(item.id,guest);
    }
  }
  if (board.briefs_available) for (const message of (board.briefs || []).slice(0,24).reverse()) {
    const source=stations.get(message.sender),target=stations.get(message.recipient);
    const at=Date.parse(message.at);
    const brief=typeof message.brief==='string'?[...message.brief.trim().replace(/\s+/gu,' ')].slice(0,160).join(''):'';
    if (!source || !brief || !Number.isFinite(at) || at>now+30_000 || at<now-300_000) continue;
    if (message.generation && generation.get(message.sender) !== message.generation) continue;
    const id=hash(JSON.stringify([source.actor,at,message.seq]));
    if(events.has(id))continue;
    events.add(id);
    const event={id,actor:source.actor,text:brief,at,seq:message.seq,delivery:message.delivery===true,targets:target?[target.actor]:[]};
    (source.events ||= []).push(event);
    if(message.assignment && target && active.has(target.state))target.assignment=brief;
    if(active.has(source.state))source.summary=brief;
    if(message.delivery||source.completed)source.lastCompletion={title:brief,at};
  }
  return [mother,...programs,...guests.filter(item=>active.has(item.state)||item.events?.length)];
}

const lifecycle = {running:'working',queued:'working',cancelling:'working',waiting_user:'waiting',
  failed:'error',error:'error',crashed:'error',interrupted:'error',interrupted_unknown:'error',stopped:'offline',disabled:'offline',unconfigured:'unconfigured',
  idle:'idle',completed:'idle',cancelled:'idle'};
function teamSnapshot(board) {
  // A clean profile already owns Eyra before it has a conversation ID.
  if(!board?.mother)throw Error('未收到母体工位');
  const stateOf=value=>lifecycle[value]||'sync';
  const make=(id,label,name,bound,sessionBound,phase)=>{
    const state=stateOf(phase);
    return {id,label,name,bound,sessionBound,state,source:'workspace.snapshot',
      online:bound?!['offline','sync','lost'].includes(state):null};
  };
  const root=board.mother;
  const fixed=[make('core','母体',root.name||'Eyra',!!root.current,!!root.generation,root.state)];
  if(root.completed_at&&Number.isFinite(Date.parse(root.completed_at)))fixed[0].lastCompletion={title:'已交付',at:root.completed_at};
  for(const item of board.programs||[]){
    const station=make(item.program,item.duty,item.name,item.bound,item.session,item.state);
    if(item.active_count>0)station.running=item.active_count;
    if(item.completed_at&&Number.isFinite(Date.parse(item.completed_at)))station.lastCompletion={title:'已交付',at:item.completed_at};
    fixed.push(station);
  }
  return {fixed,canvas:stationBriefs(board,fixed,stateOf)};
}

module.exports = {ensureOfficeCanvas,teamSnapshot,stationBriefs,linkProductRoot,createLinkOfficeStatus,startLinkOffice,restartLinkOffice,controlLinkOffice};
