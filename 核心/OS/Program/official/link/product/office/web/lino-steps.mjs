// AI-NODE: link.lino | Lino 真实工具步骤 | createLinoSteps | link.lino
// No timers between events. No private parameters, task bodies or tool results.
const verbs={pulse:'态势',roster:'工位',review:'核对',recall:'要点',retire:'回收',
  grep_search:'检索',read_file:'读源码',terminal:'终端',apply_patch:'改副本',verify:'验收',view_image:'看图'};
const tones={start:'#89caff',running:'#89caff',done:'#7adfc4',failed:'#ffad88'};
export function createLinoSteps(doc=document){
  const seen=new Set(),ns='http://www.w3.org/2000/svg';
  let office,frame=0,timer=0,layer,active=[];
  function stop(){
    cancelAnimationFrame(frame);frame=0;
    clearTimeout(timer);timer=0;
    active=[];layer?.remove();layer=null;
  }
  function draw(){
    frame=0;
    if(doc.hidden||doc.body.dataset.visible==='false'){stop();return;}
    const reduced=doc.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now=performance.now();
    active=active.filter(r=>{
      const p=(now-r.at)/1700;
      if(p>=1){r.g.remove();return false;}
      const point=node=>{
        if(!node?.isConnected||!node.getClientRects().length)return null;
        const b=node.getBoundingClientRect();
        return [b.x+b.width/2,b.y+Math.min(43,b.height/2)];
      };
      const [x,y]=point(r.from)||point(doc.querySelector('#open-share'))||[innerWidth-60,innerHeight-60];
      const [u,v]=point(r.to)||[x,y];
      const lift=Math.min(100,Math.hypot(u-x,v-y)*.22);
      const t=reduced?1:Math.min(1,p*1.9),cx=(x+u)*.5,cy=(y+v)*.5-lift;
      r.line.setAttribute('d','M'+x+' '+y+' Q'+cx+' '+cy+' '+u+' '+v);
      r.line.style.strokeDashoffset=String(1-t);
      r.dot.setAttribute('cx',x+(u-x)*t);r.dot.setAttribute('cy',y+(v-y)*t-2*lift*t*(1-t));
      r.ring.setAttribute('cx',x);r.ring.setAttribute('cy',y);r.ring.setAttribute('r',reduced?25:18+38*Math.min(1,2*p));
      r.ring.style.opacity=reduced ? .5 : Math.max(0,1-p*1.35);
      r.tag.setAttribute('x',Math.min(innerWidth-65,Math.max(65,x)));
      r.tag.setAttribute('y',Math.min(innerHeight-16,Math.max(24,y-58)));
      r.g.style.opacity=reduced?1:Math.min(1,(1-p)*4);
      return true;
    });
    if(!active.length)stop();
    else if(reduced)timer=setTimeout(stop,1700);
    else frame=requestAnimationFrame(draw);
  }
  function update(snapshot){
    if(office!==snapshot.office_id){stop();seen.clear();office=snapshot.office_id;}
    const latest=new Map();
    for(const e of snapshot.lino_steps||[]){
      if(!Object.hasOwn(verbs,e.action)||!Object.hasOwn(tones,e.phase)||!/^\w{12}$/.test(e.id)||Math.abs(Date.now()-e.at)>5500)continue;
      const key=e.id+e.phase;
      if(seen.has(key))continue;
      seen.add(key);if(seen.size>64)seen.delete(seen.values().next().value);
      latest.set(e.id,e);
    }
    if(doc.hidden||doc.body.dataset.visible==='false'){stop();return;}
    if(!latest.size)return;
    stop();
    function el(tag,parent,fields={}){
      const item=doc.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(fields))item.setAttribute(key,value);
      parent.append(item);return item;
    }
    layer=el('svg',doc.body,{class:'lino-feedback','aria-hidden':'true'});
    const from=doc.querySelector('.seat[data-program="link"] .seat-art');
    const batch=[...latest.values()].slice(-4);
    for(const e of batch){
      const to=e.seat?doc.querySelector('.seat[data-seat="'+CSS.escape(e.seat)+'"] .seat-art'):doc.querySelector('#open-share');
      const color=tones[e.phase],g=el('g',layer,{stroke:color,fill:'none','stroke-width':1.7});
      const line=el('path',g,{pathLength:'1','stroke-dasharray':'1','opacity':.65});
      const dot=el('circle',g,{r:3,fill:color}),ring=el('circle',g);
      const tag=el('text',g,{'text-anchor':'middle',fill:color,stroke:'#101922','stroke-width':4,'paint-order':'stroke'});
      if(e===batch.at(-1))tag.textContent='Lino · '+verbs[e.action]+({start:'…',running:'…',done:' ✓',failed:' !'})[e.phase];
      active.push({at:performance.now(),g,line,dot,ring,tag,from,to});
    }
    draw();
  }
  return {update,stop};
}
