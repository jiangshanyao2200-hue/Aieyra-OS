// AI-CHAIN: workspace.artist -> workspace.receipt | Keep the reading position and the original buttons across unrelated redraws.
import {button,el} from './elements.mjs';
import {underway} from './scene.mjs';
import {setupChatColumn} from '../../Client/Desktop/ui/chat-column.mjs';
import {createWorkDisclosure} from '../../Client/Desktop/ui/brief-projection.mjs';
import {haloReceipt,toolHaloEffect} from '../../Client/Desktop/ui/model.mjs';

const pageSize=24;
const limit=3*pageSize;
// A jump to a very old pending result must not mount every subsequent
// receipt. Keep two overlapping pages on either side of a page turn.
export function receiptWindow(jobs,firstId,older=false,newer=false){
  const at=firstId?jobs.findIndex(j=>j.id===firstId):-1;
  const edge=jobs.length-pageSize;
  const from=at<0?edge:Math.min(at,edge);
  const start=Math.max(0,Math.min(edge,from+(newer?pageSize:older?-pageSize:0)));
  const visible=jobs.slice(start,start+limit);
  return {start,visible,later:jobs.length-start-visible.length};
}

export function irisToolHalo(operation){
  if(!operation)return {};
  const tool=operation.tool==='image_gen'&&!operation.presentation?
    {...operation,presentation:{kind:'editor'}}:operation;
  return {effect:toolHaloEffect(tool),recent:haloReceipt(tool)};
}

// Keep one speaker across thinking, tool admission and the final receipt.
// A later review is its own reply, without a second copy of the request.
const messageId=(job,record)=>job.notice?job.id:record.turnId||job.id;
export function receiptEntries(jobs,records,identity){
  const entries=[],requests=new Map();
  for(const job of jobs){
    const record=records.get(job.id),key=messageId(job,record);
    if(!job.notice&&(!record.batch||requests.get(record.batch)!==record.prompt)){
      entries.push({id:'user-'+key,from:'user',text:record.prompt});
      if(record.batch)requests.set(record.batch,record.prompt);
    }
    const thinking=job.state==='thinking',drawing=job.state==='drawing';
    const live=!job.recordUnavailable&&(thinking||drawing||underway(job));
    const phase=!live?'idle':thinking?'thinking':job.state==='cancelling'?'waiting':'tool';
    const text=record.answer||'';
    const entry={id:'iris-'+key,from:'assistant',role:'conversation',identity,text,
      response:true,live,streaming:live,haloState:phase};
    if(live){
      const status=thinking?'思考中':drawing&&!record.operation?'准备绘图中':'';
      entry.phase=phase;
      entry.work={key,phase,status,text};
      if(!thinking)Object.assign(entry,irisToolHalo(record.operation));
    }
    entries.push(entry);
  }
  return entries;
}

