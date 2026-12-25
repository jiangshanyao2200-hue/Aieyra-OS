'use strict';
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
module.exports=async({home,picture,check})=>{
 // AI-CHECK: reading.idle | motion | high
 await check('reading.idle',async()=>{
   await home.executeJavaScript("document.getElementById('dock-workspace').click()");
   await wire.waitFor('画布静止后采样',()=>wire.evaluate(home,()=>!!document.querySelector('.ws-artist')?.checkVisibility()),6000);
   const report=await wire.evaluate(home,async()=>{
    await new Promise(r=>setTimeout(r,5500));
    const frames=new Map(),original=window.requestAnimationFrame;
    const writes={},changes=new MutationObserver(rs=>{
     for(const r of rs){
      const key=r.attributeName+(r.target.getAttribute(r.attributeName)===r.oldValue?'-same':'-changed');
      writes[key]=(writes[key]||0)+1;
     }
    });
    changes.observe(document.body,{attributes:true,attributeOldValue:true});
    window.requestAnimationFrame=function(...args){
      const origin=(new Error()).stack.split('\n').slice(2).map(s=>s.match(/([a-z\d_-]+\.m?js:\d+)/i)?.[0]).find(Boolean)||'native';
      frames.set(origin,(frames.get(origin)||0)+1);
      return original.apply(window,args);
    };
    try{await new Promise(r=>setTimeout(r,4200));return {frames:[...frames.entries()].sort((a,b)=>b[1]-a[1]),writes};}
    finally{changes.disconnect();window.requestAnimationFrame=original;}
   });
   return {sampleMs:4200,...report};
 });
 // AI-CHECK: reading.anchor | motion | high
 await check('reading.anchor',async phase=>{
   const samples=[];
   for(const count of [20,300,2000]){
    phase('两路工作、迟到图片与窗口变化，历史 '+count+' 条');
    const sample=await wire.evaluate(home,async count=>{
      const {createChatLayoutMotion,captureChatReading}=await import('./chat-reading.mjs');
      const {setupChatColumn}=await import('./chat-column.mjs');
      const root=document.createElement('section'),messages=document.createElement('div');
      root.id='aidebug-reading';messages.className='chat-messages';
      root.style.cssText='position:fixed;inset:70px 20px 20px;overflow:auto;overflow-anchor:none;scroll-behavior:auto;z-index:1000;display:block;color:#f0f4ff;background:#18202e;padding:10px 24px';
      const style=document.createElement('style');
      style.textContent='#aidebug-reading .chat-entry{position:relative;display:flex;flex:none;min-height:72px;margin:10px 0;padding:8px 15px}#aidebug-reading .chat-main{min-width:0;flex:auto}#aidebug-reading .chat-text p{margin:4px 0;line-height:24px}';
      root.append(messages,style);document.body.append(root);
      const column=setupChatColumn(messages,{getProfile:()=>({name:'样本'})});
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const liveRuns=new Map();
      let following=true;
      const motion=createChatLayoutMotion(root,{liveRuns,returnToTail:()=>{following=true;motion.follow({snap:true});},live:()=>liveRuns.get('eyra')||null,following:()=>following});
      const history=Array.from({length:count},(_,i)=>({id:'history-'+i,text:'阅读定位 '+i+'  '+('在任务继续时，保留当前的阅读位置。'.repeat(3)),from:'assistant',identity:{name:'Eyra',role:'matrix',ring:'pulse'}}));
      const running=['eyra','vera'].map((id,i)=>({id:'answer-'+id,runId:id,streaming:true,from:'assistant',text:'原始进展',identity:{name:i?'Vera':'Eyra',role:i?'vera':'matrix',ring:'pulse'}}));
      const all=[...history,...running];
      const measure=()=>root.getBoundingClientRect().top;
      const before=performance.now();
      column.paint(all,{motion:false});const created=performance.now()-before;
      await frame();
      const observed=await new Promise(resolve=>{
       const watcher=new ResizeObserver(entries=>{
        const item=entries[0],box=item.target.getBoundingClientRect(),style=getComputedStyle(item.target);
        watcher.disconnect();resolve([item.contentBoxSize[0]?.blockSize,item.borderBoxSize[0]?.blockSize,item.contentRect.height,box.height,style.height,window.devicePixelRatio]);
       });
       watcher.observe(messages.children[1]);
      });
      const nodes=[...liveRuns.values()];
      if(nodes.length!==2||!liveRuns.has('eyra')||!liveRuns.has('vera'))throw Error('双成员没有独立运行标识');
      root.scrollTop=root.scrollHeight-root.clientHeight;
      root.dispatchEvent(new WheelEvent('wheel',{bubbles:true,deltaY:-640}));
      following=false;
      root.scrollTop=Math.max(root.scrollTop-3*root.clientHeight,root.scrollHeight*.21);
      root.dispatchEvent(new Event('scroll'));await frame();await frame();
      const anchor=captureChatReading(root);
      const row=anchor?.node?.closest('.chat-entry');
      if(!row)throw Error('未找到聊天的可见锚点');
      const original=anchor.node,offset=original.getBoundingClientRect().top-measure();
      const range=document.createRange();range.selectNodeContents(original);
      const selected=window.getSelection();selected.removeAllRanges();selected.addRange(range);
      const selection=selected.toString();
      const rings=messages.querySelectorAll('.role-ring').length;
      const tags=messages.querySelectorAll('*').length;
      const icons=messages.querySelectorAll('.halo-tool').length;
      const measured=messages.querySelectorAll('[data-chat-measured]').length;
      if(rings!==count+2||!icons||icons>32||tags>count*14+256)throw Error('历史头像图层数量异常 '+JSON.stringify({count,rings,tags,icons}));
      if(count>=300&&!measured)throw Error('旧记录未取到真实高度');
      const data=[],times=[];
      let start=performance.now(),replaced=0,late=false;
      for(let i=0;i<12;i++){
        const agent=running[i%2];agent.text+='\n\n进展 '+i+'\n'+('片段 '.repeat(12));
        if(i===4)agent.text+='\n\n```js\nconst n = 1\n```';
        if(i===7)agent.text+='\n\n|指标|结果|\n|---|---|\n|运行|稳定|';
        if(i===10)agent.streaming=false;
        const t=performance.now();
        column.paint(all,{motion:false});times.push(performance.now()-t);
        if(i===1){
          const late=document.createElement('details');late.dataset.testReceipt='tool';
          const summary=document.createElement('summary');summary.textContent='检查合成样本';
          const report=document.createElement('pre');report.textContent='可收起的工具结果';report.style.height='157px';
          late.append(summary,report);late.open=true;
          messages.firstElementChild.querySelector('.chat-main').append(late);
        }
        if(i===2){
          const img=new Image();img.alt='延迟到达的合成图片';img.style.display='block';
          messages.firstElementChild.querySelector('.chat-main').append(img);
          await frame();
          const source=document.createElement('canvas');source.width=157;source.height=93;
          const ctx=source.getContext('2d');ctx.fillStyle='#6b88c4';ctx.fillRect(0,0,157,93);
          const loaded=new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('延迟图片未载入'));});
          img.src=source.toDataURL('image/png');await loaded;await img.decode();
          late=img.naturalHeight===93&&img.getBoundingClientRect().height>0;
        }
        if(i===3)root.style.right='245px';
        if(i===6){const tool=root.querySelector('[data-test-receipt]');if(tool)tool.open=false;}
        if(i===9)root.style.right='20px';
        await frame();
        const now=performance.now();
        data.push({ms:+(now-start).toFixed(1),drift:+(original.getBoundingClientRect().top-measure()-offset).toFixed(2)});
        start=now;
        for(const node of nodes)if(!node.isConnected)replaced++;
      }
      await frame();
      const intervals=data.map(d=>d.ms).sort((a,b)=>a-b);
      const result={count,rings,tags,icons,measured,late,frameMedian:+((intervals[5]+intervals[6])/2).toFixed(2),frameMax:intervals.at(-1),created:+created.toFixed(1),data,peak:Math.max(...data.map(d=>Math.abs(d.drift))),
       final:Math.abs(original.getBoundingClientRect().top-measure()-offset),selection:!!selection&&selected.toString()===selection,
       row:row.dataset.id,replaced,paintMax:Math.max(...times),suspended:!following};
      const badge=root.nextElementSibling;
      if(!badge?.textContent?.includes('2 条新进展')||badge.hidden)throw Error('未读进展未按运行去重');
      if(liveRuns.size!==1||liveRuns.get('vera')!==nodes[1])throw Error('完成一人影响另一人');
      badge.click();
      result.tail={following,hidden:badge.hidden,height:root.scrollHeight,viewport:root.clientHeight,scroll:root.scrollTop,remaining:root.scrollHeight-root.clientHeight-root.scrollTop,dpr:devicePixelRatio,
       edge:messages.lastElementChild.getBoundingClientRect().bottom-root.getBoundingClientRect().bottom};
      // scrollHeight and clientHeight are rounded independently. At 125%
      // their difference can exceed the compositor's real limit by 1.4 px.
      // Record the untouched target first, then measure the actual limit.
      root.scrollTo({top:root.scrollHeight,behavior:'instant'});
      result.tail.limit=root.scrollTop;
      result.tail.error=Math.abs(root.scrollTop-result.tail.scroll);
      if(!following||!badge.hidden||result.tail.error>.01||result.tail.edge>1)throw Error('手动返回尾部失败 '+JSON.stringify(result.tail));
      selected.removeAllRanges();
      // The viewport can look stable while the scroll range silently loses
      // the height of a decoded image outside it. Compare to a full layout.
      const retained=root.scrollHeight;
      const sizes=[...messages.children].map(n=>n.getBoundingClientRect().height);
      const old=messages.firstElementChild,source=old.querySelector('.chat-main img');
      const seen=getComputedStyle(old).contentVisibility;
      style.textContent+='#aidebug-reading [data-chat-measured]{content-visibility:visible!important}';
      const full=root.scrollHeight;
      result.range={retained,full,observed,lateHeight:source?.getBoundingClientRect().height,seen};
      if(Math.abs(retained-full)>2){
       const changes=[];
       for(let i=0;i<sizes.length;i++){
        const n=messages.children[i],height=n.getBoundingClientRect().height;
        if(height!==sizes[i]){
         const s=getComputedStyle(n);
         changes.push({i,before:sizes[i],height,box:n.style.getPropertyValue('--chat-retained-size'),
          block:s.blockSize,padding:[s.paddingTop,s.paddingBottom],margin:[s.marginTop,s.marginBottom]});
        }
       }
       result.range.affected=changes.length;
       result.range.rows=changes.length>2?[changes[0],changes.at(-1)]:changes;
      }
      if(Math.abs(retained-full)>2||seen==='auto'||!source?.naturalHeight)throw Error('动态历史高度被裁掉 '+JSON.stringify(result.range));
      motion.close();column.close();root.remove();return result;
    },count);
    samples.push(sample);
   }
   const summary=samples.map(({count,peak,final,selection,row,replaced,paintMax,data})=>({count,peak,final,selection,row,replaced,paintMax,data}));
   assert(samples.every(s=>s.late&&s.peak<2&&s.final<2&&s.selection&&s.replaced===0),JSON.stringify(summary));
   assert(samples.every(s=>s.frameMedian<75),'连续追加出现成批长帧 '+JSON.stringify(samples.map(s=>[s.count,s.frameMedian])));
   return {samples};
 });
 // AI-CHECK: reading.portrait | motion | high
 await check('reading.portrait',async phase=>{
   phase('同一条消息改写正文和头像，切换工作与历史状态，检查内圈尺寸和实际运动');
   const out=await wire.evaluate(home,async()=>{
     const {setupChatColumn}=await import('./chat-column.mjs');
     const box=document.createElement('div');box.className='chat-messages';
     box.style.cssText='position:fixed;left:18px;top:92px;display:block;width:520px;padding:12px;z-index:980;background:#192538';
     document.body.append(box);
     const column=setupChatColumn(box,{getProfile:()=>({name:'样本'})});
     const id={name:'Eyra',role:'matrix',inner:'wave'},row={id:'focus-row',from:'assistant',identity:id,text:'等待检查'};
     const paint=()=>column.paint([row],{motion:false});
     const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     try{
       paint();await settle();
       const article=box.firstElementChild,ring=article.querySelector('.role-ring'),face=ring.querySelector('.role-face'),flow=ring.querySelector('.halo-flow');
       const sizes=[];
       for(const width of [40,108,62]){
         ring.style.cssText+=';position:relative!important;flex:none!important;display:block!important;width:'+width+'px!important;height:'+width+'px!important';
         await settle();
         const rect=flow.ownerSVGElement.getBoundingClientRect(),s=getComputedStyle(flow);
         const thickness=parseFloat(s.strokeWidth)*(s.vectorEffect==='none'?Math.min(rect.width,rect.height)/40:1);
         const at=s.transform,arc=s.strokeDasharray;
         await new Promise(r=>setTimeout(r,96));
         const style=getComputedStyle(flow);
         sizes.push({width,actual:rect.width,thickness,arc,turn:at!==style.transform,vector:s.vectorEffect,shown:flow.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})});
       }
       const keep=article.querySelector('.chat-text').firstChild;
       column.paint([structuredClone(row)],{motion:false});
       const stable=article.querySelector('.chat-text').firstChild===keep&&article.querySelector('.role-face')===face;
       row.text='检查完成';id.name='Vera';id.inner='orbit';paint();
       const synced=box.firstElementChild===article&&article.querySelector('.chat-text').textContent.includes('检查完成')
        &&article.querySelector('.chat-name').textContent.includes('Vera')&&ring.dataset.innerAnimation==='orbit'
        &&ring.querySelector('.role-face')!==face&&ring.querySelector('.halo-flow')===flow;
       row.live=false;paint();await settle();
       const rest=ring.dataset.haloLive==='false'&&!ring.getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect?.getTiming().iterations===Infinity);
       row.streaming=true;row.phase='tool';row.effect='terminal';paint();await settle();
       const working=ring.dataset.haloLive==='true'&&ring.dataset.state==='tool'&&ring.querySelectorAll('svg.halo').length===1&&!!ring.querySelector('.halo-tool[data-mark=terminal]');
       // Equal-length operation and label corrections are real changes even
       // when IPC reuses both the row and its metadata.
       row.stopRun={name:'Vera',generation:41,id:'a'};paint();
       const control=article.querySelector('.chat-stop-member');
       row.stopRun.name='Iris';row.stopRun.id='b';row.stopRun.generation=42;paint();
       const newer=article.querySelector('.chat-stop-member');
       const replaced=control&&!control.isConnected&&newer?.dataset.stopRun==='b'&&newer.dataset.generation==='42'&&newer.textContent.includes('Iris');
       row.streaming=false;row.live=true;delete row.stopRun;row.text='已经完成';paint();
       const done=box.firstElementChild===article&&!newer?.isConnected&&article.querySelector('.chat-text').textContent.includes(row.text)
         &&ring.dataset.haloLive==='true'&&ring.dataset.state==='idle';
       return {sizes,stable,synced,rest,working,replaced,done};
     }finally{column.close();box.remove();}
   });
   assert(out.stable&&out.synced&&out.rest&&out.working&&out.replaced&&out.done,JSON.stringify(out));
   assert(out.sizes.every(s=>s.shown&&s.turn&&s.vector==='none'&&Math.abs(s.width-s.actual)<1.5&&Math.abs(s.thickness-2.6)<.09),JSON.stringify(out.sizes));
   return out;
 });
 // AI-CHECK: reading.lifecycle | motion | high
 await check('reading.lifecycle',async phase=>{
   phase('附件移到正式行后保持焦点，键盘预览与同名引用各自对应，移除后不残留');
   const attachments=await require('./reading-attachments.cjs')({home,wire,picture});
   phase('选区暂停追尾，停用期间不重复观察，恢复时按运行号重新绑定');
   const lifecycle=await wire.evaluate(home,async()=>{
     const {createChatLayoutMotion,createChatReadingIntent}=await import('./chat-reading.mjs');
     const {setupChatColumn}=await import('./chat-column.mjs');
     const root=document.createElement('section'),messages=document.createElement('div');
     root.style.cssText='position:fixed;inset:15% 12%;overflow:auto;overflow-anchor:none;background:#181e27;color:white;z-index:1200';
     messages.className='chat-messages';root.append(messages);document.body.append(root);
     const column=setupChatColumn(messages,{getProfile:()=>({name:'样本'}),compact:true});
     const frame=()=>new Promise(r=>requestAnimationFrame(r));
     const selection=document.getSelection(),intent=createChatReadingIntent();
     const motion=createChatLayoutMotion(root,{following:()=>intent.following,returnToTail(){intent.reset();motion.follow({snap:true});}});
     const rows=Array.from({length:14},(_,n)=>({id:'s-'+n,text:'一段稳定的文字内容 '+n,from:'assistant',identity:{name:'Eyra'}}));
     const recent={id:'active',text:'准备收尾',streaming:true,runId:'run-left',from:'assistant',identity:{name:'Vera'}};
     const paint=()=>column.paint([...rows,recent],{motion:false});
     let pauses=0;
     root.addEventListener('aieyra:brief-reading',event=>{if(intent.input(event)){pauses++;motion.detach();}});
     try{
       paint();await frame();motion.follow({snap:true});
       const active=motion.liveRuns.get('run-left'),original=messages.children[12].querySelector('.chat-text');
       if(!active||!original)throw Error('阅读样本没有绑定');
       if(active.hasAttribute('data-signature')||active.hasAttribute('data-entry-identity'))throw Error('回执或成员明细重复写入 DOM');
       const range=document.createRange();range.selectNodeContents(original);selection.removeAllRanges();selection.addRange(range);
       const copy=selection.toString();await frame();await frame();
       if(!copy||pauses!==1||intent.following)throw Error('选区没有暂停追尾');
       const before=original.getBoundingClientRect().top;
       recent.text+='\n\n'+('追加进展。'.repeat(140));paint();motion.follow();await frame();await frame();
       const drift=Math.abs(before-original.getBoundingClientRect().top);
       if(drift>=2||selection.toString()!==copy)throw Error('选区在流式发送期间跳动 '+drift);
       if(motion.liveRuns.get('run-left')!==active)throw Error('原运行外框已被替换');
       const badge=root.nextElementSibling;
       if(!badge||badge.hidden||!badge.textContent.includes('1 条新进展'))throw Error('留在尾部选择文字时丢失进展');
       selection.removeAllRanges();badge.click();await frame();
       recent.runId='run-middle';paint();await frame();
       if(motion.liveRuns.size!==1||motion.liveRuns.get('run-middle')!==active)throw Error('复用外框后遗留旧运行');
       motion.suspend();recent.runId='run-next';paint();
       document.dispatchEvent(new Event('visibilitychange'));await frame();
       if(motion.liveRuns.size||motion.active||!badge.hidden)throw Error('隐藏的程序恢复了监听');
       motion.resume();motion.resume();await frame();
       if(motion.liveRuns.size!==1||motion.liveRuns.get('run-next')!==active)throw Error('恢复后未按当前运行重新绑定');
       recent.streaming=false;paint();await frame();
       if(motion.liveRuns.size!==0)throw Error('结束后仍保留运行行');
       return {pauses,drift,selection:true,reused:true,resumed:true,finished:true};
     }finally{selection.removeAllRanges();motion.close();column.close();root.remove();}
   });
   phase('历史行按键聚焦，切换光圈后仍能在同一行回到工作态');
   const history=await wire.evaluate(home,require('./reading-history.cjs'));
   const scales=await require('./reading-scales.cjs')(home,phase);
   return {...lifecycle,attachments,history,scales};
 });
};
