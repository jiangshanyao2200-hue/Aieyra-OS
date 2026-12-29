'use strict';

// Run with node --test. The test process owns a fresh profile and random port.
// No native session, installed adapter or existing office is needed.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const run = require('node:util').promisify(require('node:child_process').execFile);
const {controlLinkOffice, createLinkOfficeStatus, startLinkOffice, teamSnapshot} =
  require('../../Client/Desktop/host/link-office-status.cjs');
const team = require('../../Program/official/link/product/desktop/os-team.cjs');
const research = require('../../Program/official/link/product/desktop/research-office.cjs');
const productRoot = path.resolve(__dirname, '../../Program/official/link');
const electron = process.env.AIEYRA_LINK_TEST_ELECTRON ||
  path.resolve(__dirname, '../../Client/Desktop/node_modules/electron/dist/electron.exe');
const python = process.env.AIEYRA_LINK_TEST_PYTHON || path.join(productRoot, 'product/runtime/python/python.exe');

test('Link joins the current OS project and reuses its station after a directory rename', {
  skip:process.platform!=='win32' && !process.env.AIEYRA_LINK_TEST_PYTHON ? 'Link test Python required' : false,
}, async () => {
  await run(python, ['-B', '-X', 'utf8', path.join(__dirname, 'link-join.test.py')], {
    windowsHide:true, timeout:30000,
  });
});

test('standalone and docked Link select the same research office and reject other owners', () => {
  const env = {LOCALAPPDATA:path.resolve(os.tmpdir(), 'link-fixture')};
  research.configure(env);
  assert.equal(env.AIEYRA_RESEARCH_LINK_PORT, '17936');
  assert.equal(env.AIEYRA_RESEARCH_LINK_PROJECT, research.project);
  assert.equal(env.AIEYRA_SERVICE_RELOAD, '0');
  assert.equal(env.AIEYRA_RESEARCH_LINK_PROFILE,
    path.join(env.LOCALAPPDATA, 'AieyraOS-PublicSource/CoreData/Programs/Link Office'));
  for (const values of [{PORT:'17935'}, {PROFILE:os.tmpdir()}, {PROJECT:os.tmpdir()}]) {
    const [key, value] = Object.entries(values)[0];
    assert.throws(()=>research.configure({...env, ['AIEYRA_RESEARCH_LINK_'+key]:value}), /office_profile_mismatch/);
  }
  const valid = {pid:1, runtime_id:'a'.repeat(32), office_id:'b'.repeat(32), origin:'http://127.0.0.1:17936'};
  assert.equal(research.confirm(valid, 17936), valid);
  for (const bad of [{pid:0}, {runtime_id:'unknown'}, {origin:'http://127.0.0.1:17935'}])
    assert.throws(()=>research.confirm({...valid,...bad}, 17936), /office_identity_unconfirmed/);
});

test('the local OS feed sends the public canvas only and drops stale status on disconnect', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'aieyra-ui-session-'));
  t.after(()=>fs.rm(root, {recursive:true, force:true}));
  const fallback = team.offlineSeats();
  // The feed carries each member. The same two pairs share desks in both clients.
  const {teamStations}=await import('../../Program/official/link/product/office/web/station-map.mjs');
  const desks=teamStations(fallback);
  assert.deepEqual(desks.map(s=>s.id).sort(),
    ['browser','center','center_lab','core','executor','iris','link','settings']);
  assert.equal(desks.find(s=>s.id==='iris').name,'Iris');
  assert.deepEqual(desks.find(s=>s.id==='core').members.map(m=>m.id),['core','workstation']);
  assert.deepEqual(desks.find(s=>s.id==='executor').members.map(m=>m.id),['executor','workspace']);
  assert.deepEqual(desks.flatMap(s=>s.members?.map(m=>m.id)??[s.id]).sort(),fallback.map(s=>s.id).sort());
  assert(fallback.every(s=>s.state==='offline' && !s.online && !s.actor && !s.summary));
  assert.deepEqual(await team.read(root, fallback), fallback);
  const board = {
    mother:{current:true, name:'Eyra', state:'running', id:'private-core', generation:2},
    programs:fallback.slice(1).map(row=>({program:row.id, name:row.name, duty:row.label,
      state:row.id==='executor'?'running':'idle', session:true, bound:true})),
    seats:[{id:'private-agent', program:'executor', generation:5, state:'running', current:true, name:'Aria'}],
    briefs_available:true, briefs:[{sender:'private-core', recipient:'private-agent', at:new Date().toISOString(),
      generation:2, seq:1, text:'private-content', brief:'正在核对工位', assignment:true}],
  };
  const live = teamSnapshot(board).canvas;
  let reply = live;
  const server = team.publish(root, ()=>reply);
  try {
    await require('node:events').once(server, 'listening');
    const data = await team.read(root, fallback);
    assert.equal(data.find(s=>s.id==='core').summary, '正在核对工位');
    assert.equal(data.find(s=>s.id==='executor').assignment, '正在核对工位');
    assert.doesNotMatch(JSON.stringify(data), /private-/);
    assert.deepEqual(await team.read(path.join(root,'other'), fallback), fallback);
    for (reply of [[live[0]], [...live, live[0]], [{...live[0], source:'invalid'}, ...live.slice(1)],
      [{...live[0], summary:'x'.repeat(270000)}, ...live.slice(1)]])
      assert.deepEqual(await team.read(root, fallback), fallback);
  } finally {
    await new Promise(resolve=>server.close(resolve));
  }
  assert.deepEqual(await team.read(root, fallback), fallback);
});

