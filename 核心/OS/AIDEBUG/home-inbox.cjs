'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {captureWindow}=require('./window-contrast.cjs');
const {configureModel, evaluate, waitFor} = require('./desktop-wire.cjs');
const settings = require('../Client/Desktop/src/config.cjs');

async function run({win, home, moduleRuntime, config, core, quit},{reopen=false}={}) {
  const dir=path.dirname(config);
  if (reopen ? !/^aieyra-foreground-\d+$/.test(path.basename(dir)) : process.env.AIEYRA_FOREGROUND_DEMO !== config) throw Error('需要独立演示资料');
  const report = {passed:false, profile:dir,config,pid:process.pid,corePid:process.ppid};
  const save = () => fs.writeFileSync(path.join(dir,reopen?'home-inbox-reopen.json':'home-inbox.json'),JSON.stringify(report,null,2));
  const phase = name => { report.phase=name; save(); };
  const call = async args => {
    const value = await core('workspace.conversation',args);
    if (value?.ok === false) throw Error(value.error);
    return value;
  };
  const probe = (label, fn, arg, ms) => waitFor(label, () => evaluate(home,fn,arg),ms);
  const capture = async name => {
    await evaluate(home,()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await new Promise(resolve=>setTimeout(resolve,600));
    await captureWindow(win,path.join(dir,name));
  };
  const fold = async () => {
    await probe('home controls',()=>!!document.getElementById('dock-home')?.onclick);
    await evaluate(home,()=>{if(document.body.dataset.chatExpanded==='true')document.querySelector('#screen .chat-layer-fold').click();});
    await probe('visible background inbox',()=>document.body.dataset.chatExpanded==='false'&&document.body.dataset.chatTransition==='idle'&&document.querySelector('#os-home #home-inbox [data-key="eyra"]')?.checkVisibility());
  };
  let release,releaseGroup,received=false;
  const groupReply=new Promise(resolve=>{releaseGroup=resolve;});
  const reply = new Promise(resolve => {release=resolve;});
  const server = http.createServer(async (req,res) => {
    try {
      const chunks=[];
      for await (const chunk of req) chunks.push(chunk);
      const payload=JSON.parse(Buffer.concat(chunks));
      const userText=payload.messages.filter(m=>m.role==='user').map(m=>JSON.stringify(m.content)).join(' ');
      const marked=userText.includes('核对会话列表')||userText.includes('核对本地工具');
      let message={role:'assistant',content:userText.includes('请保存今日进度')?'排版已经复核。'+('测量结果一致。'.repeat(20))+'原图已收好。':'就绪'};
      if(userText.includes('请查看小组记录')){
        await groupReply;
        message={role:'assistant',content:'逐项核对完毕。会议记录已收好。'};
      }
      if(marked){
        received=true;await reply;
        const receipt=payload.messages.find(m=>m.tool_call_id==='inbox_terminal');
        if(receipt){
          assert.match(JSON.stringify(receipt.content),/INBOX_OK/);report.toolReceipt=true;
          message={role:'assistant',content:'检查已结束。列表状态已回传。'};
        }else{
          const terminal=userText.includes('核对会话列表')?'use_terminal':'terminal';
          assert(payload.tools.some(t=>t.function?.name===terminal),terminal+' missing');
          message={role:'assistant',content:null,tool_calls:[{id:'inbox_terminal',type:'function',function:{name:terminal,arguments:JSON.stringify({action:'exec',shell:'powershell',login:false,cmd:"Start-Sleep -Seconds 9; Write-Output INBOX_OK",yield_time_ms:12000})}}]};
        }
      }
      res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({
        id:'inbox-check',object:'chat.completion',model:'wire-fixture',
        choices:[{index:0,message,finish_reason:message.tool_calls?'tool_calls':'stop'}],
        usage:{prompt_tokens:32,completion_tokens:8,total_tokens:40}
      }));
    } catch(error){report.handlerError=error.message;save();res.writeHead(400).end();}
  });
  try {
    if(reopen){
      const prior=JSON.parse(fs.readFileSync(path.join(dir,'home-inbox.json'),'utf8'));
      report.storedAtStartup=await evaluate(home,()=>window.aieyra.homeInboxReading?.({}));
      assert(prior.passed&&prior.config===config&&prior.corePid!==process.ppid&&prior.pid!==process.pid);
      const {measureReading}=require('./home-inbox-reading.cjs');
      await moduleRuntime.action({module:'home',action:'open'});
      await fold();
      await waitFor('original inbox loaded',async()=>(await measureReading(home)).count>=prior.bookmark.count);
      report.beforeResize=await measureReading(home);
      report.originalSize=win.getSize();
      win.setMinimumSize(540,570);win.setSize(...prior.windowSize);
      await capture('inbox-reopened.png');
      const after=await measureReading(home);
      report.checks=[{before:prior.bookmark,after,passed:after.key===prior.bookmark.key&&Math.abs(after.y-prior.bookmark.y)<=1}];
      assert(report.checks[0].passed,'首页重开后读位变化');
      report.passed=true;return;
    }
    phase('create contact');
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    configureModel(config,server.address().port);
    const contact=await call({action:'contact_create',request_id:'inbox-contact',name:'青石',tools:['terminal'],model_id:settings.load(config).settings.matrix_profile});
    const session=contact.sessions[0].id;
    report.session=session;
    await moduleRuntime.action({module:'home',action:'open'});
    await fold();
    if(process.env.AIEYRA_INBOX_READING==='1'){
      report.reading=await require('./home-inbox-reading.cjs')({win,home,call,model:settings.load(config).settings.matrix_profile,capture});
      report.windowSize=win.getSize();
      report.bookmark=await require('./home-inbox-reading.cjs').measureReading(home);
      report.stored=await evaluate(home,()=>window.aieyra.homeInboxReading?.({}));
      report.passed=report.reading.every(row=>row.passed);return;
    }
    await probe('new contact in list',id=>document.querySelector('#home-inbox [data-key="'+id+'"] .sd-name')?.textContent==='青石',session);
    await evaluate(home,id=>{
      const row=document.querySelector('#home-inbox [data-key="'+id+'"]');
      row.focus({preventScroll:true});
      window.inboxProbe={row,status:row.querySelector('.sd-status'),top:row.parentElement.scrollTop};
    },session);
    phase('rename');
    await call({action:'contact_update',id:contact.id,name:'青岚'});
    report.rename=await probe('renamed focused row',id=>{
      const {row,status,top}=window.inboxProbe;
      const actual=document.querySelector('#home-inbox [data-key="'+id+'"]');
      if(actual.querySelector('.sd-name').textContent!=='青岚')return;
      return {sameRow:row===actual,sameStatus:status===actual.querySelector('.sd-status'),focus:document.activeElement===row,
        sameScroll:top===row.parentElement?.scrollTop,noTime:!row.querySelector('time')};
    },session);
    assert.deepEqual(report.rename,{sameRow:true,sameStatus:true,focus:true,sameScroll:true,noTime:true});
    const quietRequest='请保存今日进度';
    await call({action:'send',id:session,request_id:'inbox-quiet',generation:contact.sessions[0].generation,message:quietRequest});
    await probe('last sentence from a completed second conversation',id=>document.querySelector('[data-key="'+id+'"] .sd-last')?.textContent==='原图已收好。',session);
    const group=await call({action:'group_create',request_id:'inbox-group',name:'设计评审',members:[contact.id],host_contact:contact.id});
    const groupKey='group:'+group.id;
    const extra=await call({action:'contact_create',request_id:'inbox-extra-contact',name:'白桦'});
    await probe('both home rows can be populated',keys=>keys.every(key=>document.querySelector('#os-home .sd-row[data-key="'+key+'"]')), [groupKey,extra.sessions[0].id]);
    phase('wide and narrow row geometry');
    report.layouts=[];
    win.setMinimumSize(460,570);win.setSize(1180,800);win.show();win.focus();
    const originalSize=win.getSize();
    for(const [kind,width,height] of [['wide',...originalSize],['narrow',...win.getMinimumSize()]]){
      win.setSize(width,height);
      await new Promise(resolve=>setTimeout(resolve,400));
      const layout=await evaluate(home,()=>{
        const rows=[...document.querySelectorAll('#home-inbox .sd-row')];
        const boxes=rows.map(row=>{
          const face=row.firstElementChild.getBoundingClientRect(),text=row.querySelector('.sd-text').getBoundingClientRect(),r=row.getBoundingClientRect();
          return {face:face.left,text:text.left,right:r.right};
        });
        const button=document.getElementById('sd-new'),b=button.getBoundingClientRect();
        return {width:innerWidth,boxes,background:document.getElementById('os-home').contains(button),
          foregroundLists:document.querySelectorAll('#screen :is(#home-inbox,#sd-new,.sd-picker)').length,
          buttonHit:button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),
          buttonWidth:b.width,buttonHeight:b.height,overflow:document.documentElement.scrollWidth-innerWidth};
      });
      report.layouts.push({kind,...layout});save();
      assert(layout.boxes.length>=2);assert.equal(layout.overflow,0);
      assert(layout.background&&layout.foregroundLists===0);
      const columns=layout.width>=760?2:1;
      if(columns===2)assert(layout.boxes[1].face>layout.boxes[0].right);
      for(const [index,box] of layout.boxes.entries()){
        const first=layout.boxes[index%columns];
        assert.equal(box.face,first.face);assert.equal(box.text,first.text);
        assert(box.right<=layout.width);
      }
      assert(layout.buttonHit&&layout.buttonWidth>=32&&layout.buttonHeight===layout.buttonWidth);
      await evaluate(home,()=>document.getElementById('sd-new').click());
      const picker=await probe('picker anchored to button',async()=>{
        const menu=document.querySelector('.sd-picker:popover-open');if(!menu)return;
        await Promise.all(menu.getAnimations().map(animation=>animation.finished));
        const b=document.getElementById('sd-new').getBoundingClientRect(),r=menu.getBoundingClientRect();
        return {deltaRight:r.right-b.right,gap:r.top-b.bottom,choices:menu.querySelectorAll('[role=menuitem]').length};
      });
      Object.assign(report.layouts.at(-1),{picker});assert(Math.abs(picker.deltaRight)<=1&&Math.abs(picker.gap-6)<=1&&picker.choices>0);
      await evaluate(home,()=>document.querySelector('.sd-picker [role=menuitem]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
      await probe('Escape restored button focus',()=>document.activeElement===document.getElementById('sd-new')&&!document.querySelector('.sd-picker:popover-open'));
      await capture('inbox-'+kind+'.png');
      await evaluate(home,()=>{
        const list=document.querySelector('#os-home .sd-list');
        const eyra=list.querySelector('[data-key="eyra"]');
        window.inboxProbe.keyboard={list,scroll:list.scrollTop};
        eyra.focus({preventScroll:true});
      });
      home.sendInputEvent({type:'keyDown',keyCode:'Return'});
      home.sendInputEvent({type:'keyUp',keyCode:'Return'});
      report.layouts.at(-1).foreground=await probe('foreground input and exposed background controls',()=>{
        if(document.body.dataset.chatExpanded!=='true'||document.body.dataset.chatTransition!=='idle')return;
        const {list,scroll}=window.inboxProbe.keyboard;
        const rows=[...list.querySelectorAll('.sd-row')];
        const boundary=document.querySelector('#screen .chat-layer-veil').getBoundingClientRect().top;
        const exposed=rows.filter(row=>row.getBoundingClientRect().bottom<=boundary);
        const covered=rows.filter(row=>row.getBoundingClientRect().top>=boundary);
        return {focused:document.activeElement?.id,readPosition:list.scrollTop===scroll,
          exposed:exposed.length,exposedReachable:exposed.every(row=>row.tabIndex===0),
          covered:covered.length,coveredSkipped:covered.every(row=>row.tabIndex===-1),
          plus:document.getElementById('sd-new').tabIndex===0};
      });
      const foreground=report.layouts.at(-1).foreground;
      assert.equal(foreground.focused,'message');
      assert(foreground.readPosition&&foreground.exposed>0&&foreground.exposedReachable&&foreground.covered>0&&foreground.coveredSkipped&&foreground.plus,JSON.stringify(foreground));
      await fold();
    }
    win.setSize(...originalSize);
    phase('fold while model working');
    await evaluate(home,()=>document.querySelector('#home-inbox [data-key="eyra"]').click());
    await probe('home composer',()=>document.getElementById('message')?.checkVisibility());
    await evaluate(home,()=>{
      const input=document.getElementById('message');input.value='请核对会话列表。';
      input.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('send').click();
    });
    await waitFor('model received request',()=>received);
    await fold();
    report.working=await probe('working Eyra row',()=>{
      const row=document.querySelector('#home-inbox [data-key="eyra"]');
      const phase=row.querySelector('.role-ring').dataset.state;
      if(!phase||['idle','error','completed'].includes(phase))return;
      window.inboxProbe.eyra=row;
      return {phase,author:row.querySelector('.sd-last').dataset.author,text:row.querySelector('.sd-last').textContent};
    });
    assert.equal(report.working.author,'user');
    const inspect=(id)=>evaluate(home,key=>{
      const row=document.querySelector('#home-inbox [data-key="'+key+'"]'),style=getComputedStyle(row);
      const name=row.querySelector('.sd-name'),status=row.querySelector('.sd-status'),last=row.querySelector('.sd-last'),face=row.querySelector('.role-ring');
      const r=row.getBoundingClientRect(),f=face.getBoundingClientRect(),n=name.getBoundingClientRect();
      return {same:row.isConnected,state:face.dataset.state,mark:face.dataset.toolMark,text:last.textContent,status:status.textContent,
        face:Number(getComputedStyle(face.querySelector('.role-face')).opacity),work:row.dataset.work,bg:style.backgroundColor,blur:style.backdropFilter,
        shadow:style.boxShadow,animations:row.getAnimations({subtree:true}).filter(a=>a.playState==='running').map(a=>a.animationName),
        rect:{x:r.x,y:r.y,w:r.width,h:r.height,face:f.width},hit:row.contains(document.elementFromPoint(n.x+n.width/2,n.y+n.height/2))};
    },id);
    report.peer=await inspect(session);assert.equal(report.peer.animations.length,0);assert.equal(report.peer.hit,true);
    release();
    report.tool=await waitFor('terminal from this conversation',async()=>{
      const row=await inspect('eyra');if(row.mark==='terminal'&&row.status==='输入命令'&&row.face===0)return row;
    },22000);
    await capture('inbox-working.png');
    report.busyPeers=[await inspect('eyra'),await inspect(session)];assert.equal(report.busyPeers[0].mark,'terminal');
    assert.equal(report.busyPeers[1].work,'false');assert.equal(report.busyPeers[1].animations.length,0);
    await home.debugger.attach('1.3');
    try{
      await home.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      report.reduced=await inspect('eyra');
      assert.equal(report.reduced.mark,'terminal');assert.deepEqual(report.reduced.animations,[]);
      await home.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});
    }finally{home.debugger.detach();}
    report.completed=await probe('reply in same row',()=>{
      const row=document.querySelector('#home-inbox [data-key="eyra"]');
      const text=row.querySelector('.sd-last').textContent,phase=row.querySelector('.role-ring').dataset.state;
      if(text!=='列表状态已回传。'||phase!=='idle')return;
      return {sameRow:row===window.inboxProbe.eyra,author:row.querySelector('.sd-last').dataset.author,text,phase};
    },null,24000);
    assert.equal(report.completed.sameRow,true);assert.equal(report.completed.author,'assistant');assert.equal(report.toolReceipt,true);
    await capture('inbox-completed.png');
    report.settled=await inspect('eyra');assert.equal(report.settled.face,1);assert.deepEqual(report.settled.animations,[]);
    for(const row of [...report.busyPeers,report.settled]){
      assert.equal(row.bg,'rgba(0, 0, 0, 0)');assert.equal(row.blur,'none');assert.equal(row.shadow,'none');
    }
    phase('contact working while Eyra is idle');
    const latest=await call({action:'snapshot',id:session});
    await call({action:'send',id:session,request_id:'inbox-contact-tool',generation:latest.agent.generation,message:'请核对本地工具。'});
    report.contactTool=await waitFor('contact-specific tool',async()=>{
      const row=await inspect(session);return row.mark==='terminal'&&row.face===0&&row.status==='输入命令'&&row;
    },24000);
    await capture('inbox-contact-working.png');
    assert.equal((await inspect('eyra')).animations.length,0);
    await probe('contact completed',id=>{
      const row=document.querySelector('#home-inbox [data-key="'+id+'"]');
      return row.querySelector('.sd-last').textContent==='列表状态已回传。'&&row.dataset.work==='false';
    },session,24000);
    phase('group working while both direct conversations are idle');
    await call({action:'group_post',id:group.id,text:'请查看小组记录。',request_id:'inbox-group-review'});
    report.groupWorking=await probe('group works independently',key=>{
      const row=document.querySelector('#home-inbox [data-key="'+key+'"]');
      return row?.dataset.work==='true'&&row.querySelector('.sd-status').textContent;
    },groupKey);
    assert.equal((await inspect(session)).animations.length,0);assert.equal((await inspect('eyra')).animations.length,0);
    await capture('inbox-group-working.png');releaseGroup();
    await probe('group final sentence',key=>{
      const row=document.querySelector('#home-inbox [data-key="'+key+'"]');
      return row?.dataset.work==='false'&&row.querySelector('.sd-last').textContent==='会议记录已收好。';
    },groupKey);
    report.groupSettled=await waitFor('group portrait finishes returning',async()=>{
      const row=await inspect(groupKey);return row.face===1&&row.animations.length===0&&row;
    },2000);
    await capture('inbox-group-completed.png');
    await evaluate(home,key=>{document.querySelector('#home-inbox [data-key="'+key+'"]').focus();},session);
    home.sendInputEvent({type:'keyDown',keyCode:'Return'});home.sendInputEvent({type:'keyUp',keyCode:'Return'});
    await probe('keyboard open from inbox',id=>document.body.dataset.conversationId===id&&document.getElementById('conversation-view')?.checkVisibility(),session);
    phase('return from a contact conversation to the OS inbox');
    await evaluate(home,()=>document.getElementById('dock-home').click());
    await fold();
    report.contactReturn=await evaluate(home,key=>{
      const list=document.querySelector('#os-home .sd-list');
      const row=list.querySelector('[data-key="'+key+'"]');
      return {sameRow:row===window.inboxProbe.row,focused:document.activeElement===row,readPosition:list.scrollTop===window.inboxProbe.top};
    },session);
    assert.deepEqual(report.contactReturn,{sameRow:true,focused:true,readPosition:true});
    phase('create session from picker');
    await evaluate(home,id=>{
      document.getElementById('sd-new').click();
      document.querySelector('.sd-picker [data-contact="'+id+'"]').click();
    },contact.id);
    report.created=await probe('new open session',first=>{
      const id=document.body.dataset.conversationId;
      return id&&id!==first&&document.querySelector('#conversation-view')?.checkVisibility()&&id;
    },session);
    const savedContact=(await call({action:'contacts'})).find(item=>item.id===contact.id);
    assert(savedContact.sessions.some(item=>item.id===report.created));
    report.passed=true;
  } catch(error) {report.error=error.message;}
  finally {release();releaseGroup();save();server.close();await quit();}
}
module.exports = {run};
