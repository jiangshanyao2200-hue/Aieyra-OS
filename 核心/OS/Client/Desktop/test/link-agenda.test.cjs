'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {linkAgenda}=require('../host/link-agenda.cjs');
test('授权办公室只传清单路径，收工发送空快照，断线和未授权不会覆盖线上议程',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-agenda-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 let admin=true,at=100000,network=true,changed;
 const row={sharing:'public',activity:'editing',ref:'SCOPE-22',label:'开发组',title:'OS 首页',worker:'a12345678bbb',working:true,
  paths:['src/file.mjs','local-only'],brief:'private'};
 let board={agenda_policy:'os-agenda/2',project:'os',development:[row],co_creation_leader:{role:'leader',worker:row.worker,consent:'0123456789ab'}};
 const writes=[];
 const client={subscribe(cb){changed=cb;},growthState(){return 'live';},async growth(req){
  if(req.action==='binding')return {ok:true,admin,canMerge:admin,seat:5,agendaScope:'1234567890abcdef'};
  if(req.action==='catalog')return {ok:true,seat:5,files:[{path:'src/file.mjs'}]};
  assert.equal(req.action,'link_agenda');writes.push(req);return {ok:true};
 }};
 const office=async()=>({office_id:'office',origin:'http://127.0.0.1:17936',available:true});
 const feed=linkAgenda({client,office,profile,now:()=>at,fetchImpl:async()=>({ok:network,json:async()=>board})});
 t.after(()=>feed.close());
 await feed.sample();assert.equal(writes.length,0);assert.equal(feed.read().length,1);
 await fs.writeFile(path.join(profile,'os-agenda.json'),JSON.stringify({project:'os',office_id:'office',publish:true}));
 admin=false;await feed.sample();assert.equal(writes.length,0);
 admin=true;await feed.sample();await feed.sample();assert.equal(writes.length,1);
 assert.deepEqual(writes[0].entries[0].paths,['src/file.mjs']);assert.doesNotMatch(JSON.stringify(writes),/private|local-only/);
 at+=100000;await feed.sample();assert.equal(writes.length,2);
 network=false;board.development=[];await feed.sample();assert.equal(writes.length,2);
 network=true;await feed.sample();assert.deepEqual(writes.at(-1).entries,[]);
 assert.equal(writes.length,3);
});

test('Windows 工位签名跨桌面会话保持一致，隔离旧目录、其他账号，系统服务异常不会重建身份',async t=>{
 const {desktopInstallationKeys}=require('../host/growth-device.cjs');
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-install-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const legacy=path.join(profile,'growth-identity');
 await fs.mkdir(legacy);
 await fs.writeFile(path.join(legacy,'old'),'preserve');
 const session={isEncryptionAvailable(){throw Error('不应访问会话存储');}};
 let writes=0,unavailable=false;
 const mock=exe=>{
  assert.equal(exe,'os-worker');
  return {isEncryptionAvailable:()=>true,encryptString:s=>{writes++;return Buffer.from(s);},
   decryptString:b=>{if(unavailable)throw Error('服务离线');return b.toString();}};
 };
 const open=()=>desktopInstallationKeys(profile,session,'os-worker','win32',mock);
 const first=open()('alpha').publicKey;
 assert.ok(first.equals(open()('alpha').publicKey));
 assert.equal(writes,1);
 unavailable=true;
 assert.throws(()=>open()('alpha'),/服务离线/);
 unavailable=false;
 assert.ok(first.equals(open()('alpha').publicKey));
 assert.ok(!first.equals(open()('beta').publicKey));
 assert.equal(writes,2);
 assert.deepEqual(await fs.readdir(legacy),['old']);
 assert.equal(await fs.readFile(path.join(legacy,'old'),'utf8'),'preserve');
});

