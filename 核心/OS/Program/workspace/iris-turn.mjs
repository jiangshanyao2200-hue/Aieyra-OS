// AI-CHAIN: workspace.artist -> workspace.receipt | Each smart turn has its own visible message and at most one durable image order.
import {irisWorkflowFor,characterRequest,drawingContext,checkRefs,refsOf,refKey,drawingRun} from './image-workflow.mjs';
import {duplicateOrder} from './studio-status.mjs';
import {reserveNumber} from './address.mjs';
import {runCanvas} from './canvas-tools.mjs';
import {uid,underway,drawingFrame,resultPoint,visibleJob} from './scene.mjs';

// Only the original, foreground admission may reveal a new reservation.
// A later status response must not follow the user across a pan or project.
export function revealReservation(ctx,orderId,start){
  const job=start&&ctx.scene.jobs.find(row=>row.id===orderId);
  if(!job||ctx.suspended||ctx.busy||ctx.camera.moving||ctx.camera.state!==start||
      !ctx.active()||!ctx.artist.chat||ctx.artist.moving||ctx.gallery?.moving||ctx.viewer?.visible||
      (job.reference&&!job.independent)||!underway(job)||!visibleJob(ctx.scene,job)||
      ctx.scene.placed?.[orderId]||ctx.scene.drawingPositions?.[orderId])return;
  const p=resultPoint(ctx.scene,job);
  if(!p)return;
  const {width,height}=drawingFrame(job.size);
  const {left,right}=ctx.artist.canvasArea(),bottom=ctx.viewport.clientHeight-66;
  if(right-left<64||bottom<48)return;
  const scale=Math.max(.25,Math.min(start.scale,(right-left-32)/width,(bottom-16)/height));
  const aim={x:p.x+width/2,y:p.y+height/2},x=start.x+aim.x*start.scale,y=start.y+aim.y*start.scale;
  const halfW=width*scale/2,halfH=height*scale/2;
  const ax=Math.max(left+16+halfW,Math.min(right-16-halfW,x));
  const ay=Math.max(16+halfH,Math.min(bottom-halfH,y));
  if(scale!==start.scale||Math.abs(x-ax)>.01||Math.abs(y-ay)>.01)ctx.center(aim,{anchor:{x:ax,y:ay},scale});
}

export const manual=s=>s?.irisMode==='manual';
export const irisModelName=(s,models)=>s.irisModel?
  models.find(m=>m.id===s.irisModel)?.name||models.find(m=>m.id===s.irisModel)?.model||'原模型不可用':'跟随联系人模型';

// Keep order receipts and dialogue in one chronological log. The prompt sent to
// the image engine is never substituted for the user's original message.
export function irisTimeline(s){
  if(!s.irisTurns?.length)return s;
  const jobs=new Set(s.jobs.map(j=>j.id));
  const conversations=s.irisTurns.filter(t=>!jobs.has(t.orderId));
  for(const t of s.irisTurns){
    if(!t.review?.text||!jobs.has(t.orderId)||t.review.state==='unavailable')continue;
    conversations.push({id:'review-'+t.id,dialogue:true,notice:true,started:t.review.at,state:'reviewed',reply:t.review.text});
  }
  conversations.sort((a,b)=>a.started-b.started);
  if(!conversations.length)return s;
  const rows=[],orders=s.jobs;
  let i=0;
  for(const turn of conversations){
    while(i<orders.length&&orders[i].started<=turn.started)rows.push(orders[i++]);
    rows.push(turn);
  }
  return {jobs:rows.concat(orders.slice(i)),irisTurns:s.irisTurns,placed:s.placed,placements:s.placements,ignored:s.ignored};
}

