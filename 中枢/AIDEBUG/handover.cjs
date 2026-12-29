'use strict';
// Windows session menu and live handoffs. Only the upstream is synthetic.
// Local observations retain the route and identity checks, never request text.
const assert=require('node:assert/strict');
const chooseSessionModel=require('./choose-session-model.cjs');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const paths=require('../../核心/OS/Client/Desktop/src/config.cjs');
module.exports=async({home,probe,config,check,picture,size,loopback})=>{
 if(config!==process.env.AIEYRA_FOREGROUND_DEMO)throw Error('仅可使用隔离资料');
 const cmd=x=>probe.command(x),click=(selector,ms=210,surface)=>cmd({op:'click',selector,ms,surface});
 const read=(fn,arg)=>wire.evaluate(home,fn,arg);
 const prompts=['A21 核对前一轮','A22 核对交接','A23 仅中断本轮','A24 回到原连接'];
 const replies=['A21 的原模型回执','A22 的新模型回执','A23 的过期回执','A24 的接续回执'];
 const calls=[],holds=new Map(),release=[];
 for(const i of [0,2])holds.set(i,new Promise(resolve=>{release[i]=resolve;}));
 const serve=responses=>async value=>{
  const body=JSON.stringify(value.input||value.messages||[]);
  const i=prompts.findLastIndex(p=>body.includes(p));
  const text=replies[i]||'没有匹配到隔离输入',id='wire-model-'+calls.length;
  calls.push({i,model:value.model,responses,previous:!!value.previous_response_id,
   first:body.includes(replies[0]),second:body.includes(replies[1]),late:body.includes(replies[2])});
  if(holds.has(i))await holds.get(i);
  return responses?{id,model:value.model,status:'completed',output:[
    {type:'message',role:'assistant',id:'msg-'+id,status:'completed',content:[{type:'output_text',text}]}
   ],usage:{input_tokens:93,output_tokens:17,total_tokens:110,input_tokens_details:{cached_tokens:0}}}:
   {id,model:value.model,choices:[{index:0,message:{role:'assistant',content:text},finish_reason:'stop'}],
    usage:{prompt_tokens:62,completion_tokens:12,total_tokens:74,prompt_cache_hit_tokens:31,prompt_cache_miss_tokens:31}};
 };
 async function showHome(reloaded=false){
  // The hamburger mounts before Home and moves all the dock hit targets.
  // A document load alone cannot authorize input against the old geometry.
  await wire.waitFor('首页工具栏和会话入口就绪',()=>read(()=>document.body.dataset.land==='ring'&&document.getElementById('dock-sessions')?.checkVisibility()&&document.getElementById('dock-home')?.checkVisibility()),12000);
  if(!reloaded||await read(()=>document.body.dataset.view!=='home'))await click('#dock-home');
  if(await read(()=>document.body.dataset.chatExpanded!=='true'))await click('#screen .chat-layer-avatar');
  await cmd({op:'wait',selector:'#message:not(:disabled)',ms:8500});
 }
 async function send(i){
  await click('#message:not(:disabled)');await cmd({op:'type',selector:'#message',text:prompts[i]});
  await click('#send');
  await wire.waitFor('本轮唯一上游请求',()=>calls.length>i,10000);
  assert.equal(calls[i].i,i,JSON.stringify(calls));
 }
 async function done(i){
  await wire.waitFor('回执与停止控件一起结算',()=>read(text=>document.querySelector('#conversation')?.innerText.includes(text)&&document.querySelector('#stop')?.hidden,replies[i]),10000)
   .catch(()=>{throw Error('未收到第 '+(i+1)+' 轮的回执 '+JSON.stringify(calls));});
 }
 // A fresh conversation has no context percentage until its first estimate.
 // While the request goes live the original model target must remain usable.
 const modelPoint=()=>read(()=>{
  const control=document.getElementById('model-display'),icon=control.querySelector('svg').getBoundingClientRect();
  const x=icon.left+icon.width/2,y=icon.top+icon.height/2;
  return {x,y,width:document.getElementById('usage-anchor').getBoundingClientRect().width,
   hit:control.contains(document.elementFromPoint(x,y)),context:document.getElementById('compression-count').textContent};
 });
 // Only enabled text models belong in the menu. Keep the raw provider
 // identifiers for the loopback transport and saved conversation boundaries.
 const available=['DeepSeek V4 Pro','gpt-5.4'];
 async function select(term){
  await chooseSessionModel(cmd,term,available);
  const status=await wire.waitFor('下轮切换与当前任务的单独停止入口',()=>read(t=>{
   const bar=document.querySelector('.session-handoff:not([hidden])'),control=bar?.querySelector('button');
   if(!bar?.innerText.toLowerCase().includes(t)||!control?.getClientRects().length)return;
   return {pending:bar.innerText.includes('下轮切至'),cut:control.textContent,modal:!!document.querySelector('dialog[open]')};
  },term.toLowerCase()),6500);
  assert(status.pending&&status.cut==='立即中断并切换'&&!status.modal,JSON.stringify(status));
  return status;
 }
 const dividers=()=>read(replies=>[...document.querySelectorAll('#conversation .chat-model-divider')].filter(n=>n.getClientRects().length).map(n=>{
  const owner=n.closest('.chat-entry,#emergence');
  return {label:n.innerText,owner:replies.findIndex(t=>owner?.innerText.includes(t)),width:Math.round(n.getBoundingClientRect().width)};
 }),replies);
 // Catch one-frame losses between the two snapshot cursors. Waiting for
 // the line to eventually appear would hide the exact flicker under test.
 async function switched(i,model){
  await read(({reply,model})=>{
   const trace={frames:0,misses:0,first:null},end=performance.now()+22000;
   function sample(){
    const root=document.querySelector('#conversation');
    if(document.querySelector('#stop')?.hidden&&root?.innerText.includes(reply)){
     const visible=[...root.querySelectorAll('.chat-model-divider')].filter(n=>n.getClientRects().length);
     const matches=visible.filter(n=>n.innerText==='已切换至 '+model);
     const owner=matches[0]?.closest('.chat-entry,#emergence');
     if(matches.length!==1||!owner?.innerText.includes(reply)){
      trace.misses++;
      trace.first??={frame:trace.frames,matches:matches.length,kind:root.querySelector('#answer-stage')?.dataset.kind};
     }
     trace.frames++;
    }
    if(trace.frames<16&&performance.now()<end)watch.id=requestAnimationFrame(sample);
   }
   const watch=window.__handoverProbe={trace,id:requestAnimationFrame(sample)};
  },{reply:replies[i],model});
  try{
   await send(i);await done(i);
   const boundary=await dividers();
   const trace=await wire.waitFor('切换提示与该回合正文逐帧同在',()=>read(()=>{
    const t=window.__handoverProbe.trace;
    return t.frames===16&&t;
   }),6500);
   assert.equal(trace.misses,0,JSON.stringify(trace));
   return {boundary,trace};
  }finally{
   await read(()=>{cancelAnimationFrame(window.__handoverProbe.id);delete window.__handoverProbe;});
  }
 }
 let keys;
 try{
  await loopback({'POST /v1/chat/completions':serve(false),'POST /v1/responses':serve(true)},async port=>{
   wire.configureModel(config,port,{models:['deepseek-v4-pro','gpt-5.4','image-slot','gpt-5.4-disabled']});
   const temp=paths.load(config),pool=temp.settings.api_profiles;
   pool[1].api_protocol='responses';pool[2].kind='image';pool[3].enabled=false;
   temp.settings.image_profiles=[pool[2].id];temp.settings.image_generation_enabled=true;
   paths.save(config,temp.settings,temp.version);keys=pool.map(p=>p.id);
   await size.set(1180);
   // AI-CHECK: handover.pending | function | high
   await check('handover.pending',async phase=>{
    phase('旧连接仍在输出，从原生顶栏指定下一轮模型');
    await showHome();
    const before=await modelPoint();
    await send(0);
    const pending=await select('gpt-5.4'),shot=await picture();
    assert.equal(calls.length,1);release[0]();await done(0);
    assert.deepEqual(await dividers(),[]);
    const after=await modelPoint(),target={before,after};
    assert(before.hit&&after.hit&&Math.abs(before.x-after.x)<1&&Math.abs(before.y-after.y)<1&&
     Math.abs(before.width-after.width)<1,JSON.stringify(target));
    phase('切换至 Responses 并核对原连接事实');
    const {boundary,trace}=await switched(1,'gpt-5.4');
    assert.deepEqual(calls.map(c=>[c.i,c.model,c.responses]),[[0,'deepseek-v4-pro',false],[1,'gpt-5.4',true]]);
    assert(calls[1].first&&!calls[1].previous,JSON.stringify(calls));
    const next=await picture();
    assert(boundary.length===1&&boundary[0].owner===1&&/gpt/i.test(boundary[0].label),JSON.stringify(boundary));
    phase('切换提示与输入区在焦点变化后保持可读');
    const promptStyle=await read(async()=>{
     const input=document.getElementById('message'),before=document.activeElement;
     const mark=document.querySelector('#conversation .chat-model-divider');
     const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const sample=()=>{
      const style=getComputedStyle(input,'::placeholder'),box=input.getBoundingClientRect();
      return {focused:document.activeElement===input,hint:input.matches(':placeholder-shown'),
       color:style.color,opacity:Number(style.opacity),edge:style.textShadow,
       width:box.width,height:box.height};
     };
     try{
      input.blur();await settle();const idle=sample();
      input.focus({preventScroll:true});await settle();
      return {idle,active:sample(),divider:mark&&getComputedStyle(mark).textShadow};
     }finally{
      if(before!==input){input.blur();if(before?.isConnected)before.focus({preventScroll:true});}
     }
    });
    const {idle,active,divider}=promptStyle;
    assert(!idle.focused&&active.focused&&active.hint&&idle.hint,JSON.stringify(promptStyle));
    assert.equal(idle.color,active.color);
    assert(active.opacity>=.75&&active.opacity===idle.opacity&&idle.edge===active.edge&&active.edge!=='none'&&
     divider&&divider!=='none'&&active.width>0&&active.height>0&&Math.abs(idle.height-active.height)<1,
     JSON.stringify(promptStyle));
    return {pending,shot,next,boundary,trace,target,promptStyle};
   });
   // AI-CHECK: handover.stop | function | high
   await check('handover.stop',async phase=>{
    phase('中断当前生成，拒收迟到的回执');
    await send(2);
    const pending=await select('DeepSeek V4 Pro');
    await click('.session-handoff button');
    await wire.waitFor('当前执行正常退出',()=>read(()=>document.querySelector('#stop')?.hidden&&!document.querySelector('.session-handoff button')),9000);
    release[2]();
    const {boundary:settled,trace}=await switched(3,'deepseek-v4-pro');
    assert.deepEqual(calls.map(c=>[c.i,c.model,c.responses]),[[0,'deepseek-v4-pro',false],[1,'gpt-5.4',true],[2,'gpt-5.4',true],[3,'deepseek-v4-pro',false]]);
    assert(calls[3].second&&!calls[3].late&&!calls[3].previous,JSON.stringify(calls));
    assert(!await read(t=>document.querySelector('#conversation').innerText.includes(t),replies[2]));
    const shot=await picture();
    assert.deepEqual(settled.map(x=>x.owner),[1,3]);assert(/deepseek/i.test(settled[1].label));
    phase('重开首页，只恢复边界，不重发请求');
    await wire.bounded('重开首页',()=>new Promise(resolve=>{home.once('did-finish-load',resolve);home.reload();}),11000);
    await showHome(true);await done(3);
    const restored=await dividers(),reload=await picture();
    assert.deepEqual(restored.map(x=>[x.owner,x.label]),settled.map(x=>[x.owner,x.label]));
    const s=paths.load(config).settings;
    assert.equal(s.matrix_profile,keys[0]);assert.deepEqual(s.image_profiles,[keys[2]]);
    assert.equal(calls.length,4);
    return {pending,shot,settled,restored,reload,calls,trace};
   });
  });
 }finally{release[0]();release[2]();size.restore();}
};