test('本地与公共工位各自确认，旧版、其他项目和仅本机数据不外发；撤回后清空',async t=>{
 let time=50000;
 const calls=[],writes=[];
 const local={label:'本机私有',worker:'bbbbbbbbbbbb',ref:'SCOPE-2',sharing:'local',title:'仅本机',paths:['local'],working:true};
 const shared={...local,label:'公开',worker:'aaaaaaaaaaaa',title:'开发',ref:'SCOPE-3',activity:'testing',sharing:'public',paths:['approved','secret'],private:'private'};
 const board={project:'os',development:[shared,local]};
 const client={subscribe(){},growthState:()=> 'live',async growth(p){
   calls.push(p.action);
   if(p.action==='binding')return {ok:true,seat:9,agendaScope:'1234567890abcdef'};
   if(p.action==='catalog')return {ok:true,seat:9,files:[{path:'approved'}]};
   writes.push(p);return {ok:true};
 }};
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-signed-leader-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const feed=linkAgenda({profile,client,office:async()=>({available:true,office_id:'os',origin:'http://127.0.0.1:22'}),
   now:()=>time,fetchImpl:async()=>({ok:true,json:async()=>board})});
 t.after(()=>feed.close());
 await feed.sample();assert.deepEqual(feed.read(),[]);assert.equal(calls.length,0);
 board.agenda_policy='os-agenda/2';board.project='other';await feed.sample();assert.equal(calls.length,0);
 board.project='os';board.development=[local];await feed.sample();
 assert.equal(feed.read().length,1);assert.equal(calls.length,0);
 board.development=[shared,local];await feed.sample();assert.equal(writes.length,0);
 board.co_creation_leader={role:'leader',worker:shared.worker,consent:'f0123456789a'};
 await feed.sample();assert.equal(writes[0].leader.worker,shared.worker);
 assert.equal(feed.read()[0].member,9);assert.equal(writes[0].action,'station_agenda');
 assert.equal(feed.read()[0].publicSeat,'os-1234567890abcdefaaaaaaaaaaaa');
 assert.equal(writes[0].entries.length,1);assert.doesNotMatch(JSON.stringify(writes),/secret|private|本机|bbbbbb/);
 assert.equal(writes[0].entries[0].activity,'testing');
 board.development=[local];delete board.co_creation_leader;await feed.sample();assert.deepEqual(writes[1].entries,[]);
 assert.equal(writes[1].leader,undefined);assert.equal(feed.read()[0].member,undefined);
 time+=35500;assert.deepEqual(feed.read(),[]);
});

test('署名授权绑定首次同步账号，切换账号和重启后不能沿用，授权标识不离开本机',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-agenda-user-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const shared={label:'工位',worker:'aaaaaaaaaaaa',title:'开发',ref:'SCOPE-3',activity:'testing',sharing:'public',paths:[],working:true,by_account:true,consent:'f001effeed12'};
 const board={project:'os',agenda_policy:'os-agenda/2',development:[shared],get co_creation_leader(){return {role:'leader',worker:shared.worker,consent:shared.consent};}};
 const writes=[];
 async function sync(agendaScope){
  const client={subscribe(){},growthState:()=> 'live',async growth(p){
   if(p.action==='binding')return {ok:true,seat:9,agendaScope};
   if(p.action==='catalog')return {ok:true,seat:9,files:[]};
   writes.push(p.entries);return {ok:true};
  }};
  const feed=linkAgenda({client,profile,office:async()=>({available:true,office_id:'os',origin:'http://127.0.0.1:22'}),
   fetchImpl:async()=>({ok:true,json:async()=>board})});
  try{await feed.sample();assert.doesNotMatch(JSON.stringify(feed.read()),/consent/);}finally{feed.close();}
 }
 await sync('1234567890abcdef');await sync('1234567890abcdee');
 assert.equal(writes[0][0].by_account,true);assert.equal(writes.length,1);
 shared.consent='bbbbbbbbbbbb';await sync('1234567890abcdee');
 assert.equal(writes[1][0].by_account,true);assert.doesNotMatch(JSON.stringify(writes),/consent|f001effeed12/);
});

test('指定办公室只取 OS 节点匿名合计，输入已含缓存，排除未知、估算和未归属',async t=>{
 const {officeMeter}=require('../host/link-agenda.cjs');
 const {DatabaseSync}=require('node:sqlite');
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'os-meter-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 await fs.mkdir(path.join(profile,'Cultivation'));
 const db=new DatabaseSync(path.join(profile,'Cultivation/os.sqlite3'));
 db.exec(`CREATE TABLE supply(id,mode);INSERT INTO supply VALUES(1,'local'),(2,'external');
  CREATE TABLE receipt(sid,source,inp,outp,cached,node,at);
  INSERT INTO receipt VALUES(1,'metered',6,5,2,'hub.growth',100),(2,'claimed',3,5,1,'link.channel',102),
    (1,'estimated',6,10,0,'hub.growth',120),(1,'metered',1,2,0,'unassigned',129),(2,'unknown',1,2,0,'core.history',140);`);
 db.close();
 const data=await officeMeter(profile);
 assert.equal(data.tokens,11);assert.equal(data.claimed,8);assert.equal(data.lastAt,102);
 assert.equal(data.recent.length,2);assert.doesNotMatch(JSON.stringify(data),/node|sid|cached/);
});

