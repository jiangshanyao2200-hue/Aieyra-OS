// AI-NODE: link.lino | Lino 真实工具步骤 | createLinoSteps | link.lino
// No timers between events. No private parameters, task bodies or tool results.
const verbs={pulse:'态势',roster:'工位',review:'核对',recall:'要点',retire:'回收',
  grep_search:'检索',read_file:'读源码',terminal:'终端',apply_patch:'改副本',verify:'验收',view_image:'看图'};
const tones={start:'#89caff',running:'#89caff',done:'#7adfc4',failed:'#ffad88'};
export function createLinoSteps(doc=document){
  const seen=new Set(),ns='http://www.w3.org/2000/svg';
  let office,timer=0;
  const tags=[];
  function stop(){
    clearTimeout(timer);timer=0;
    for(const tag of tags)tag.remove();
    tags.length=0;
  }
  function update(snapshot){
    if(office!==snapshot.office_id){stop();seen.clear();office=snapshot.office_id;}
    const latest=new Map();
    for(const e of snapshot.lino_steps||[]){
      if(!Object.hasOwn(verbs,e.action)||!Object.hasOwn(tones,e.phase)||!/^\w{12}$/.test(e.id)||!Number.isFinite(e.at)||Math.abs(Date.now()-e.at)>5500)continue;
      const key=e.id+e.phase;
      if(seen.has(key))continue;
      seen.add(key);if(seen.size>64)seen.delete(seen.values().next().value);
      latest.set(e.id,e);
    }
    if(doc.hidden||doc.body.dataset.visible==='false'){stop();return;}
    if(!latest.size)return;
    stop();
    // Looking up another desk is not a conversation. Anchor the real
    // result at its subject; it then follows the same world transform.
    const local=doc.querySelector('#nodes .seat[data-program="link"] .seat-art');
    const targets=new Map();
    for(const e of [...latest.values()].slice(-4)){
      const to=e.seat&&doc.querySelector('#nodes .seat[data-seat="'+CSS.escape(e.seat)+'"] .seat-art');
      targets.set(to||local||doc.body,e);
    }
    for(const [node,e] of targets){
      const tag=doc.createElementNS(ns,'svg'),label=doc.createElementNS(ns,'text');
      tag.setAttribute('class','lino-feedback');tag.setAttribute('aria-hidden','true');
      tag.setAttribute('viewBox','0 0 112 20');
      label.setAttribute('x','56');label.setAttribute('y','14');
      label.setAttribute('text-anchor','middle');label.setAttribute('fill',tones[e.phase]);
      label.textContent='Lino · '+verbs[e.action]+({start:'…',running:'…',done:' ✓',failed:' !'})[e.phase];
      tag.append(label);node.append(tag);tags.push(tag);
    }
    timer=setTimeout(stop,1700);
  }
  return {update,stop};
}
