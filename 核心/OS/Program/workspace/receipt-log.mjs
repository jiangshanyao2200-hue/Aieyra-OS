// AI-CHAIN: workspace.artist -> workspace.receipt | Keep the reading position and the original buttons across unrelated redraws.
import {button,el} from './elements.mjs';
import {setupChatColumn} from '../../Client/Desktop/ui/chat-column.mjs';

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

export function mountReceiptLog(renderItem,saved,getProfile,identity){
  const root=el('div','ws-thread'),log=el('div','ws-log'),cache=new Map();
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
  resize.observe(log);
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
    const entries=[],kept=new Set(),requests=new Map(),who=identity();
    let changed=false;
    for(const job of visible){
      const place=s.placed[job.id],p=cards.get(place?.placementId);
      const key=[place?.versionId,place?.placementId,p?.serial,p?.activeVersionId,s.ignored?.[job.id],job.state,job.reply].join('/');
      let record=cache.get(job.id);
      if(!record||record.job!==job||record.p!==p||record.key!==key){
        if(record?.job!==job)changed=true;
        record={...renderItem(job,place,p),p,key,job};cache.set(job.id,record);
      }
      // Let the desktop column own identity, message bodies, Markdown,
      // expansion, live effects, and theme updates just as for other agents.
      const state=job.state,thinking=state==='thinking'||state==='drawing',drawing=state==='running'||state==='submitting';
      // A batch is one request with independent receipts, even when chat
      // arrives in between. Keep context on a page that starts mid-batch.
      if(!job.notice&&(!record.batch||requests.get(record.batch)!==record.prompt)){
        entries.push({id:'user-'+job.id,from:'user',text:record.prompt});
        if(record.batch)requests.set(record.batch,record.prompt);
      }
      entries.push({id:'iris-'+job.id,from:'assistant',role:'conversation',identity:who,text:record.answer,
          haloState:thinking?'thinking':drawing?'tool':'idle',live:thinking||drawing,streaming:thinking});
      kept.add(job.id);
    }
    for(const id of cache.keys())if(!kept.has(id))cache.delete(id);
    column.paint(entries,{motion:!mounting&&!older&&!newer});
    const nodes=new Map([...messages.children].map(n=>[n.dataset.id,n]));
    for(const job of visible){
      const record=cache.get(job.id),user=nodes.get('user-'+job.id),reply=nodes.get('iris-'+job.id);
      if(!reply)continue;
      record.node=reply;
      reply.classList.add('ws-receipt');reply.dataset.job=job.id;
      reply.dataset.state=job.recordUnavailable?'unreadable':job.state;
      reply.querySelector('.chat-text').classList.add('ws-answer');
      const attach=(parent,node)=>{
        const main=parent.querySelector('.chat-main');
        if(node.parentElement!==main){
          main.querySelector('[data-iris-extra]')?.remove();
          node.dataset.irisExtra='';main.append(node);
        }
      };
      if(user)attach(user,record.refs);
      if(!job.notice){
        if(!user&&record.refs.childElementCount&&record.refs.parentElement!==record.actions)record.actions.prepend(record.refs);
        attach(reply,record.actions);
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
      column.close();cache.clear();return saved;
    }};
}