test('共创云端阻塞时新简报仍在本机更新，旧快照不能写回或绑定已切换的账号',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-work-'));
 const leader={role:'leader',worker:'abcd12345678',consent:'0123456789ab'};
 const row={worker:leader.worker,ref:'SCOPE-7',label:'研发',sharing:'public',title:'核对议程',paths:[],working:true,brief:'local only'};
 let at=100000,notify,wake,start,joined=true;
 const gate=new Promise(resolve=>{wake=resolve;}),began=new Promise(resolve=>{start=resolve;});
 const writes=[];
 const client={subscribe(cb){notify=cb;},growthState(){return 'live';},async growth(p){
  assert.doesNotMatch(JSON.stringify(p),/local only|private|brief|pending/);
  if(p.action==='binding'){start();await gate;return {ok:true,seat:4,agendaScope:'0123456789abcdef'};}
  if(p.action==='catalog')return {ok:true,seat:4,files:[]};
  if(p.action==='agenda')return {ok:true,seat:4,joined,leaderConnected:true};
  writes.push(p);return {ok:true};
 }};
 const feed=linkAgenda({client,profile,verifyEnrollment:true,now:()=>at,interval:60000,
  office:async()=>({available:true,office_id:'abc',origin:'http://127.0.0.1:17777'}),
  fetchImpl:async()=>({ok:true,json:async()=>({project:'os',agenda_policy:'os-agenda/2',co_creation_leader:leader,development:[row]})})});
 t.after(async()=>{feed.close();await fs.rm(profile,{recursive:true,force:true});});
 const first=feed.sample();await began;
 Object.assign(row,{brief:'private update',working:false,pending:true});at+=5000;
 await feed.sample();
 assert.equal(feed.read()[0].brief,'private update');assert.equal(feed.localStatus().leaderConnected,true);
 assert.equal(feed.localStatus().member,undefined);
 assert.equal(writes.length,0);
 wake();await first;
 // The first read's working:true is obsolete. Flush only the latest state
 // before the next timer tick and deduplicate the following sample.
 assert.deepEqual(writes.map(p=>p.entries.map(r=>[r.ref,r.working])),[[['SCOPE-7',false]]]);
 await feed.sample();assert.equal(writes.length,1);assert.equal(feed.localStatus().member,4);
 assert.equal(feed.status().joined,true);assert.equal(feed.read()[0].pending,true);
 joined=false;at+=62000;await feed.sample();assert.equal(feed.status().joined,false);
 assert.equal(feed.localStatus().member,4);assert.equal(feed.read()[0].member,undefined);
 notify();assert.deepEqual(feed.read(),[]);assert.equal(feed.status().joined,null);
});

