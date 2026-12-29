'use strict';
// AI-CHAIN: os.matrix-library -> contacts.session | Verify read-only Toolbox observer & live Eyra policy/contact sync. | workspace | workspace.library
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
async function verify({home,config,core,call,picture,rpc,phase}){
 assert(process.env.AIEYRA_FOREGROUND_DEMO===config);
 const view=(fn,arg)=>wire.evaluate(home,fn,arg);
 const row='[data-capability="read_file"]';
 const report=()=>view(sel=>{
  const entry=document.querySelector(sel),grid=entry.closest('.lib-directory');
  return {open:entry.querySelector('details').open,enabled:entry.dataset.enabled,
   switches:document.querySelectorAll('#system-library-view [role=switch]').length,
   hasProject:!!document.querySelector('#pc-library-project'),
   epoch:grid.dataset.epoch,top:grid.closest('.lib-item').scrollTop,
   stages:[...entry.querySelectorAll('li')].map(el=>el.dataset.state),icons:entry.querySelectorAll('li svg').length,
   note:entry.querySelector('.lib-last').textContent,people:[...entry.querySelectorAll('.lib-assigned span')].map(n=>n.textContent),
   filter:document.querySelector('.lib-filter').value,overflow:entry.scrollWidth-entry.clientWidth};
 },row);
 const waitFor=async(name,fn)=>wire.waitFor(name,async()=>{const r=await report();return fn(r)&&r;},6800);
 const directory=async()=>core('workspace.computer',{action:'tool_directory'});
 const eyraPolicy=async(name,enabled,revision)=>{
  const res=await core('workspace.computer',{action:'tool_switch',name,enabled,revision});
  assert(res.ok,res.error||'母体策略写入失败');
  await view(epoch=>window.dispatchEvent(new CustomEvent('os-tool-policy-changed',{detail:{source:'eyra',epoch}})),res.epoch);
  return res;
 };
 phase('工具库为无项目无开关的全局观察窗，实时映射 Eyra 调度状态');
 const initial=await report(),before=await directory();
 assert(initial.open&&initial.enabled==='true'&&initial.switches===0&&!initial.hasProject&&initial.icons===6&&!initial.overflow,JSON.stringify(initial));
 assert.deepEqual(initial.stages,['pass','pass','pass','idle','idle','idle']);
 assert.equal(before.rows.filter(t=>t.id==='read_file').length,1);
 const windows=before.rows.filter(t=>t.id==='computer'),guest=before.rows.find(t=>t.id==='work_computer');
 assert.equal(windows.length,1);
 const native=windows[0];
 assert(native.enabled&&native.purpose.includes('Windows')&&guest?.enabled);
 assert(native.assigned.includes('Vera')&&native.assigned.includes('Aria')&&!native.assigned.includes('Mira'),'Desktop window assignment must match role grants');
 const roles=await view(()=>Array.from(document.querySelectorAll('[data-capability="computer"],[data-capability="work_computer"]')).map(el=>[el.dataset.capability,el.dataset.enabled]));
 assert.deepEqual(roles,[['work_computer','true'],['computer','true']]);
 await view(sel=>{
  const article=document.querySelector(sel);article.dataset.probe='keep';
  const search=document.querySelector('.lib-filter');search.value='read_file';
  search.dispatchEvent(new Event('input',{bubbles:true}));
 },row);
 const flat=await report();
 assert(flat.open&&flat.filter==='read_file');
 const paused=await eyraPolicy('read_file',false,before.revision);
 const off=await waitFor('Eyra 暂停调度后观察窗实时更新并保留展开',r=>r.enabled==='false'&&r.stages[2]==='blocked');
 assert.deepEqual(off.people,initial.people);assert(off.open&&off.filter===flat.filter);
 await call({op:'hover',selector:row+' li:nth-child(3)',ms:200});
 await waitFor('悬停显示母体调度状态',r=>r.note.includes('暂停'));
 const disabledShot=await picture();
 const gone=await core('workspace.computer',{action:'tool_switch',revision:before.revision,name:'read_file',enabled:true}).catch(()=>({ok:false}));
 assert.equal(gone.ok,false,'旧版策略必须拒绝写入');
 await eyraPolicy('read_file',true,paused.revision);
 const on=await waitFor('恢复调度未伪造准入',r=>r.enabled==='true'&&r.stages[4]==='idle');
 assert(on.open&&on.filter===flat.filter&&on.epoch!==off.epoch);
 assert(await view(sel=>document.querySelector(sel)?.dataset.probe==='keep',row));
 const detailShot=await picture();
 phase('实际联系人授权变化，开着的目录增量刷新');
 wire.configureModel(config,1);
 const first=await rpc({action:'contact_create',name:'墨青',toolsMode:'custom',tools:['read_file','computer'],request_id:randomUUID()});
 const assigned=await waitFor('成员已分配',r=>r.people.includes('墨青'));
 assert(assigned.open&&assigned.filter==='read_file');
 assert.equal(assigned.stages[3],'idle');
 const contact=await rpc({action:'contact',id:first.id});
 assert.deepEqual([...(contact.tool_grants||[])].sort(),['computer','read_file','toolbox']);
 const access=await directory();
 assert(access.rows.find(t=>t.id==='computer').assigned.includes('墨青'));
 assert(!access.rows.find(t=>t.id==='work_computer').assigned.includes('墨青'));
 await rpc({action:'contact_update',id:first.id,toolsMode:'none',tools:[]});
 const pure=await waitFor('手动改为纯聊天',r=>!r.people.includes('墨青'));
 assert(pure.open&&pure.filter==='read_file');
 const read=await rpc({action:'contact',id:first.id});
 assert.equal(read.toolsMode,'none');assert.equal(read.tool_grants?.length||0,0);
 await rpc({action:'contact_delete',id:first.id});
 await view(()=>{
  const search=document.querySelector('.lib-filter');
  search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));
 });
 return {count:before.rows.length,windows:{roles,assigned:native.assigned,custom:contact.tool_grants,after:read.toolsMode},initial,off,on,assigned,pure,disabledShot,detailShot};
}

async function editor({core,home,picture}){
 const office=p=>core('workspace.computer',p);
 const dir=await office({action:'tool_directory'});
 const set=async(enabled,report)=>{
  const r=await office({action:'tool_switch',name:'work_computer',enabled,revision:report.revision});
  assert(r.ok);
  await wire.evaluate(home,()=>window.dispatchEvent(new CustomEvent('os-tool-policy-changed',{detail:{source:'library'}})));
  return r;
 };
 const read=()=>wire.evaluate(home,()=>({
  clean:!document.querySelector('.contact-editor[open] :is(.ce-role-tools,.ce-grant,.ce-grants)'),
  model:document.querySelector('.ce-model')?.textContent,
  media:document.querySelector('.ce-video')?.value
 }));
 const initial=await read(),off=await set(false,dir);
 let blocked,shot;
 try{
  blocked=await read();assert(blocked.clean);assert.deepEqual(blocked,initial);
  shot=await picture();
 }finally{await set(true,off);}
 const on=await read();assert.deepEqual(on,initial);
 return {blocked,on,shot};
}
module.exports={verify,editor};
