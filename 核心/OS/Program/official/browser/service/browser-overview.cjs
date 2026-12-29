'use strict';
// Coordinates are native DIPs. Both the shell headers and the web views use
// these same integer edges, even at fractional UI scale.
const MiB=1024*1024;
function pressure(free,total){
 if(free<Math.max(512*MiB,Math.min(1536*MiB,total*.055)))return 'critical';
 if(free<Math.max(1280*MiB,Math.min(3072*MiB,total*.14)))return 'low';
 return 'normal';
}
// Reserve for pages that are still starting or sharing a process. The
// working set can also grow without a new tab, so keep watching free RAM.
function agentPressure(system,total,agentCount,workingSetMiB){
 const budget=Math.min(3072,Math.max(768,Math.floor(total/MiB*.14)));
 const load=Math.max(agentCount*96,workingSetMiB||0);
 if(system==='critical'||load>=budget)return 'critical';
 return system==='low'||load>=budget*.8?'low':'normal';
}
function capacity({total,groups,level,width,height,zoom=1,focus=false}){
 if(focus||level==='critical'||total>=40||height<200*zoom||width<270*zoom)return 1;
 const budget=Math.max(1,Math.floor(12/Math.max(1,groups)));
 const columns=width>=700*zoom?2:1,rows=height>=488*zoom?2:1;
 return Math.min(columns*rows,budget,level==='low'||total>=12?2:4);
}
function selectPages(pages,active,limit){
 // Keep DOM/tab order stable. The most recently worked-on pages win the
 // scarce live slots, and a directed action always brings its target back.
 const selected=new Set([active]);
 for(const p of [...pages].sort((a,b)=>b.order-a.order)){
  if(selected.size>=limit)break;
  selected.add(p.id);
 }
 return pages.filter(p=>selected.has(p.id));
}
function plan({bounds,zoom=1,folded,english,pages,active,...options}){
 const {x,y,width,height}=bounds,px=v=>Math.round(v*zoom);
 const guard=folded?px(english?184:156):0;
 const wrap=folded&&width<guard+px(220)&&height>=px(165);
 const inset=wrap?0:guard,offset=wrap?px(58):0;
 const rail=Math.min(px(wrap?100:folded?62:42),Math.max(0,height-1));
 const space=Math.max(1,height-rail);
 const limit=capacity({...options,width,height:space,zoom});
 const rows=selectPages(pages,active,limit),n=rows.length;
 const gap=px(6),header=px(32),wide=width>=px(700);
 const cells=rows.map(({id},i)=>{
  if(n===1)return {id,page:{x,y:y+rail,width,height:space}};
  const column=wide&&(n===3?i>0:i%2===1);
  const split=n===4||!wide||(n===3&&column);
  const lower=split&&(n===3?i===2:wide?i>=2:i===1);
  const halfW=Math.floor((width-3*gap)/2),halfH=Math.floor((space-2*gap)/2);
  const l=x+gap+(column?halfW+gap:0),t=y+rail+(lower?halfH+gap:0);
  const w=wide&&!column?halfW:x+width-gap-l;
  const h=split&&!lower?halfH:y+height-gap-t;
  return {id,head:{x:l,y:t,width:w,height:header},page:{x:l,y:t+header,width:w,height:h-header}};
 });
 return {zoom,rail:{x,y:y+offset,width,height:rail-offset},inset,cells};
}
function rendererMemory(metrics,pids){
 const ids=new Set(pids.filter(p=>p>0));
 let kib=0;
 for(const item of metrics)if(ids.delete(item.pid))kib+=Number(item.memory?.workingSetSize)||0;
 return kib?Math.round(kib/1024):null;
}
module.exports={pressure,agentPressure,capacity,selectPages,plan,rendererMemory};