test('领导心跳过期不撤销议程或冒充在线，只有本人可接入，换号或撤回立即取消归属',async t=>{
 const {growthSurface}=require('../host/growth-surface.cjs');
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-owner-'));
 const leader={role:'leader',worker:'abcd12345678',consent:'0123456789ab',online:true};
 const board={project:'os',agenda_policy:'os-agenda/2',co_creation_leader:leader,development:[
  {worker:leader.worker,ref:'SCOPE-1',label:'研发',title:'公开开发',paths:[],sharing:'public',working:false}]};
 let at=100000,offline=false;
 const writes=[],client={subscribe(){},growthState:()=>offline?'offline':'live',async growth(p){
  if(p.action==='availability')return {enabled:false};
  if(p.action==='binding')return {ok:true,seat:7,agendaScope:'0123456789abcdef'};
  if(p.action==='catalog')return {ok:true,seat:7,files:[]};
  if(p.action==='agenda')return {ok:true,seat:7,joined:true,leaderConnected:false};
  writes.push(p);return {ok:true};
 }};
 const feed=linkAgenda({profile,client,now:()=>at,verifyEnrollment:true,
  office:async()=>({available:true,office_id:'os',origin:'http://127.0.0.1:22'}),
  fetchImpl:async()=>({ok:true,json:async()=>board})});
 t.after(async()=>{feed.close();await fs.rm(profile,{recursive:true,force:true});});
 const surface=p=>growthSurface(client,'link',p,null,feed);
 await feed.sample();leader.online=false;at+=91000;await feed.sample();
 assert.equal(writes.length,2);assert.ok(writes.every(p=>p.entries.length===1&&p.leader.worker===leader.worker));
 assert.equal(feed.read()[0].member,7);
 const local=surface({action:'localDevelopment'});
 assert.equal(local.leaderConnected,true);assert.equal(local.leaderOnline,false);assert.equal(local.member,7);
 for(const action of ['join','profile']){
  for(const seat of [8,undefined,'7'])assert.throws(()=>surface({action,joined:true,seat}),/本人/);
 }
 await surface({action:'join',joined:true,seat:7});assert.equal(writes.length,3);
 offline=true;at+=91000;await feed.sample();
 assert.equal(feed.localStatus().member,7);assert.equal(feed.read()[0].member,undefined);
 leader.consent='abcabcabcabc';await feed.sample();assert.equal(feed.localStatus().member,undefined);
 assert.throws(()=>surface({action:'join',joined:true,seat:7}),/本人/);
 offline=false;board.co_creation_leader=null;await feed.sample();
 assert.deepEqual(writes.at(-1).entries,[]);assert.equal(feed.localStatus().leaderConnected,false);
});

async function reconnectOffice(t,{growth,office}={}){
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'link-agenda-resume-'));
 const leader={role:'leader',worker:'111111111111',consent:'111111111112',online:true};
 const row={ref:'SCOPE-23',sharing:'public',working:true,activity:'testing',title:'核对中枢',label:'验证',
  paths:['shared.cjs','private.cjs'],by_account:true,worker:'222222222222',consent:'222222222223',brief:'local note'};
 const board={project:'os',agenda_policy:'os-agenda/2',co_creation_leader:null,development:[row,
  {...row,ref:'SCOPE-24',worker:'333333333333',consent:'333333333334'},
  {...row,ref:'SCOPE-25',worker:'444444444444',sharing:'local',title:'local title'}]};
 await fs.writeFile(path.join(profile,'os-agenda.json'),JSON.stringify({project:'os',office_id:'one',publish:true}));
 let changed,at=100000;
 const writes=[],calls=[];
 const client={growthState:()=>'live',subscribe(cb){changed=cb;},async growth(p,signal){
  calls.push(p.action);
  if(p.action==='link_agenda')writes.push(p);
  const response=await growth?.(p,signal);
  if(response!==undefined)return response;
  if(p.action==='binding')return {ok:true,admin:true,canMerge:true,seat:5,agendaScope:'0123456789abcdef'};
  if(p.action==='catalog')return {ok:true,seat:5,files:[{path:'shared.cjs'}]};
  if(p.action==='agenda')return {ok:true,seat:5,joined:true};
  return {ok:true,updated:true};
 }};
 const feed=linkAgenda({profile,client,verifyEnrollment:true,interval:60000,now:()=>at,
  office:office??(async()=>({available:true,origin:'http://127.0.0.1:11111',office_id:'one'})),
  fetchImpl:async()=>({ok:true,json:async()=>board})});
 t.after(async()=>{feed.close();await fs.rm(profile,{recursive:true,force:true});});
 return {feed,leader,board,row,writes,calls,change:()=>changed(),advance:ms=>{at+=ms;}};
}

