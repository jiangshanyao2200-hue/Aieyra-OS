// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: createDraftReview; createSharedDraftPersistence
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/shared-draft.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// The on-disk outbox was committed before dispatch. An entry absent from the
// newer record may already have been acknowledged. Never union the two lists.
function createDraftReview(local,saved,base){
 const same=(a,b)=>a.session_id===b.session_id&&a.request_id===b.request_id;
 const localEntries=local.outbox||[],stored=saved.draft.outbox||[];
 const summary=(d,other,only)=>({
  text:d.value,
  attachments:(d.attachments||[]).map(a=>a.name),
  references:(d.context?.references||[]).map(r=>r.title||r.id),
  pending:(d.outbox||[]).map(e=>{
   const where=other.some(b=>same(e,b))?'两边都有':only;
   const text=e.text?.trim()||e.attachments?.[0]?.name||e.context?.references?.[0]?.title||'消息';
   return where+' · '+(text.length>80?text.slice(0,79)+'…':text);
  })
 });
 // A newly staged local request must finish dispatch/cleanup before review.
 const unknown=localEntries.some(e=>!stored.some(b=>same(e,b))&&!base.outbox?.some(b=>same(e,b)));
 const view={id:crypto.randomUUID(),local:summary(local,stored,'仅本窗'),saved:summary(saved.draft,localEntries,'仅已存稿'),
  blocked:unknown?'本窗仍有未核实的待发消息，请先核对发送结果。':''};
 return {view,revision:saved.revision,local};
}

// Two views of a program share the existing host composer store. A save carries
// the version the editor read; a stale editor keeps its text instead of winning.
/** @param {(p:{revision:string,draft:any,write_id?:string}|{confirm_write:string})=>Promise<any>} save
 * @param {{onError?:(error:Error)=>void,onReview?:()=>void,delay?:number}} options */
export function createSharedDraftPersistence(save,{onError=()=>{},onReview=()=>{},delay=250}={}){
 let revision='',pending=null,timer=null,tail=Promise.resolve(),queued=0,edit=0,last='',conflicted=false;
 // If the reply was lost, do not advance to another window's revision.
 // This read-only check can itself be retried before the next local edit.
 let uncertain=null,generation=-1,review=null;
 const stale=value=>Number.isSafeInteger(value.draftGeneration)&&value.draftGeneration<generation;
 const remember=(value,body)=>{
  if(Number.isSafeInteger(value.draftGeneration))generation=value.draftGeneration;
  revision=value.revision;last=body;conflicted=false;review=null;
 };
 const confirm=async()=>{
  if(!uncertain)return false;
  const proof=await save({confirm_write:uncertain.id});
  if(proof?.ok!==true||typeof proof.confirmed!=='boolean')throw Error('草稿写入状态未确认。');
  if(proof.confirmed){
   if(!proof.revision)throw Error('缺少草稿版本。');
   remember(proof,uncertain.body);
  }
  uncertain=null;return proof.confirmed;
 };
 const flush=()=>{
  clearTimeout(timer);timer=null;
  if(!pending)return tail;
  const draft=pending,version=edit;pending=null;queued++;
  const result=tail.catch(()=>{}).then(async()=>{
   try{
    const body=JSON.stringify(draft);
    if(uncertain&&await confirm()&&body===last)return;
    const write_id=generation>=0?crypto.randomUUID():undefined;
    let value;
    try{
     value=await save({revision,draft,write_id});
     if(!value?.revision&&value?.ok!==false)throw Error('缺少草稿保存回执。');
    }catch(error){
     if(write_id&&!error?.conflict){
      uncertain={id:write_id,body};
      if(await confirm().catch(()=>false))return;
     }
     throw error;
    }
    if(value.ok===false)throw Object.assign(Error(value.error||'草稿保存失败'),{conflict:!!value.conflict,revision:value.revision,draft:value.draft});
    remember(value,body);
   }catch(error){
    if(error?.conflict){
     conflicted=true;
     if(version===edit&&error.revision&&error.draft)review=createDraftReview(draft,error,JSON.parse(last||'{}'));
    }
    if(!pending&&version===edit)pending=draft;
    throw error;
   }
   finally{queued--;if(review&&!queued)onReview();}
  });tail=result;return result;
 };
 return {
  initialize(value){remember(value,JSON.stringify(value.draft));},
  accept(value){
   if(queued||pending||stale(value))return false;
   const changed=revision!==value.revision;
   remember(value,changed?JSON.stringify(value.draft):last);
   return changed;
  },
  adopt(value){
   if(queued||!value?.revision||stale(value))return false;
   clearTimeout(timer);timer=null;pending=null;uncertain=null;tail=Promise.resolve();
   remember(value,JSON.stringify(value.draft));return true;
  },
  schedule(draft){if(JSON.stringify(draft)===last&&!pending&&!queued)return;review=null;pending=structuredClone(draft);edit++;clearTimeout(timer);timer=setTimeout(()=>void flush().catch(onError),delay);},
  flush,async drain(){for(;;){const p=flush();await p;if(!pending&&tail===p)return;}},
  get review(){return queued?null:review;},
  refreshReview(current,value){
   if(!current||current!==review||queued||!pending||!value?.revision||!value.draft||stale(value))return false;
   review=createDraftReview(pending,value,JSON.parse(last||'{}'));
   return true;
  },
  get busy(){return queued>0||!!pending;},
  get conflicted(){return conflicted;},
 };
}
