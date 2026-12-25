// AI-CHAIN: eyra.send -> core.rpc | Vera follows the current Home session only. | partners | partners.scope
import {loadPartner,isWorking,partnerFrame,dispatchPartners,validateStop} from './partner-chat.mjs';
export function createHomeTeam({api,snapshot,profile,changed,check,active,fail,avatar}){
 let key='',owner='',current=null,request=null,signature='',due=0,lastFailure='',leaderMark='';
 const call=async p=>check(await api.conversation(p));
 const scope=()=>({home_session:owner});
 function frame(){
   const next=snapshot(),primary=next?.roles?.find(a=>a.role==='matrix');
   return next?.session_id===owner?partnerFrame(primary,profile().eyraName||'Eyra',current):null;
 }
 function observe(force=false){
   const next=snapshot();
   if(!next?.session_id||!next.ready||!api.conversation)return;
   const id=next.core_epoch+'|'+next.session_id;
   if(key!==id){key=id;owner=next.session_id;due=0;current=request=null;signature='';}
   const leader=next.roles?.find(a=>a.role==='matrix');
   const mark=[leader?.id,leader?.generation,leader?.state,next.messages?.at(-1)?.id].join('/');
   if(request)return request;
   if(!force&&(!active()||leaderMark===mark&&performance.now()<due))return;
   leaderMark=mark;
   const ticket=loadPartner(call,'workstation',scope(),current,profile(),avatar,false).then(peer=>{
    if(key!==id||!active()&&!force)return;
    current=peer;
    lastFailure='';
    due=performance.now()+(isWorking(peer?.agent)?240:isWorking(leader)?850:15000);
    const revision=JSON.stringify([peer?.agent.id,peer?.agent.state,peer?.agent.generation,peer?.snap.live?.revision,peer?.snap.activity?.cursor,peer?.rows.map(r=>[r.id,r.text,r.work,r.memberCards])]);
    if(signature!==revision){signature=revision;changed();}
    return peer;
   }).catch(err=>{
    if(key===id){due=performance.now()+15000;if(force&&err.message!==lastFailure)fail(err.message);lastFailure=err.message;}
   }).finally(()=>{
    if(request!==ticket)return;
    request=null;
    // Re-check a lead that finished while a slow snapshot was in flight.
    if(key===id&&active())observe();
   });
   request=ticket;return ticket;
 }
 async function action(v){
   if(v.action!=='pair_stop')return;
   const targets=validateStop(frame(),v.text),room=scope();
   await Promise.all(targets.map(t=>t.id===current?.agent.id?
     call({action:'cancel',id:t.id,generation:t.generation,...room}):
     api.cancel({task_id:room.home_session,generation:t.generation}).then(check)));
   await observe(true);
 }
 return {observe,frame,action,
  get peer(){return owner===snapshot()?.session_id?current:null;},
  async dispatch(entry,leader){
   if(!entry.partner)return leader();
   if(entry.partner.scope.home_session!==entry.session_id||entry.session_id!==owner)throw Error('原会话已切换');
   try{return await dispatchPartners(entry,leader);}
   finally{due=0;await observe(true);}
  },
  async received(entry){
   if(!entry.partner)return true;
   const peer=await observe(true);
   return peer?.agent.id===entry.partner.peer&&peer.snap.messages.some(m=>m.from==='user'&&m.id===entry.request_id);
  }
 };
}