test('领导恢复时旧空快照尚未应答，完成后直接补发最新公开议程一次',async t=>{
 const start=Promise.withResolvers(),gate=Promise.withResolvers();
 const f=await reconnectOffice(t,{async growth(p){
  if(p.action==='link_agenda'&&!p.leader){start.resolve();await gate.promise;}
 }});
 const initial=f.feed.sample();await start.promise;
 assert.equal(f.feed.status().leaderConnected,false);
 f.board.co_creation_leader=f.leader;
 await f.feed.sample();
 assert.equal(f.feed.localStatus().leaderConnected,true);
 assert.equal(f.feed.localStatus().member,undefined);
 f.row.activity='reviewing';
 await f.feed.sample();await f.feed.sample();
 assert.equal(f.writes.length,1);
 gate.resolve();await initial;
 assert.equal(f.writes.length,2);
 const sent=f.writes[1];
 assert.deepEqual(sent.entries.map(r=>r.ref),['SCOPE-23','SCOPE-24']);
 assert.equal(sent.entries[0].activity,'reviewing');
 assert.equal(sent.leader.worker,f.leader.worker);
 assert.equal(sent.entries.some(r=>r.by_account),false);
 assert.doesNotMatch(JSON.stringify(sent),/consent|brief|private|local note|local title/);
 assert.equal(f.feed.localStatus().member,5);
 assert.equal(f.feed.status().joined,true);
 assert.deepEqual(f.calls,['binding','link_agenda','binding','catalog','link_agenda','agenda']);
 await f.feed.sample();assert.equal(f.writes.length,2);
});

test('旧上传迟到且内容变回上个版本，仍须恢复最终版本，撤回后不再发送旧议程',async t=>{
 const start=Promise.withResolvers(),gate=Promise.withResolvers();
 const f=await reconnectOffice(t,{async growth(p){
  if(p.entries?.[0]?.activity==='editing'){start.resolve();await gate.promise;}
 }});
 f.board.co_creation_leader=f.leader;await f.feed.sample();
 f.row.activity='editing';
 const editing=f.feed.sample();await start.promise;
 f.row.activity='testing';await f.feed.sample();
 gate.resolve();await editing;
 assert.deepEqual(f.writes.map(p=>p.entries[0].activity),['testing','editing','testing']);
 f.board.co_creation_leader=null;
 await f.feed.sample();
 assert.deepEqual(f.writes.at(-1).entries,[]);
 assert.equal(f.feed.localStatus().member,undefined);
 assert.equal(f.feed.localStatus().leaderConnected,false);
});

test('确认成员时短暂离线，下次只重读成员状态，不重复写入',async t=>{
 let unavailable=true;
 const f=await reconnectOffice(t,{growth:p=>p.action==='agenda'&&unavailable?{ok:false,state:'offline'}:undefined});
 f.board.co_creation_leader=f.leader;await f.feed.sample();
 assert.equal(f.feed.status().phase,'membership-unavailable');
 assert.equal(f.feed.localStatus().member,undefined);
 unavailable=false;f.advance(5000);await f.feed.sample();
 assert.deepEqual(f.calls,['binding','catalog','link_agenda','agenda','agenda']);
 assert.equal(f.feed.status().joined,true);
 assert.equal(f.feed.localStatus().member,5);
 assert.equal(f.feed.read()[2].member,undefined);
});

test('本地看板读取期间切换账号，丢弃旧读并自动补读一次',async t=>{
 const start=Promise.withResolvers(),gate=Promise.withResolvers();
 let count=0;
 const f=await reconnectOffice(t,{async office(){
  if(!count++){start.resolve();await gate.promise;}
  return {available:true,origin:'http://127.0.0.1:11111',office_id:'one'};
 }});
 const old=f.feed.sample();await start.promise;
 f.change();f.change();
 f.board.co_creation_leader=f.leader;
 gate.resolve();await old;
 assert.equal(count,2);
 assert.deepEqual(f.calls,['binding','catalog','link_agenda','agenda']);
 assert.equal(f.writes.length,1);
});

test('领导撤回不等待慢目录，已经确认的公开记录及时清空',async t=>{
 const start=Promise.withResolvers(),gate=Promise.withResolvers();
 let slow=false;
 const f=await reconnectOffice(t,{async growth(p,signal){
  if(p.action==='catalog'&&slow){
   start.resolve(signal);
   await gate.promise;
  }
 }});
 f.board.co_creation_leader=f.leader;
 await f.feed.sample();
 slow=true;f.advance(610000);
 const refresh=f.feed.sample(),signal=await start.promise;
 f.board.co_creation_leader=null;
 await f.feed.sample();
 const stopped=signal?.aborted;
 gate.resolve();await refresh;
 assert.equal(stopped,true);
 assert.deepEqual(f.writes.map(p=>p.entries.length),[2,0]);
 assert.equal(f.feed.localStatus().leaderConnected,false);
 assert.equal(f.feed.status().joined,null);
});