export function createIrisTurns(ctx,selectImageModel){
  let active,queue,epoch=0,checking=Promise.resolve();
  const watchers=new Map();
  function watch(scene,turn,run){
    const id=turn.orderId,key=scene.projectId+'/'+id;
    return new Promise(resolve=>{
      const finish=()=>{
        clearTimeout(timer);watchers.delete(key);
        if(run)run.wake=null;
        const j=scene.jobs.find(j=>j.id===id);
        resolve(ctx.scene===scene&&j?.state==='completed'&&j.output&&scene.placed[id]?turn:null);
      };
      const receive=()=>{
        const j=scene.jobs.find(j=>j.id===id);
        if(ctx.scene!==scene||run?.stopped||j&&!underway(j))finish();
      };
      const timer=setTimeout(finish,15*60*1000);
      timer.unref?.();
      watchers.set(key,{receive,finish});
      if(run)run.wake=finish;
      receive();
    });
  }
  // Reviews are ordered independently of chat. A late answer belongs to the
  // result that triggered it and never writes through the current selection.
  function inspect(scene,items){
    const ticket=epoch;
    const turns=items.filter(Boolean);
    if(!turns.length)return;
    const last=turns.at(-1);
    const live=()=>ctx.scene===scene&&epoch===ticket&&scene.irisTurns.includes(last);
    const run=async()=>{
      if(!live())return;
      let review;
      const label=turns.length>1?turns.length+' 张图':'图片';
      try{
        await ctx.flush();
        if(!live())return;
        const result=await ctx.request('iris_review',{ids:turns.map(t=>t.id)});
        if(result?.unavailable==='vision'||result?.unavailable==='tool'){
          const reason=result.unavailable==='vision'?'当前对话模型不支持看图':'看图工具已关闭';
          review={at:Date.now(),state:'unavailable',text:label+'已放到画布。'+reason+'，未自动核对画面。'};
        }else{
          if(!result?.text||result.addresses?.length!==turns.length)throw Error('incomplete');
          review={at:Date.now(),state:result.delivery?'delivered':'seen',text:result.text};
        }
      }catch{
        review={at:Date.now(),state:'unavailable',text:label+'已放到画布，本次未能完成看图核对。'};
      }
      if(!live())return;
      last.review=review;ctx.mark();ctx.redraw();
      await ctx.flush();
    };
    checking=checking.then(run,run).catch(()=>{if(live())ctx.tell('看图记录尚未保存');});
  }
  function notify(job){
    // The board commits the placement immediately after acknowledgement.
    queueMicrotask(()=>watchers.get(job.projectId+'/'+job.id)?.receive());
  }
  function cancelQueue(){
    const q=queue;
    if(!q)return;
    q.stopped=true;
    q.wake?.();
    const job=q.scene.jobs.find(j=>j.id===q.job);
    if(job&&underway(job))ctx.request('cancel',{id:job.id,projectId:q.scene.projectId}).then(result=>{
      if(result?.id)ctx.receive({projectId:q.scene.projectId,job:result});
    }).catch(()=>ctx.tell('已停止后续任务，请在对话记录中核对当前订单'));
  }
  function update(token,delta){
    const s=token.scene;
    if(ctx.scene!==s||s.irisTurns?.at(-1)?.id!==token.id||active!==token)return false;
    s.irisTurns[s.irisTurns.length-1]={...s.irisTurns.at(-1),...delta};
    ctx.mark();ctx.redraw();return true;
  }
  function recover(s){
    const last=s.irisTurns?.at(-1);
    if(!last||last.id===active?.id||!['thinking','drawing'].includes(last.state)||s.jobs.some(j=>j.id===last.orderId))return;
    s.irisTurns[s.irisTurns.length-1]={...last,state:'interrupted',reply:'上次对话中断了。消息已保留，没有自动重发。'};
    ctx.mark();
  }
  function stop(){
    const token=active;
    if(queue&&!token?.foreground&&!queue.stopped)cancelQueue();
    if(!token||token.drawing)return;
    token.cancelled=true;
    update(token,{state:'stopped',reply:'已停止回复。'});
    active=null;token.release();
    ctx.redraw();
    ctx.request('iris_stop',{projectId:token.scene.projectId,id:token.id}).catch(()=>{});
  }
  async function send(prompt,clear){
    const scene=ctx.scene;
    if(!scene||!prompt.trim()||manual(scene)||ctx.busy)return;
    if(queue&&/^(?:请)?(?:停|停止|暂停|取消|别再画了|不要再画了|stop)(?:一下|后续|所有|全部|这批|持续|连续|批量|生成|生图|画图|出图|任务|图片|了|吧|[。！!\s])*$/i.test(prompt.trim())){
      stopRun();clear();return;
    }
    if(active)return;
    const mode=irisWorkflowFor(prompt),plan=mode==='compose'&&!characterRequest(prompt)?drawingRun(prompt):null;
    const group=mode==='batch'||!!plan;
    if(group&&queue)throw Error('已有一批正在生成。可以继续对话或单独出图。');
    scene.irisWorkflow=mode;
    const {choice:auto,follow}=drawingContext(scene,prompt);
    if(auto?.missing)throw Error(auto.reason+'，请确认当前画布上的目标');
    const refs=refsOf(scene.reference||auto?.reference);
    checkRefs(scene,refs);
    const targets=mode==='batch'?refs:[refs[0]];
    if(targets.some(ref=>duplicateOrder(scene,prompt.trim(),ref)))throw Error('原任务尚未确认结束，请先查询原任务。');
    if(!group){
      const turn=await single(prompt,clear,null,auto?.reference,auto,follow?.baseTurn);
      if(turn?.state==='ordered')void watch(scene,turn).then(t=>inspect(scene,[t]));
      return turn;
    }
    if(!plan&&(refs.length<2||refs.length>8))throw Error('请明确要逐张处理的 2 到 8 张图片，或选中图片容器再告诉 Iris');
    if(!plan&&new Set(refs.map(r=>r.artifactId)).size!==refs.length)throw Error('逐张处理请为每件作品只选一个版本');
    if(plan&&refs.length)throw Error('批量新建请先移除参考图。逐张改图请直接说明要处理哪些作品。');
    const total=plan?plan.total:refs.length;
    const q=queue={scene,id:uid('flow'),total,done:0,stopped:false};
    const binding=()=>JSON.stringify([refsOf(scene.reference).map(refKey),scene.model,scene.irisModel,scene.irisParams]);
    const original=binding();
    let review=[];
    try{
      for(let index=0;!total||index<total;index++){
        // Yield to any user message. An admitted order never owns the composer.
        while(active&&!q.stopped&&ctx.scene===scene)await active.free;
        if(q.stopped||ctx.scene!==scene||ctx.busy||manual(scene)||original!==binding())break;
        scene.irisWorkflow=mode;
        if(!plan)checkRefs(scene,[refs[index]]);
        const batch={id:q.id,index,total,...(plan?{generate:true}:{})};
        const row=await single(prompt,index?()=>{}:clear,batch,refs[index],auto);
        if(!row?.orderId||row.state!=='ordered')break;
        q.job=row.orderId;
        if(q.stopped){cancelQueue();break;}
        const done=await watch(scene,row,q);
        if(!done)break;
        q.done++;q.job=null;
        review.push(done);
        if(!total||review.length===8){inspect(scene,review);review=[];}
        await ctx.flush();
        if(!q.stopped&&(!total||index+1<total))await new Promise(resolve=>{
          const timer=setTimeout(resolve,total?70:450);
          q.wake=()=>{clearTimeout(timer);resolve();};
        });
      }
    }finally{
      if(queue===q)queue=null;
      if(ctx.scene===scene){
        if(review.length)inspect(scene,review);
        ctx.redraw();ctx.tell((total&&q.done===total?'批量完成':'已停止后续生成')+' · 已放置 '+q.done+(total?' / '+total:'')+' 张');
      }
    }
  }
  function stopRun(){
    if(!queue)return;
    cancelQueue();
    if(active?.batch&&!active.drawing)stop();
    ctx.redraw();
  }
  async function single(prompt,clear,batch,source,auto,baseTurn){
    const scene=ctx.scene;
    const id=uid('iris'),token=active={id,scene,batch,foreground:!batch};
    token.free=new Promise(resolve=>{token.release=resolve;});
    const start=!batch&&!ctx.suspended&&!ctx.camera?.moving&&ctx.artist?.chat&&ctx.camera?.state;
    let ref=source||scene.reference;
    const turn={id,dialogue:true,started:Date.now(),state:'thinking',prompt,
      workflow:scene.irisWorkflow||'compose',batch,automatic:auto?.reason,baseTurn,
      userReference:scene.reference?structuredClone(scene.reference):null,reference:ref?structuredClone(ref):null};
    (scene.irisTurns??=[]).push(turn);
    const live=()=>active===token&&!token.cancelled&&ctx.scene===scene&&!manual(scene);
    ctx.mark();ctx.redraw();
    try{
      await ctx.flush();
      if(!live())return;
      clear();
      const imageBefore=JSON.stringify(scene.model);
      let result=await ctx.request('iris_turn',{id});
      if(!live())return;
      if(result.tool==='iris_character'&&result.draw){
        const model=JSON.stringify([scene.model,scene.irisModel,scene.irisParams]);
        const current=()=>live()&&!scene.reference&&!ctx.busy&&model===JSON.stringify([scene.model,scene.irisModel,scene.irisParams]);
        if(!current())throw Error('当前画布已有引用或正在变化，未取用角色');
        const refs=await ctx.library.pick(result.character,current,true);
        if(!current())throw Error('本轮画布或模型已变化，未提交绘图');
        ref=checkRefs(scene,refs);
        if(!ref||!update(token,{reference:ref,character:result.character}))throw Error('未取得角色样图');
        await ctx.flush();
        if(!current())throw Error('本轮画布或模型已变化，未提交绘图');
        result=await ctx.request('iris_turn',{id});
        if(!live())return;
        if(result.tool!=='iris_image')throw Error('已取出角色样图，尚未提交绘图');
      }
      if(!result.tool){
        if(!result.text?.trim())throw Error('没有收到 Iris 的回复');
        update(token,{state:'answered',reply:result.status?'':result.text,...(result.status?{status:result.status}:{})});return;
      }
      if(ctx.busy)throw Error('画布正在变化，本次未操作');
      if(result.tool==='iris_model'){
        if(!selectImageModel||imageBefore!==JSON.stringify(scene.model))throw Error('当前生图模型已变化，本次未切换');
        selectImageModel(result.binding);
        update(token,{state:'answered',tool:result.tool,reply:result.brief,status:'生图模型已切换 · '+result.binding.model_id});
        return;
      }
      if(result.tool==='iris_image'){
        if(result.orderId!=='canvas-'+id.slice(5))throw Error('绘图回执与这条消息不符');
        if(!scene.placed?.[result.orderId])reserveNumber(scene,result.orderId,result.independent?null:ref);
        token.drawing=true;
        update(token,{state:'drawing',orderId:result.orderId,brief:result.brief,tool:'iris_image'});
        await ctx.flush();
        if(!live()||ctx.busy)throw Error('画布已切换，本次未提交');
        const point=ctx.artist.firstSlot(drawingFrame(result.size));
        let job,admitted=false;
        try{job=await ctx.request('iris_submit',{id,point});admitted=true;}
        catch(error){
          // Losing the transport after admission never authorizes a second order.
          try{job=await ctx.request('status',{id:result.orderId,projectId:scene.projectId});}
          catch{throw error;}
        }
        if(!job||job.projectId!==scene.projectId||job.id!==result.orderId)throw Error('请核对原画布的绘图记录');
        ctx.receive({projectId:scene.projectId,job});
        if(admitted&&live())revealReservation(ctx,job.id,start);
        const updated=update(token,{state:'ordered',reply:job.output?'已完成绘图。':'已提交绘图，结果以原回执为准。'});
        return updated?scene.irisTurns.at(-1):undefined;
      }
      if(!['iris_canvas','iris_character'].includes(result.tool))throw Error('Iris 没有这项操作权限');
      const reply=result.tool==='iris_character'?await ctx.library.pick(result.character,live):await runCanvas(ctx,result);
      if(live())update(token,{state:'answered',reply,tool:'画布操作'});
    }catch(error){
      if(live())update(token,{state:'failed',reply:error.message||'本次请求未完成'});
    }finally{
      token.release();
      if(active===token){
        active=null;
        if(scene===ctx.scene){ctx.redraw();try{await ctx.flush();}catch{}}
      }
    }
  }
  return {send,recover,stop,stopRun,notify,get busy(){return !!active;},get thinking(){return !!active&&!active.drawing;},
    get progress(){return queue&&!queue.stopped?{done:queue.done,total:queue.total}:null;},
    reset(){
      epoch++;cancelQueue();
      if(active&&!active.drawing)stop();
      for(const w of watchers.values())w.finish();
      active=null;queue=null;checking=Promise.resolve();
    }};
}
