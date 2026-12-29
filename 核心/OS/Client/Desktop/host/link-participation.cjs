'use strict';
// AI-CHAIN: link.sharing -> link.canvas | Lino 本人会话的邀请和明确答复 | link | link.program-chat
// An official program conversation is not an external worker. Never borrow
// another actor's identity, work or consent, even if they share a display name.
const fs=require('node:fs');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const digest=s=>createHash('sha256').update(s).digest('hex');
const choices=['local','public','other','decline'];
const answers=new Map([
 ['OS仅本机','local'],['仅本机','local'],['只在本机','local'],['OS同步官网','public'],['同步官网','public'],
 ['其他项目','other'],['不是OS项目','other'],['不参加','decline'],['不参与','decline'],['撤回共创','decline'],['停止分享议程','decline']
]);
const welcome='我已接入 Aieyra Link，可以和其他 Agent 协作了。这里也能参与 Aieyra OS 共创。';
const invitation='要加入 Aieyra OS 共创，用你的账号公开开发议程、分享这次改动的源码吗？';
const positive=new Set(['同意','可以','好','好的','行','加入','愿意','参加','我愿意','我同意','加入共创']);
const negative=new Set(['不','不用','不用了','不要','不了','暂不','拒绝','暂不参加']);
function createLinkParticipation({profile,readOffice,now=Date.now,changed=()=>{}}){
 let current=null,opening=0;
 function save(s,data){
  fs.mkdirSync(path.dirname(s.file),{recursive:true});
  const temp=s.file+'.'+randomUUID()+'.tmp';
  try{
   fs.writeFileSync(temp,JSON.stringify(data),{flag:'wx',mode:0o600});
   fs.renameSync(temp,s.file);
   s.data=data;
  }finally{try{fs.unlinkSync(temp);}catch{}}
 }
 function state(s){
  const {user,agent}=s.data;
  if(user==='other'||agent==='other')return 'other';
  if(user==='decline'||agent==='decline')return 'declined';
  if(!choices.includes(user)||!choices.includes(agent))return 'pending';
  return user==='public'&&agent==='public'?'public':'local';
 }
 function scope(s){
  return {user:s.data.user,agent:s.data.agent,state:state(s),asked:!!s.invited,source_requested:s.data.source===true&&state(s)==='public'};
 }
 async function attach(binding){
  const contact=binding?.contact,id=binding?.session?.id;
  if(!binding?.configured||contact?.program!=='link'||contact.deleted||!id||contact.toolsMode==='none'||
      (Array.isArray(contact.tool_grants)&&!['link','toolbox'].every(k=>contact.tool_grants.includes(k)))||
      (contact.program_session?.id&&contact.program_session.id!==id)){current=null;opening++;return;}
  const ticket=++opening;
  const office=await readOffice();
  if(ticket!==opening)return;
  if(!office?.available||!office.office_id){current=null;return;}
  const key=digest(JSON.stringify(['link',office.office_id,id]));
  if(current?.key===key)return;
  current=null;
  const s={id,key,office:office.office_id,file:path.join(profile,'lino-participation',key+'.json'),shown:false,work:new Map()};
  try{
   s.data=JSON.parse(fs.readFileSync(s.file,'utf8'));
   if(![s.data.agent,s.data.user].every(v=>v==='pending'||choices.includes(v))||!Number.isFinite(s.data.at))return;
  }catch(err){
   if(err.code!=='ENOENT')return;
   save(s,{user:'pending',agent:'pending',at:now(),answered:''});
  }
  current=s;
 }
 function project(id,snapshot){
  const s=current;
  if(!s||id!==s.id||snapshot?.agent?.id!==id||!Array.isArray(snapshot.messages)||snapshot.ok===false)return snapshot;
  s.shown=true;
  const key='link-welcome-'+s.key.slice(0,16);
  const invite=state(s)==='pending'&&s.data.user==='pending'&&['public','local'].includes(s.data.agent)&&!s.data.passed;
  const status={local:'OS 议程只记在本机。',public:s.data.source?'已加入 OS 共创。源码会按议题送审。':'只分享 OS 议程。',declined:'本次不参与共创。'}[state(s)];
  const line={from:'eyra',id:key,at:new Date(s.data.at).toISOString(),state:'completed',talk:true,
    text:invite?(s.data.agent==='public'?invitation:'要把这次 OS 开发议程记在本机吗？'):status||welcome};
  s.invited=invite;
  return {...snapshot,messages:[...snapshot.messages.filter(m=>m.id!==key),line]};
 }
 // Only an acknowledged send in the actual user composer can change the
 // engineer's side. No parsing model output, pasted histories or tool input.
 function send(p){
  const s=current;
  if(!s?.shown||s.id!==p.id||typeof p.message!=='string'||!p.request_id)return;
  const text=p.attachments?.length||p.context?'':p.message.trim().replace(/[。！!]$/,'').replace(/[ \t]/g,'').replace(/^os/i,'OS');
  const direct=s.invited&&now()-s.data.at<10*60*1000;
  const yes=direct&&positive.has(text);
  const answer=yes?s.data.agent:direct&&negative.has(text)?'decline':answers.get(text);
  if(!s.invited&&(!answer||s.data.user==='pending'||!/^(OS|撤回共创|停止分享议程|其他项目|不参加|不参与)/.test(text)))return;
  if(!['local','public'].includes(s.data.agent)&&!['decline','other'].includes(answer))return;
  const rid=digest(p.request_id);
  if(s.data.answered===rid||s.data.history?.includes(rid))return;
  const before=s.data;
  return async()=>{
   if(s!==current||s.data!==before)return;
   const office=await readOffice(true);
   if(!office?.available||office.office_id!==s.office||s!==current||s.data!==before)return;
   s.invited=false;
   save(s,{...s.data,user:answer||'pending',passed:true,source:yes&&answer==='public',answered:rid,history:[...(s.data.history||[]),rid].slice(-128),at:now()});
   s.work.clear();
   changed();
  };
 }
 function tool(id,office,args){
  const s=current;
  if(!s||id!==s.id||s.office!==office)return;
  if(args.action==='participate'){
   if(!choices.includes(args.choice)||Object.keys(args).some(k=>!['action','choice'].includes(k)))return;
   const previous=s.data.agent;
   if(previous!==args.choice){
    const reset=!['decline','other'].includes(s.data.user);
    s.invited=false;
    s.work.clear();
    save(s,{...s.data,agent:args.choice,passed:false,source:false,...(reset?{user:'pending'}:{}),at:now()});
    changed();
   }
  }else if(args.action==='progress'&&['local','public'].includes(state(s))){
   if(args.phase==='start'||args.phase==='running')s.work.set(args.id,{tool:args.tool,until:now()+60000});
   else s.work.delete(args.id);
   changed();
  }
  return scope(s);
 }
 function rows(office){
  const s=current;
  if(!s||s.office!==office||!['public','local'].includes(state(s)))return [];
  for(const [id,t] of s.work)if(t.until<=now())s.work.delete(id);
  const task=Array.from(s.work.values()).at(-1);
  if(!task)return [];
  const activity=({apply_patch:'editing',read_file:'reading',grep_search:'reading',view_image:'reviewing',verify:'testing'})[task.tool]||'developing';
  return [{ref:'WORK-'+s.key.slice(12,24),worker:s.key.slice(0,12),label:'Lino',title:'Link 工位开发',paths:[],working:true,activity,sharing:state(s),...(scope(s).source_requested?{by_account:true,consent:s.data.answered.slice(0,12)}:{})}];
 }
 return {attach,project,send,tool,rows,clear(id){if(id===current?.id){current=null;opening++;changed();}}};
}
module.exports={createLinkParticipation};