test('领导恢复后的待发记录遇到办公室断线、过期或关闭时丢弃',async t=>{
 for(const reason of ['offline','expired','closed']){
  const start=Promise.withResolvers(),gate=Promise.withResolvers();
  let online=true;
  const f=await reconnectOffice(t,{
   office:async()=>({available:online,origin:'http://127.0.0.1:11111',office_id:'one'}),
   async growth(p){if(p.action==='link_agenda'){start.resolve();await gate.promise;}}
  });
  const previous=f.feed.sample();await start.promise;
  f.board.co_creation_leader=f.leader;
  await f.feed.sample();
  if(reason==='offline'){online=false;await f.feed.sample();}
  if(reason==='expired')f.advance(35000);
  if(reason==='closed')f.feed.close();
  gate.resolve();await previous;
  assert.deepEqual(f.writes.map(p=>p.entries.length),[0],reason);
  assert.equal(f.feed.localStatus().leaderConnected,false,reason);
  assert.deepEqual(f.feed.read(),[],reason);
 }
});

test('换号时旧发布和排队中的新议程都不能绑定到另一个账号',async t=>{
 const start=Promise.withResolvers(),gate=Promise.withResolvers();
 let switched=false;
 const f=await reconnectOffice(t,{async growth(p){
  if(p.action==='binding'&&switched)return {ok:true,admin:true,canMerge:true,seat:6,agendaScope:'fedcba9876543210'};
  if(p.action==='link_agenda'){start.resolve();await gate.promise;}
 }});
 f.board.co_creation_leader=f.leader;
 const previous=f.feed.sample();await start.promise;
 f.row.activity='editing';await f.feed.sample();
 switched=true;f.change();
 assert.deepEqual(f.feed.read(),[]);
 gate.resolve();await previous;
 await f.feed.sample();
 assert.equal(f.writes.length,1);
 assert.equal(f.writes[0].seat,5);
 assert.equal(f.feed.localStatus().member,undefined);
 assert.equal(f.feed.status().joined,null);
 assert.equal(f.feed.status().published,0);
});

test('五百席快照为所有工位先保留标题，长路径按字节限额均分并复用清单',async t=>{
 const paths=Array.from({length:50},(_,i)=>'核心/OS/Program/'+'测试'.repeat(46)+i+'.mjs');
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='binding')return {ok:true,admin:true,canMerge:true,seat:5,agendaScope:'0123456789abcdef',agendaLimits:{office:500,station:40}};
  if(p.action==='catalog')return {ok:true,seat:5,files:paths.map(path=>({path}))};
 }});
 f.board.co_creation_leader=f.leader;
 f.board.development=Array.from({length:501},(_,i)=>({...f.row,ref:'SCOPE-'+(i+1),worker:i.toString(16).padStart(12,'0'),
  by_account:false,consent:undefined,paths:[...paths,'D:/private/local'],working:i!==0}));
 await f.feed.sample();
 const first=f.writes[0];
 assert.equal(first.entries.length,500);
 assert.ok(first.entries.every(r=>r.working));
 assert.ok(Buffer.byteLength(JSON.stringify(first))<240000);
 assert.equal(f.feed.status().omittedEntries,1);
 assert.ok(f.feed.status().omittedPaths>0);
 assert.doesNotMatch(JSON.stringify(first),/private|local note|consent/);
 f.advance(31000);await f.feed.sample();
 assert.equal(f.calls.filter(a=>a==='catalog').length,1);
 assert.equal(f.writes.length,2);
 assert.deepEqual(first.entries,f.writes[1].entries);
});

test('限流按服务端等待时间退避，忽略中间版本，恢复后只报最新议程',async t=>{
 let busy=true;
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='link_agenda'&&busy)throw Object.assign(Error('暂时繁忙'),{status:429,retryAfterMs:17000});
 }});
 f.board.co_creation_leader=f.leader;
 await f.feed.sample();
 const deadline=f.feed.status().retryAt;
 assert.ok(deadline>=117000);
 const calls=f.calls.length;
 for(let i=0;i<3;i++){
  f.advance(5000);f.row.title='进展 '+i;await f.feed.sample();
 }
 assert.equal(f.calls.length,calls);
 assert.equal(f.feed.read()[0].title,'进展 2');
 busy=false;f.advance(4000);await f.feed.sample();await f.feed.sample();
 assert.equal(f.writes.length,2);
 assert.equal(f.writes[1].entries[0].title,'进展 2');
 assert.equal(f.feed.status().retryAt,undefined);
 assert.equal(f.calls.filter(a=>a==='catalog').length,1);
});

