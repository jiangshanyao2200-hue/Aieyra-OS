'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | 复用设置会话核对工具、落盘、界面与恢复 | sera | sera.session, sera.settings, sera.development, sera.restore
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const cfg=require('../../核心/OS/Client/Desktop/src/config.cjs');

// The only test double is the loopback model. Requests enter through the same
// program binding, tool gates and settings service as the visible Sera chat.
module.exports=async function({config,rpc,check,picture,settings,loopback,probe,size}){
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO,'只允许隔离回放');
 const dir=fs.mkdtempSync(path.join(path.dirname(config),'sera-probe-'));
 const marker='Sera · 设置读回 '+randomUUID().slice(0,8),model='sera-fixture';
 const file=path.join(dir,'sample.txt'),prompt=path.join(dir,'prompts');
 fs.writeFileSync(file,'before:local-proof\n',{flag:'wx'});
 fs.mkdirSync(prompt);
 const readWork=()=>JSON.parse(fs.readFileSync(path.join(prompt,'Eyra.sections.json'),'utf8')).sections.work.text;
 let id,pane,original,commit,queue,current,error,done,toolNames=[],updateProof;
 const session=()=>rpc({action:'program_open',program:'settings'});
 let turn,overlay;
 const answer=async({messages,tools})=>{
  const reply=message=>({id:randomUUID(),model,choices:[{index:0,message:{role:'assistant',...message},finish_reason:message.tool_calls?'tool_calls':'stop'}],usage:{prompt_tokens:120,completion_tokens:21,total_tokens:141}});
  const stop=()=>reply({content:turn?.response||'核对结束'});
  if(!queue||!messages.some(m=>m.role==='user'&&JSON.stringify(m).includes(turn.message)))return stop();
  try{
   toolNames=(tools||[]).map(t=>t.function?.name||t.name);
   for(const name of ['toolbox','read_file','glob_files','grep_search','edit_file','apply_patch','terminal','update_plan','work_computer'])
    assert(toolNames.includes(name),'缺少工具 '+name+'，出站清单 '+toolNames.join(','));
   assert(!toolNames.some(n=>['agents','core_link','center_delegate','members'].includes(n)),'设置不需要额外成员');
   if(current){
    const prior=messages.findLast(m=>m.role==='tool'&&m.tool_call_id===current.id);
    assert(prior,'未收到 '+current.step+' 回执');
    current.accept?.(prior.content);current=null;
   }
   if(!queue.length){
    // Hold only the local answer until the real tool receipt reaches the chat.
    await turn.beforeReply?.();
    done=true;return stop();
   }
   current=queue.shift();
   const payload=typeof current.args==='function'?current.args():current.args;
   return reply({content:null,tool_calls:[{id:current.id,type:'function',function:{name:current.name,arguments:JSON.stringify(payload)}}]});
  }catch(e){error=(current?.step||'模型协议')+' · '+e.message.slice(0,170);return stop();}
 };
 const action=(name,args,accept,step=name)=>({name,args,accept,step,id:'s'+randomUUID().replaceAll('-','')});
 // Open once per turn. Every call still passes through the settings service.
 const openSettings=()=>action('toolbox',{action:'open',name:'settings'},text=>{
  assert(JSON.parse(text).ok,'设置工具未展开');
 },'打开设置工具');
 const service=(step,args,accept)=>[
  action('toolbox',()=>({action:'call',name:'settings',arguments:typeof args==='function'?args():args}),text=>{
   const r=JSON.parse(text);
   assert(r.ok&&r.data?.ok,'设置调用未完成 '+(r.data?.code||r.error?.code||Object.keys(r).join(',')));
   accept(r.data);
  },step)
 ];
 const inspect=(fn,arg)=>wire.evaluate(overlay,fn,arg);
 const chat=(op,selector,extra)=>probe.command({op,selector,surface:overlay.id,...extra});
 async function expand(open){
  const surface=await probe.command({op:'wait-surface',surface:'folded-overlay',ms:9000});
  overlay=require('electron').webContents.fromId(surface.id);
  const settled=()=>inspect(()=>{
   const d=document.body.dataset;
   return d.programPage==='settings'&&d.chatTransition==='idle'&&d.frameReady==='true'&&d.portalPresented==='true';
  });
  await wire.waitFor('Sera 浮层就绪',settled,6000);
  const expanded=()=>inspect(()=>document.body.dataset.chatExpanded==='true');
  if(await expanded()!==open){
   // A resize can finish before the native overlay accepts pointer events.
   const target=open?'.chat-layer-mini .chat-layer-avatar':'.chat-layer-fold';
   await chat('wait',target,{ms:6000});
   await chat('click',target);
  }
  await wire.waitFor('Sera 浮层切换',async()=>await settled()&&await expanded()===open,6000);
 }
 async function send(label,steps,ui){
  turn={message:marker+' · '+label,...ui};
  queue=steps;current=null;error='';done=false;
  if(ui){
   await expand(true);
   await chat('wait','#message:not(:disabled)',{ms:5000});
   await chat('click','#message');
   await chat('type','#message',{text:turn.message});
   assert(await inspect(text=>document.activeElement===document.querySelector('#message')&&document.activeElement.value===text,turn.message),'Sera 输入框未获得焦点或草稿异常');
   await chat('click','#send');
  }else await rpc({action:'send',id,request_id:randomUUID(),message:turn.message});
  let state;
  await wire.waitFor(label,async()=>{
   if(error)throw Error(error);
   const r=await rpc({action:'snapshot',id});
   state=r.agent?.state;
   if(r.agent?.state==='failed')throw Error('设置会话执行失败 '+(r.agent?.error||'').slice(0,120));
   return done&&r.agent?.state==='completed';
  },35000).catch(async e=>{
   const surface=ui?await inspect(()=>({expanded:document.body.dataset.chatExpanded,rows:document.querySelectorAll('.aieyra-t-row').length,reply:document.querySelector('.program-messages')?.innerText.length,draft:document.querySelector('#message')?.value.length})):null;
   throw Error(e.message+' · '+JSON.stringify({state,pending:queue.length,tool:current?.name,done,surface}));
  });
  queue=null;
  if(ui){
   await wire.waitFor('Sera 答复已显示',()=>inspect(t=>document.querySelector('.program-messages').innerText.includes(t)&&!document.querySelector('#message').value,ui.response.split('\n').at(-1)),9000);
   await wire.waitFor('答复后工具退场',()=>inspect(()=>!document.querySelector('.aieyra-t-row')),4000);
  }
 }
 async function visible(text){
  pane=await settings.open('prompts');
  await settings.click('#task-tab');
  await wire.waitFor('工作区提示词读回',()=>wire.evaluate(pane,value=>{
   const node=document.querySelector('#task-prompt-editor');
   return node?.checkVisibility()&&!node.disabled&&node.value===value&&document.getElementById('save-task-prompt').disabled;
  },text),7000);
  return picture('settings');
 }
 await loopback({'POST /v1/chat/completions':answer},async port=>{
  wire.configureModel(config,port,{models:[model]});
  const {settings:s,version}=cfg.load(config);
  s.prompt_dir=prompt;cfg.save(config,s,version);
  // AI-CHECK: sera.session | chain | high
  await check('sera.session',async phase=>{
   phase('通过设置入口打开并复用 Sera');
   pane=await settings.open('profile');
   const first=await session();id=first.session?.id;
   assert(id&&first.contact?.name==='Sera','设置成员或本机连接不可用');
   const again=await session();
   assert.equal(again.session?.id,id);
   phase('读取本地构建的版本及升级状态');
   await settings.click('#updates-tab');
   updateProof=await wire.waitFor('设置页显示本机版本',()=>wire.evaluate(pane,()=>{
    const version=document.getElementById('release-version')?.textContent?.trim();
    const phase=document.getElementById('release-phase')?.textContent?.trim();
    return version&&phase&&phase!=='正在核对'&&{version,phase};
   }),5500);
   assert.equal(updateProof.phase,'本地构建');
   updateProof.pageShot=await picture('settings');
   await settings.click('#profile-tab');
   return {program:'settings',agent:first.contact.name,reused:true,shot:await picture('settings')};
  });
  // AI-CHECK: sera.settings | function | high
  await check('sera.settings',async phase=>{
   phase('在当前会话跨区读取，按版本修改并核对工作区');
   const ui={};
   const work={scope:'eyra_prompt',resource:'work'};
   await send('核对设置',[
    openSettings(),
    ...service('升级状态与设置页一致',{action:'update_status'},r=>{
     assert.equal(r.phase,'disabled');
     assert.equal(r.enabled,false);
     assert.equal(r.currentVersion,updateProof.version);
     assert.ok(r.local?.running);
     assert(!Object.hasOwn(r,'homeSession'));
     updateProof.sera={version:r.currentVersion,enabled:r.enabled,phase:r.phase};
    }),
    ...service('读取全局设置',{action:'global',targets:[{scope:'interface',fields:['zoom']},work]},r=>{
     assert.equal(r.items?.length,2);
     assert(Number.isFinite(r.items[0].settings.zoom));
     original=r.items[1];assert(original.version&&typeof original.settings.text==='string');
    }),
    ...service('提交工作区',()=>({action:'apply',...work,expected_version:original.version,operation_id:randomUUID(),patch:{text:marker}}),r=>{
     assert(r.saved&&r.recovery_id&&r.version!==original.version);commit=r;
    })
   ],{
    response:Array.from({length:36},(_,i)=>'第 '+(i+1)+' 项 · 核对设置、版本和恢复记录。').join('\n\n')+'\n\n工作区已写入。',
    async beforeReply(){
     ui.rows=await wire.waitFor('Sera 执行中的工具记录',()=>inspect(()=>{
      const rows=[...document.querySelectorAll('.aieyra-t-row')].filter(n=>n.checkVisibility());
      return rows.some(n=>n.querySelector('.aieyra-t-icon[data-kind="settings"]')&&n.innerText.includes('保存设置'))&&rows.length;
     }),6000);
     assert(!await inspect(text=>document.querySelector('.aieyra-tool-stream').textContent.includes(text),marker),'设置工具卡意外显示了提示词');
     ui.running=await picture('folded-overlay');
    }
   });
   assert(readWork()===marker,'新版提示词未写入临时资料');
   const atEnd=()=>inspect(()=>{
    const n=document.querySelector('.program-recent');
    return n.scrollHeight>n.clientHeight*2&&n.scrollHeight-n.scrollTop-n.clientHeight<=3;
   });
   await wire.waitFor('长答复跟随至末尾',atEnd,5500);
   await inspect(()=>{
    const n=document.querySelector('.program-recent');
    n.dispatchEvent(new WheelEvent('wheel',{bubbles:true,deltaY:-640}));
    n.scrollTop-=n.clientHeight;
   });
   await chat('wait','#home-return-bottom:not([hidden])',{ms:4000});
   ui.history=await picture('folded-overlay');
   await chat('click','#home-return-bottom');
   await wire.waitFor('点击返回末尾',atEnd,5000);
   ui.completed=await picture('folded-overlay');
   await expand(false);
   return {scopes:['interface','eyra_prompt'],saved:true,tools:toolNames,ui,updateProof,shot:await visible(marker)};
  },'folded-overlay');
  // AI-CHECK: sera.development | function | high
  await check('sera.development',async phase=>{
   phase('使用同一会话直接读写临时文件并在终端核对');
   await send('验证临时项目',[
    action('read_file',{path:file},out=>assert(out.includes('before:local-proof'),'未读到文件')),
    action('edit_file',{path:file,old_string:'before',new_string:'after'}),
    action('terminal',{action:'exec',cmd:process.platform==='win32'?'Get-Content -LiteralPath sample.txt':'cat sample.txt',workdir:dir,yield_time_ms:5500},
      out=>assert(out.includes('after:local-proof'),'终端未读回新内容'))
   ]);
   assert.equal(fs.readFileSync(file,'utf8').trim(),'after:local-proof');
   return {read:true,edit:true,terminal:true,tools:toolNames};
  });
  // AI-CHECK: sera.restore | ui | high
  await check('sera.restore',async phase=>{
   phase('按恢复记录还原，核对界面与原会话');
   await settings.click('#profile-tab');
   const work={scope:'eyra_prompt',resource:'work'};
   const recovery={};
   try{
    await size.set(640);
    await send('重新核对版本再还原',[
     openSettings(),
     action('toolbox',{action:'call',name:'settings',arguments:{action:'apply',...work,expected_version:original.version,operation_id:randomUUID(),patch:{text:'stale'}}},text=>{
      assert.match(text,/version_conflict/);
      assert.equal(readWork(),marker);
     },'旧版本写入应拒绝'),
     ...service('冲突后重新读取',{action:'inspect',...work},r=>{assert.equal(r.version,commit.version);assert.equal(r.settings.text,marker);}),
     ...service('恢复工作区',{action:'restore',...work,expected_version:commit.version,recovery_id:commit.recovery_id},r=>assert(r.saved&&r.restored_from===commit.recovery_id))
    ],{
     response:'旧版本写入已拒绝。已重读并恢复工作区。',
     async beforeReply(){
      recovery.width=await wire.waitFor('窄窗显示拒绝、重读和还原',()=>inspect(()=>{
       const rows=[...document.querySelectorAll('.aieyra-t-row')];
       const failed=rows.some(n=>n.dataset.state==='failed'&&n.innerText.includes('保存设置'));
       const restored=rows.some(n=>n.dataset.state==='done'&&n.innerText.includes('还原设置'));
       const list=document.querySelector('.program-recent'),bounds=list.getBoundingClientRect();
       const fits=list.scrollHeight-list.clientHeight-list.scrollTop<=3&&rows.every(n=>{
        const r=n.getBoundingClientRect();
        return r.width>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=bounds.top-1&&r.bottom<=Math.min(bounds.bottom,document.querySelector('#message').getBoundingClientRect().top)+1;
       });
       return innerWidth<800&&failed&&restored&&fits&&rows.length===3&&innerWidth;
      }),5500);
      recovery.conflict=await picture('folded-overlay');
     }
    });
    assert(readWork()===original.settings.text,'旧值未恢复');
    assert.equal((await session()).session?.id,id);
    recovery.completed=await picture('folded-overlay');
    recovery.finalOnly=await wire.waitFor('完成后仅保留答复，历史仍可从头像进入',()=>inspect(()=>
     !document.querySelector('.program-tool-review,.aieyra-tool-stream:not([hidden]) .aieyra-t-row')&&
     !!document.querySelector('.program-recent .chat-entry.eyra:not([data-work=true])')
    ),4500);
    await expand(false);
    return {restored:true,reused:true,conflictRejected:true,recovery,shot:await visible(original.settings.text)};
   }finally{size.restore();}
  },'folded-overlay');
 });
};
