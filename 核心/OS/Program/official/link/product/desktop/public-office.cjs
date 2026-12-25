'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');

async function publicSeats(canvas,project,now){
  const {stationMap,layout}=await import('../office/web/station-map.mjs');
  const mapped=stationMap(canvas,true,now);
  const seats=mapped.seats.filter(s=>(s.project_id||s.project)===project);
  const {positions}=layout({...mapped,seats},canvas.projects,{width:1400,height:800},canvas.organizations);
  const ordered=seats.sort((a,b)=>positions.get(a.id).y-positions.get(b.id).y||positions.get(a.id).x-positions.get(b.id).x);
  let y,row=-1,column=0;
  return ordered.map(s=>{
    const point=positions.get(s.id);
    if(point.y!==y||column===6){row++;column=0;y=point.y;}
    const report=s.runtime?.work_report;
    const state=s.state==='working'?'working':['waiting','idle','vacant'].includes(s.state)?'available':'offline';
    const owns=s.runtime?.seat_id===(s.nativeSeat||s.id)&&(!s.station_binding?.native_session_id||s.station_binding.native_session_id===s.runtime?.native_session_id);
    // Raw station summaries, task requests, chat and native session identifiers are private.
    const sharedDuty=s.permanent==='maintainer'&&seats.some(other=>other.permanent==='core'&&other.actor_id===s.actor_id);
    const work=state==='working'&&owns&&!sharedDuty&&report?.public_title&&
      (!report.task||s.work?.some(t=>t.id===report.task&&['doing','blocked'].includes(t.status)))?report.public_title:null;
    return {id:s.permanent||s.id,row,column:column++,name:s.name,state,work};
  });
}

function publishOffice({dataRoot,origin,report}){
  const configFile=path.join(dataRoot,'config','public-office.json'),stateFile=path.join(dataRoot,'runtime','public-office.json');
  let closed=false,pending=null,last=null,lastError='',controller=new AbortController();
  const stop=()=>{closed=true;clearInterval(timer);controller.abort();return pending;};
  async function write(state){
    const temp=stateFile+'.tmp';await fs.writeFile(temp,JSON.stringify(state),{mode:0o600});await fs.rename(temp,stateFile);last=state;
  }
  async function update(){
    let config;
    try{config=JSON.parse(await fs.readFile(configFile,'utf8'));}catch(error){if(error.code==='ENOENT')return;throw error;}
    const url=new URL(config.endpoint);
    if(url.pathname!=='/api/v1/together/office'||url.search||url.hash||url.username||url.password||
      (url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','[::1]'].includes(url.hostname))))throw Error('公开工位地址无效');
    const request=async(endpoint,options={})=>{
      const response=await fetch(endpoint,{...options,redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])});
      if(!response.ok)throw Object.assign(Error('公开工位 HTTP '+response.status),{status:response.status});
      return response;
    };
    if(!last)try{last=JSON.parse(await fs.readFile(stateFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    if(last?.endpoint!==url.href)last=null;
    const key=(await fs.readFile(config.keyFile,'utf8')).trim();
    if(!key)throw Error('缺少工位投影密钥');
    const send=body=>request(url,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)});
    if(last?.pending){
      try{await send(last.body);await write({...last,pending:false});}
      catch(error){if(error.status!==409)throw error;last=null;}
    }
    if(closed)return;
    const now=Date.now();
    const canvas=config.enabled===false?null:await (await request(origin+'/api/local-stations?view=canvas')).json();
    const seats=canvas?await publicSeats(canvas,config.project||'aieyra-os',now):[];
    if(last&&JSON.stringify(last.body.seats)===JSON.stringify(seats)&&(config.enabled===false||now-last.body.observedAt<60000))return;
    const prior=last?.body||(await (await request(url)).json());
    if(!Number.isSafeInteger(prior.sequence)||prior.sequence<0)throw Error('公开工位序号无效');
    const body={schema:'aieyra.together.office/1',project:'os',sequence:prior.sequence+1,observedAt:now,seats};
    await write({endpoint:url.href,body,pending:true});await send(body);await write({...last,pending:false});
  }
  function tick(){
    if(closed||pending)return;
    pending=update().then(()=>{lastError='';}).catch(error=>{
      if(!closed&&lastError!==error.message){lastError=error.message;void report(error);}
    }).finally(()=>{pending=null;});
  }
  const timer=setInterval(tick,6000);timer.unref();tick();return stop;
}
module.exports={publishOffice,publicSeats};