test('退避期间允许一次立即撤回，失败后不重复轰炸，授权字段和异常标识留在本机',async t=>{
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='link_agenda')throw Object.assign(Error('服务繁忙'),{status:503,retryAfterMs:15000});
 }});
 f.board.co_creation_leader=f.leader;
 f.board.development.push({...f.row,worker:123456789012,ref:'SCOPE-26'},
  {...f.row,worker:f.leader.worker,ref:'SCOPE-27',consent:'ffffffffffff'},
  {...f.row,ref:'SCOPE-28',title:'Bearer sampleplaceholder'});
 await f.feed.sample();
 assert.equal(f.writes[0].entries.length,2);
 assert.doesNotMatch(JSON.stringify(f.writes),/sampleplaceholder|consent|SCOPE-2[678]/);
 f.board.co_creation_leader=null;
 await f.feed.sample();
 assert.deepEqual(f.writes[1].entries,[]);
 await f.feed.sample();await f.feed.sample();
 assert.equal(f.writes.length,2);
 assert.equal(f.feed.localStatus().leaderConnected,false);
});

test('指定中枢独立转发，空闲只传确认号，丢失后只重发最新授权集合',async t=>{
 let missing=false;
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='binding')return {ok:true,seat:5,admin:true,canMerge:true,agendaScope:'0123456789abcdef',hubRelay:1,agendaRenew:1};
  if(p.renew)return missing?{ok:true,refresh:true}:{ok:true,renewed:true};
 }});
 await f.feed.sample();
 const sent=f.writes[0];
 assert.deepEqual(sent.entries.map(r=>r.ref),['SCOPE-23','SCOPE-24']);
 assert.ok(sent.relay);assert.equal(sent.leader,undefined);
 assert.doesNotMatch(JSON.stringify(sent),/consent|by_account|brief|private|local title/);
 assert.equal(f.feed.localStatus().member,undefined);
 f.advance(50000);f.row.brief='本机调试';await f.feed.sample();
 assert.equal(f.writes.length,1);
 f.advance(25000);await f.feed.sample();
 const renewal=f.writes[1];
 assert.equal(renewal.renew,sent.at);assert.equal(renewal.entries,undefined);
 assert.equal(f.calls.filter(c=>c==='binding').length,1);
 missing=true;f.advance(75000);await f.feed.sample();
 assert.equal(f.writes[2].renew,renewal.at);assert.deepEqual(f.writes[3].entries,sent.entries);
 f.board.development=[];await f.feed.sample();assert.deepEqual(f.writes.at(-1).entries,[]);
 f.advance(90000);await f.feed.sample();assert.equal(f.writes.length,5);
});

test('本机中枢用 304 复用议程，但仍读取独立程序的最新任务，身份切换不沿用标签',async t=>{
 let request=0,officeId='one',title='编写';
 const feed=linkAgenda({office:async()=>({office_id:officeId,origin:'http://127.0.0.1:1234',available:true}),
  client:{subscribe(){},growthState:()=> 'signedOut'},programRows:()=>[{title,paths:[],sharing:'local'}],
  fetchImpl:async(url,options)=>{
   request++;
   assert.match(url,/view=agenda/);
   if(request===2){assert.equal(options.headers['If-None-Match'],'W/"1"');return {status:304,ok:false};}
   assert.equal(options.headers,undefined);
   return {ok:true,json:async()=>({project:'os',agenda_policy:'os-agenda/2',development:[]}),headers:{get:()=> 'W/"1"'}};
  }});
 t.after(()=>feed.close());
 await feed.sample();assert.equal(feed.read()[0].title,'编写');
 title='测试';await feed.sample();assert.equal(feed.read()[0].title,'测试');
 officeId='two';await feed.sample();assert.equal(feed.read()[0].title,'测试');
});