export function mountReceiptLog(renderItem,saved,getProfile,identity,workReaders={}){
  const root=el('div','ws-thread'),log=el('div','ws-log'),cache=new Map();
  const disclosures=new Map();
  function discardBrief(id){
    const item=disclosures.get(id);
    if(item){item.view.close();item.host.remove();disclosures.delete(id);}
  }
  function showBrief(id,record,expanded){
    const {operation,actions}=record;
    const entry={text:operation.brief,operation};
    let item=disclosures.get(id);
    if(!item){
      const host=el('div','ws-brief');
      item={host,view:createWorkDisclosure(host,entry,{...workReaders,getProfile})};
      disclosures.set(id,item);
    }
    if(item.host.nextElementSibling!==actions)actions.before(item.host);
    if(item.operation!==operation){
      item.view.update(entry);
      item.operation=operation;
    }
    // Repaints and elapsed-time updates must respect a reader's own toggle.
    if(item.expanded!==expanded){item.expanded=expanded;item.view.expand(expanded);}
  }
  const messages=el('div','program-messages shared-chat-messages');
  const column=setupChatColumn(messages,{getProfile});
  log.append(messages);
  log.dataset.scrollOwner='';log.setAttribute('aria-label','与 Iris 的对话记录');log.setAttribute('role','log');
  log.setAttribute('aria-live','off');
  let first=saved?.first,last=saved?.last,initial=saved,scene,later=0;
  const latest=button('回到最新 ↓',()=>{
    first=undefined;initial={bottom:true};update(scene);
  },'ws-latest ws-glass');
  latest.hidden=!saved?.unread;
  const earlier=button('查看更早的记录',()=>update(scene,true),'ws-earlier');
  const following=button('查看后续记录',()=>update(scene,false,true),'ws-earlier ws-following');
  root.append(log,latest);
  const atBottom=()=>!later&&log.scrollHeight-log.clientHeight-log.scrollTop<25;
  // The transcript can reflow while the user drags the splitter or writes
  // another line. Remember a receipt and its local offset, never a screen
  // position that depends on the current canvas zoom.
  let pin=initial||{bottom:true},width=0,height=0;
  const resize=new ResizeObserver(()=>{
    if(!log.clientWidth||!log.clientHeight||!scene)return;
    width=log.clientWidth;height=log.clientHeight;
    restore(pin);
  });
  resize.observe(log);resize.observe(messages);
  messages.addEventListener('aieyra:brief-reading',()=>{pin=capture(true);});
  log.addEventListener('scroll',()=>{
    if(!latest.hidden&&atBottom())latest.hidden=true;
    if(width===log.clientWidth&&height===log.clientHeight)pin=capture();
  },{passive:true});
  function capture(force=false){
    if(!force&&atBottom())return {bottom:true};
    const top=log.scrollTop;
    for(const node of messages.children){
      if(node.dataset.job&&node.offsetTop+node.offsetHeight>top)
        return {id:node.dataset.job,y:node.offsetTop-top,top};
    }
    return {top};
  }
  function restore(reading){
    const anchor=cache.get(reading.id)?.node;
    log.scrollTop=reading.bottom?log.scrollHeight:anchor?anchor.offsetTop-reading.y:reading.top||0;
    pin=reading;
    if(reading.bottom||atBottom())latest.hidden=true;
  }
  function update(s,older=false,newer=false){
    scene=s;
    const mounting=!!initial;
    const reflow=width!==log.clientWidth||height!==log.clientHeight;
    const reading=initial||(reflow&&!older&&!newer?pin:capture(older||newer));initial=null;
    if(!reading.bottom&&!first&&reading.id)first=log.querySelector('[data-job]')?.dataset.job||reading.id;
    if(reading.bottom&&first&&s.jobs.length-s.jobs.findIndex(j=>j.id===first)>limit)first=undefined;
    const page=receiptWindow(s.jobs,first,older,newer);
    const {start,visible}=page;
    later=page.later;
    if(older||newer)first=visible[0]?.id;
    const current=s.jobs.at(-1)?.id;
    const cards=new Map(s.placements.map(p=>[p.placementId,p]));
    const kept=new Set(),tools=new Set();
    let newestTool;
    let changed=false;
    for(const job of visible){
      const place=s.placed?.[job.id],p=cards.get(place?.placementId);
      const turn=job.dialogue?job:s.irisTurns?.find(t=>t.orderId===job.id);
      const key=[place?.versionId,place?.placementId,p?.serial,p?.activeVersionId,s.ignored?.[job.id],
        job.state,job.reply,job.brief,turn?.review?.at,turn?.automatic,!!turn?.character,
        job.output?.file,job.error,job.model?.model_id,job.recordUnavailable].join('/');
      let record=cache.get(job.id);
      if(!record||record.job!==job||record.p!==p||record.key!==key||record.turn!==turn||record.userReference!==turn?.userReference){
        if(record?.job!==job)changed=true;
        record={...renderItem(job,place,p),p,key,job,turn,userReference:turn?.userReference};cache.set(job.id,record);
      }
      if(record.operation){
        newestTool=messageId(job,record);
        tools.add(newestTool);
      }
      kept.add(job.id);
    }
    for(const id of cache.keys())if(!kept.has(id))cache.delete(id);
    for(const id of disclosures.keys())if(!tools.has(id))discardBrief(id);
    column.paint(receiptEntries(visible,cache,identity()),{motion:!mounting&&!older&&!newer});
    const nodes=new Map([...messages.children].map(n=>[n.dataset.id,n]));
    for(const job of visible){
      const record=cache.get(job.id),key=messageId(job,record);
      const user=nodes.get('user-'+key),reply=nodes.get('iris-'+key);
      if(!reply)continue;
      record.node=reply;
      reply.classList.add('ws-receipt');reply.dataset.job=job.id;
      reply.dataset.state=job.recordUnavailable?'unreadable':job.state;
      reply.querySelector('.chat-text').classList.add('ws-answer');
      const attach=(parent,node)=>{
        const main=parent.querySelector('.chat-main');
        if(node?.parentElement!==main){
          main.querySelector(':scope > [data-iris-extra]')?.remove();
          if(node){node.dataset.irisExtra='';main.append(node);}
        }
      };
      // A batch has one user row with its original selection. Later tools
      // own their receipts and never acquire another set of @ links.
      if(user)attach(user,record.refs);
      if(!job.notice||record.operation){
        attach(reply,record.actions);
        if(record.operation)showBrief(key,record,key===newestTool&&underway(job));
      }
    }
    if(start){if(!earlier.isConnected)log.prepend(earlier);}else earlier.remove();
    if(later){
      following.textContent='查看后续记录（'+later+'）';
      if(!following.isConnected)log.append(following);
    }else following.remove();
    if(later||!reading.bottom&&!older&&!newer&&last&&(last!==current||changed&&!mounting))latest.hidden=false;
    last=current;
    restore(reading);
    if(older)log.scrollTop=Math.max(0,log.scrollTop-log.clientHeight*.7);
    if(newer)log.scrollTop+=log.clientHeight*.7;
    if(older||newer)pin=capture();
  }
  function reveal(id){
    if(!scene||!scene.jobs.some(job=>job.id===id))return;
    if(!cache.has(id)){first=id;initial={top:0};update(scene);}
    const row=cache.get(id)?.node;
    if(!row)return;
    log.scrollTop=Math.max(0,row.offsetTop-8);
    pin=capture();
    row.querySelector('button')?.focus({preventScroll:true});
    if(!atBottom())latest.hidden=false;
  }
  return {root,update,reveal,item:id=>cache.get(id)?.node,
    suspend(){
      resize.disconnect();
      const saved={...capture(),first:first||log.querySelector('[data-job]')?.dataset.job,last,unread:!latest.hidden};
      for(const id of disclosures.keys())discardBrief(id);
      column.close();cache.clear();return saved;
    }};
}