// The channels fixture created these three disposable stations. Exercise
// their own participation API on the isolated server, with no cloud traffic.
async function checkAgendaRecovery({root,project,service,read,board}) {
  const {linkAgenda}=require('../../Client/Desktop/host/link-agenda.cjs');
  const {growthSurface}=require('../../Client/Desktop/host/growth-surface.cjs');
  const choose=async step=>{
    const script=`
import importlib,sys,os
from pathlib import Path
root=Path(os.environ['AIEYRA_LINK_TEST_ROOT']).resolve()
scratch=Path(os.environ['TEMP']).resolve()
assert scratch.name.startswith('aieyra-ui-session-') and root==scratch/'Programs/Link Office'
sys.path.insert(0,sys.argv[1])
cli=importlib.import_module('link-office')
for label in (['turn','manual'] if sys.argv[3]=='workers' else ['coordination']):
    native='aidebug-'+label
    peer=cli.station_cli.Station(root/'agents/stations'/(native+'.json'))
    assert peer.client.url==sys.argv[2]
    session=peer.require_live_binding(native)['session_id']
    def choose(**fields):
        return peer.client.call('office/board',dict(action='participation',session_id=session,**fields))['participation']
    if sys.argv[3]=='withdraw':
        assert choose(choice='decline')['state']=='declined'
    else:
        invite=choose(choice='public')
        assert invite['ask_user']
        choose(asked=invite['question'])
        assert choose(question=invite['question'],reply='join')['source_requested']
`;
    await run(python,['-B','-X','utf8','-c',script,path.join(productRoot,'product/office/scripts'),service.origin,step],
      {cwd:project,windowsHide:true,timeout:15000,env:{...process.env,AIEYRA_LINK_TEST_ROOT:root,
        AIEYRA_RESEARCH_LINK_PROJECT:project,AIEYRA_RESEARCH_LINK_PROFILE:root,AIEYRA_RESEARCH_LINK_PORT:'0'}});
  };
  await choose('workers');
  const pending=await board(service);
  assert.equal(pending.co_creation_leader,null);
  assert.equal(pending.development.filter(r=>r.by_account).length,2);
  const writes=[];
  const client={subscribe(){},growthState:()=>'live',async growth(p){
    if(p.action==='binding')return {ok:true,seat:9,agendaScope:'abcde01234567890'};
    if(p.action==='catalog')return {ok:true,seat:9,files:[]};
    if(p.action==='agenda')return {ok:true,seat:9,joined:true,leaderConnected:true};
    writes.push(p);
    return {ok:true,updated:true};
  }};
  const feed=linkAgenda({profile:root,office:()=>read(true),client,verifyEnrollment:true,interval:250});
  const local=()=>growthSurface(client,'link',{action:'localDevelopment'},null,feed);
  const waitFor=async predicate=>{
    const deadline=Date.now()+8000;
    while(!predicate()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
    assert.ok(predicate(),JSON.stringify(feed.status()));
  };
  try {
    await feed.sample();
    assert.equal(local().leaderConnected,false);
    assert.equal(local().localDevelopment.length,2);
    assert.equal(writes.length,0);
    await choose('leader');
    // Only the real timer can detect the transition. Do not call sample().
    await waitFor(()=>local().leaderConnected&&local().member===9);
    const active=await board(service);
    assert.equal(writes.length,1);
    assert.equal(writes[0].action,'station_agenda');
    assert.equal(writes[0].leader.worker,active.co_creation_leader.worker);
    assert.deepEqual(writes[0].entries.map(r=>r.ref).sort(),active.development.map(r=>r.ref).sort());
    assert.doesNotMatch(JSON.stringify(writes),/brief|consent|pending/);
    await choose('withdraw');
    await waitFor(()=>!local().leaderConnected&&writes.length===2);
    assert.equal(local().member,undefined);
    assert.deepEqual(writes[1].entries,[]);
    assert.equal(writes[1].leader,undefined);
  } finally {feed.close();}
}

// AI-CHAIN: hub.replays -> link.channel | 隔离运行本人工位改名、通信与重启保留检查 | link | link.channel, link.presence
test('five clients share scopes, signed inbox messages, handoffs and issues across a restart', {
  skip:process.platform!=='win32' && !(process.env.AIEYRA_LINK_TEST_ELECTRON && process.env.AIEYRA_LINK_TEST_PYTHON)
    ? 'Windows runtime or explicit isolated test interpreters required' : false,
}, async t => {
  const scratch = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'aieyra-ui-session-'));
  const root = path.join(scratch, 'Programs/Link Office');
  const project = path.join(scratch, 'Project');
  const profile = {root, project, port:0};
  const options = {electron, profile};
  const control = (action, expected)=>controlLinkOffice(productRoot, action, expected, options);
  const read = createLinkOfficeStatus({productRoot, ...options, includeOffice:true});
  const isolated = {TEMP:scratch, TMP:scratch, TMPDIR:scratch, LOCALAPPDATA:path.join(scratch, 'Local'),
    APPDATA:path.join(scratch, 'Roaming'), HOME:path.join(scratch, 'Home'), USERPROFILE:scratch,
    AIEYRA_SERVICE_RELOAD:'0'};
  const saved = {...process.env};
  t.after(()=>{
    for (const key of Object.keys(isolated)) {
      if (saved[key]===undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  Object.assign(process.env, isolated);
  try {
    for (const dir of [project, isolated.LOCALAPPDATA, isolated.APPDATA, isolated.HOME, path.join(root, 'config')])
      await fs.mkdir(dir, {recursive:true});
    await fs.writeFile(path.join(project,'AGENTS.md'), '# Link test\n', {flag:'wx'});
    await fs.writeFile(path.join(root,'config/control.json'), JSON.stringify({
      coordination_mode:'local', foreground_only:true,
      local_projects:[{id:'os',name:'OS',root:project,source:'AGENTS.md'}],
    }), {flag:'wx'});
    assert.equal((await read()).service_state, 'offline');
    const launches = await Promise.allSettled([startLinkOffice(productRoot, options), control('start')]);
    for (const result of launches) if (result.status==='rejected') throw result.reason;
    const [first, second] = launches.map(result=>result.value);
    const sameService = row=>{
      for (const key of ['office_id','origin','runtime_id','pid']) assert.equal(row[key], first[key]);
    };
    sameService(second);
    sameService(await control('status'));
    assert.match(first.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    assert(![17932,17935,17936].includes(Number(new URL(first.origin).port)));
    const visible = await read(true);
    assert.equal(visible.office_id, first.office_id);
    assert.equal(visible.origin, first.origin);
    assert.equal(visible.service_state, 'online');
    const {stdout} = await run(python, ['-B', '-X', 'utf8', path.join(__dirname,'link-fixture.py'), first.origin, 'standalone'], {
      cwd:project, env:{...process.env, AIEYRA_LINK_TEST_ROOT:root, AIEYRA_RESEARCH_LINK_PROJECT:project,
        AIEYRA_RESEARCH_LINK_PROFILE:root, AIEYRA_RESEARCH_LINK_PORT:'0'},
      windowsHide:true, timeout:45000,
    });
    assert.deepEqual(JSON.parse(stdout), {peers:2, direct_acks:2, mention_acks:2,
      duplicate_suppression:true, foreign_ack_rejected:true});
    const seatIDs = async service=>{
      const response = await fetch(service.origin+'/api/local-stations?view=canvas',
        {redirect:'error', signal:AbortSignal.timeout(5000)});
      assert(response.ok);
      const canvas = await response.json();
      assert.equal(canvas.runtime_id, service.runtime_id);
      assert.equal(canvas.office_id, service.office_id);
      return canvas.seats.map(s=>s.id).sort();
    };
    const before = await seatIDs(first);
    assert.equal(before.length, 2);
    const channelTest=await run(python, ['-B', '-X', 'utf8', path.join(__dirname,'link-fixture.py'), first.origin, 'channels'], {
      cwd:project, env:{...process.env, AIEYRA_LINK_TEST_ROOT:root, AIEYRA_RESEARCH_LINK_PROJECT:project,
        AIEYRA_RESEARCH_LINK_PROFILE:root, AIEYRA_RESEARCH_LINK_PORT:'0'}, windowsHide:true, timeout:45000,
    });
    const sharing=JSON.parse(channelTest.stdout);
    assert(sharing.issues===1&&sharing.claims===1&&sharing.unread===3);
    const all=await seatIDs(first);
    assert.equal(all.length,5);
    assert(before.every(seat=>all.includes(seat)));
    const board = async service => {
      const response = await fetch(service.origin+'/api/station-board?project=os',
        {redirect:'error', signal:AbortSignal.timeout(5000)});
      assert(response.ok);
      return response.json();
    };
    // The unread count above precedes the plan and its acknowledgement.
    const snapshot=await board(first);
    const history=value=>value.events.map(({seq,action,actor,brief})=>({seq,action,actor,brief}))
      .sort((a,b)=>a.seq-b.seq);
    const saved=history(snapshot);
    assert.deepEqual(saved.map(e=>e.action),['begin','issue','note','share','share']);
    assert.match(saved[3].brief,/^全局变动 delivery v1/);
    assert.match(saved[4].brief,/^已调整 delivery v1/);
    assert.equal(saved[4].actor,sharing.left);
    assert.equal(snapshot.latest,saved[4].seq);
    await t.test('领导尚未参与时只读本地，加入后自动推送全部公开工位，撤回后清空',()=>
      checkAgendaRecovery({root,project,service:first,read,board}));
    await assert.rejects(control('stop','0'.repeat(32)), /office_instance_changed/);
    sameService(await control('status'));
    const next = await control('restart', first.runtime_id);
    assert.equal(next.office_id, first.office_id);
    assert.equal(next.origin, first.origin);
    assert.notEqual(next.runtime_id, first.runtime_id);
    assert.deepEqual(await seatIDs(next), all);
    const restored=await board(next);
    assert.equal(restored.claims[0].actor,sharing.left);
    assert.equal(restored.issues[0].actor,sharing.right);
    assert.equal(restored.latest,snapshot.latest);
    assert.deepEqual(history(restored),saved);
    assert.equal(restored.stations.length,5);
    assert.equal(restored.stations.filter(s=>s.name==='协议验证乙 · 项目开发').length,1);
    assert.equal(restored.task_claims[0].actor,sharing.right);
    if(process.env.AIEYRA_LINK_TEST_CAPTURE){
      const env={...process.env,AIEYRA_TEST_ORIGIN:next.origin,AIEYRA_TEST_RUNTIME:next.runtime_id};
      delete env.ELECTRON_RUN_AS_NODE;
      await run(electron,[path.join(__dirname,'link-board-window.cjs')],
        {cwd:project,env,windowsHide:true,timeout:45000});
      for(const name of ['link-board.png','link-board-narrow.png'])
        await fs.copyFile(path.join(scratch,name),path.join(env.AIEYRA_LINK_TEST_CAPTURE,name));
    }
    await assert.rejects(control('stop',first.runtime_id), /office_instance_changed/);
    assert.equal((await control('status')).runtime_id, next.runtime_id);
  } finally {
    const live = await control('status');
    if (live.runtime_id) await control('stop', live.runtime_id);
    assert.equal((await control('status')).state, 'offline');
    await fs.rm(scratch, {recursive:true, force:true, maxRetries:8, retryDelay:250});
  }
});