test('指定中枢只传核对过的官网署名选择，撤回及时生效，续期不带用户名或授权号',async t=>{
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='binding')return {ok:true,seat:5,siteCredit:1,admin:true,canMerge:true,agendaScope:'0123456789abcdef',hubRelay:1,agendaRenew:1};
  if(p.renew)return {ok:true,renewed:true};
 }});
 f.board.development[1].by_account=false;
 await f.feed.sample();
 const sent=f.writes[0];
 assert.deepEqual(sent.entries.map(r=>r.siteCredit),[true,false]);
 const reads=f.calls.length;
 assert.deepEqual(f.feed.readForMap().map(r=>r.displayMember),[5,undefined,undefined]);
 assert.deepEqual(f.feed.readForMap(6),f.feed.read());
 assert.equal(f.calls.length,reads);
 assert.doesNotMatch(JSON.stringify([sent,f.feed.read(),f.feed.localStatus()]),/displayMember|member/);
 assert.doesNotMatch(JSON.stringify(f.feed.readForMap()),/consent|by_account|"member"/);
 assert.doesNotMatch(JSON.stringify(sent),/consent|by_account|brief|private|local title|username/);
 f.advance(75000);await f.feed.sample();
 assert.equal(f.writes[1].renew,sent.at);assert.equal(f.writes[1].entries,undefined);
 assert.equal(f.feed.readForMap(5)[0].displayMember,5);
 f.row.by_account=false;
 f.advance(1000);await f.feed.sample();
 assert.deepEqual(f.writes.at(-1).entries.map(r=>r.siteCredit),[false,false]);
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
 assert.equal(f.feed.localStatus().member,undefined);
});

test('中枢只显示本次回执内的工位，失效、暂停、缺少签名范围和变更账号不沿用归属',async t=>{
 const identity={ok:true,seat:5,admin:true,canMerge:true,agendaScope:'0123456789abcdef',hubRelay:1,agendaLimits:{office:1}};
 const switched=Promise.withResolvers();
 let paused=false;
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='binding')return {...identity};
  if(p.action==='catalog')return {ok:true,seat:identity.seat,files:[]};
  if(p.action==='link_agenda'){
   if(p.seat===6)switched.resolve();
   return {ok:true,updated:true,entries:p.entries.length,paused};
  }
 }});
 await f.feed.sample();
 assert.deepEqual(f.feed.readForMap().map(r=>r.displayMember),[5,undefined,undefined]);
 f.advance(35000);assert.deepEqual(f.feed.readForMap(),[]);
 paused=true;await f.feed.sample();
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
 paused=false;f.advance(70000);await f.feed.sample();
 assert.equal(f.feed.readForMap()[0].displayMember,5);
 identity.seat=6;identity.agendaScope='abcdef0123456789';
 f.change();assert.deepEqual(f.feed.readForMap(),[]);
 await switched.promise;await new Promise(r=>setImmediate(r));
 assert.equal(f.writes.length,4);
 assert.deepEqual(f.writes.at(-1).entries,[]);
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
 identity.agendaScope=undefined;f.row.title='复验授权';await f.feed.sample();
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
});

test('续期被拒或改用其他办公室后不能沿用旧工位展示关系',async t=>{
 let office='one';
 const f=await reconnectOffice(t,{office:async()=>({office_id:office,origin:'http://127.0.0.1:11111',available:true}),growth:p=>{
  if(p.action==='binding')return {ok:true,seat:5,admin:true,canMerge:true,agendaScope:'0123456789abcdef',hubRelay:1,agendaRenew:1};
  if(p.renew)return {ok:false};
 }});
 await f.feed.sample();assert.equal(f.feed.readForMap()[0].displayMember,5);
 f.advance(75000);await f.feed.sample();
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
 f.advance(10000);await f.feed.sample();assert.equal(f.feed.readForMap()[0].displayMember,5);
 office='two';await f.feed.sample();
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
});

test('代转回执到达前无工位归属，撤回后迟到的成功回执也不能恢复',async t=>{
 const pending=Promise.withResolvers(),started=Promise.withResolvers();
 const f=await reconnectOffice(t,{growth:p=>{
  if(p.action==='binding')return {ok:true,seat:5,admin:true,canMerge:true,agendaScope:'0123456789abcdef',hubRelay:1};
  if(p.action==='link_agenda'&&p.entries.length){started.resolve();return pending.promise;}
 }});
 const syncing=f.feed.sample();await started.promise;
 assert.deepEqual(f.feed.readForMap(),f.feed.read());
 f.board.development=[];await f.feed.sample();
 pending.resolve({ok:true,updated:true});await syncing;
 assert.deepEqual(f.feed.readForMap(),[]);
 assert.equal(f.feed.localStatus().member,undefined);
});
