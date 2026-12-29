// AI-CHAIN: hub.sensing -> hub.map | One icon and two event captions, only active during a visible visit. | center | center.module-evidence
import {situation,describeMoment,momentDeck,chipNames,outcomeText} from './situation.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
const accent={alert:'#ff9079',watch:'#ffcb7f',rising:'#ffcb7f',paused:'#a1b0c1',invalid:'#ff9079',stale:'#a1b0c1'};
const toneOf=key=>accent[key]||'#72ffe4';
const profiles={full:[28,14],medium:[36,11],small:[46,9],mini:[56,7],tiny:[70,6],micro:[84,5],far:[84,5]};
// The sensing column reads top to bottom, regardless of window shape.
// Reserve two lines per value even when a live update is shorter.
export const chipMode=px=>px<.108?'far':px<.14?'micro':px<.184?'tiny':px<.25?'mini':px<.315?'small':px<.41?'medium':'full';
export function readingBounds(x,y,unit){
 const mode=chipMode(unit);
 if(mode==='far')return null;
 return {x:x-225*unit,y:y+95*unit,w:450*unit,h:profiles[mode][0]*5.3*unit};
}
export function voiceLines(phrase,limit){
 if([...phrase].length<=limit)return [phrase];
 const safe=/^[\u4e00-\u9fffA-Za-z]+$/u;
 const parts=[...phrase];
 let best,score=Infinity;
 for(let i=1;i<parts.length;i++){
  const left=parts.slice(0,i).join(''),right=parts.slice(i).join('');
  if(!safe.test(right)||/[a-z]$/i.test(left)&&/^[a-z]/i.test(right))continue;
  const over=Math.max(0,i-limit,parts.length-i-limit);
  const split=/(刚才|上次|处理|操作|开始|在|打开|画面|最近|比平时|反应|这次|工作区|中枢|设置|工作电脑|浏览器|内存|我会|连接)$/.test(left)||/^(比平时|刚才|操作|暂停|有点|出现|记下|发生|会|等|越来越|还|打开|过去|画面|跟得|留意|平常)/.test(right);
  const cost=over*50+Math.abs(2*i-parts.length)-(split?4:0);
  if(cost<score){score=cost;best=[left,right];}
 }
 return best||[phrase];
}
export function readingLines(phrase,limit){
 if([...phrase].length<=limit)return [phrase];
 // Preserve complete counts when a narrow display forces a line break.
 // A middle dot separates observations and must not lead a new line.
 const compact=phrase.replace(/([\u4e00-\u9fff]) +(?=\d)/gu,'$1')
  .replace(/(\d) +(?=[\u4e00-\u9fff])/gu,'$1').replace(/ *· */g,'·');
 const clauses=compact.split('·');
 if(clauses.length>1&&[...compact].length>limit){
  for(let i=1;i<clauses.length;i++){
   const pair=[clauses.slice(0,i).join('·'),clauses.slice(i).join('·')];
   if(pair.every(s=>[...s].length<=limit))return pair;
  }
  if([...clauses[0]].length<=limit)return [clauses[0],[...clauses[1]].slice(0,limit-1).join('')+'…'];
 }
 // Give the number and its noun one line, the live state the next.
 // At three or more digits the classifier alone may fit beside the count.
 if([...compact].length>limit){
  const quantity=/^(\d+)(个工位|项结果|[席项条])(.+)$/u.exec(compact);
  if(quantity){
   for(const noun of [quantity[2],quantity[2][0]]){
    const left=quantity[1]+noun,right=compact.slice(left.length);
    if(left.length<=limit&&right.length<=limit)return [left,right];
   }
  }
 }
 const lines=voiceLines(compact,limit);
 if(lines.every(line=>[...line].length<=limit))return lines;
 // Large job counts may contain several clauses separated by punctuation.
 // Keep the complete pair in aria-description and in the detail sheet.
 const chars=[...compact];
 const left=chars.slice(0,limit).join('').trimEnd();
 const right=chars.slice(limit).join('').trimStart();
 return [left,[...right].length>limit?[...right].slice(0,limit-1).join('')+'…':right];
}
// Cycle once through distinct, recent measurements. New input replaces old
// work. A static map has no heartbeat timer or animation-frame subscription.
export function createChip({win,active,reduced,observe,moments}){
 let surface=null,monitor=null,owned=false,unsubscribe,update=0,turn=0,expiry=0,last=0,swept=-1;
 let held=false;
 // Never query getAnimations() across the SVG tree while it is being
 // transformed. Only cancel effects that this icon started itself.
 const effects=[];
 const animate=(element,frames,timing)=>{
  const effect=element.animate?.(frames,timing);
  if(effect)effects.push(effect);
 };
 const cancelEffects=()=>{for(const effect of effects)effect.cancel();effects.length=0;};
 const clear=()=>{for(const timer of [update,turn,expiry])if(timer)win.clearTimeout(timer);update=turn=expiry=0;};
 function refresh(){
  clear();
  if(!monitor||!surface||!active())return;
  last=Date.now();
  const state=situation(monitor.snapshot(),last);
  observe?.(state);
  const {group,screen,reading,pulse,trace}=surface;
  const focus=moments?.(state);
  const outcomeAlert=!focus?.length?state.outcomes.find(r=>r.status==='alert'):null;
  const issueCard=outcomeAlert?{
   id:'outcome',
   node:outcomeAlert.node,
   kind:outcomeAlert.kind,
   at:outcomeAlert.at,
   tone:'bad',
   left:(chipNames[outcomeAlert.node]||'界面操作')+'异常',
   right:outcomeText(outcomeAlert),
  }:null;
  // Keep the chip still between real events. The detail card owns the full set.
  const deck=focus?.length?[focus[0]]:issueCard?[issueCard]:momentDeck(state.signals,last);
  const show=i=>{
   turn=0;
   if(!active()||screen!==surface?.screen)return;
   const item=deck[i]||deck[0];
   const tone=item?.tone?({bad:'alert',watch:'watch',quiet:'stale',good:'ok'})[item.tone]:
    item?(item.rising&&!['watch','alert'].includes(item.status)?'rising':item.status):state.state;
   group.dataset.health=tone;
   group.style.setProperty('--sense-tone',toneOf(tone));
   surface.words=item?.left&&item.right?[item.left,item.right]:describeMoment(item,state.state);
   reading.style.display=!item||item.id==='feel'&&item.tone==='quiet'?'none':'';
   layout();
   if(item){
    reading.dataset.metric=item.kind||item.id;
    reading.dataset.source=item.node||({task:'core.rpc',team:'link.canvas',art:'core.image-service',service:'link.entry',feel:'hub.sensing'})[item.id];
   }
   else{delete reading.dataset.metric;delete reading.dataset.source;}
   const description=surface.words.join('，');
   if(group.getAttribute('aria-description')!==description)group.setAttribute('aria-description',description);
   cancelEffects();
   if(item&&!held&&!reduced()){
    if(i)animate(reading,[{opacity:.22},{opacity:1}],{duration:380,easing:'ease-out'});
    // Each observed event produces one ECG sweep. Paging through older
    // observations changes only the words, never synthesizes a heartbeat.
    if(!i&&item.at>swept&&last-item.at<=12000){
     swept=item.at;
     animate(pulse,[{opacity:.75,transform:'scale(1)'},{opacity:0,transform:'scale(1.26)'}],{duration:840,easing:'ease-out'});
     animate(trace,[{opacity:0,strokeDashoffset:'1'},{opacity:1,offset:.3},{opacity:1,offset:.72},{opacity:0,strokeDashoffset:'-.25'}],{duration:960,easing:'ease-in-out'});
    }
    if(deck.length>1&&i<deck.length)turn=win.setTimeout(()=>{if(!reduced())show(i+1);},4600);
   }
  };
  show(0);
  const fresh=[...state.signals,...state.outcomes.filter(r=>r.status==='alert')];
  if(!held&&fresh.length){
   const oldest=Math.min(...fresh.map(r=>r.at));
   expiry=win.setTimeout(refresh,Math.max(8,oldest+900001-last));
  }
 }
 function changed(reason){
  // Mode, storage and reset are explicit commands. Reset clears ECG watermark.
  if(reason==='reset')swept=-1;
  if(reason==='mode'||reason==='reset'||reason==='storage')return refresh();
  if(held)return;
  if(reason==='outcome')return refresh();
  if(!update&&active())update=win.setTimeout(refresh,Math.max(50,900-(Date.now()-last)));
 }
 function stop(){
  clear();unsubscribe?.();unsubscribe=null;
  if(owned)monitor?.close();
  monitor=null;owned=false;swept=-1;
  cancelEffects();
 }
 // A gesture owns the frame budget. Samples still train the shared
 // baseline. Explicit pause/reset stays immediate even under a detail card.
 function hold(value){
  if(held===value)return;
  held=value;
  if(held){clear();cancelEffects();}
  else refresh();
 }
 function start(busy=false){
  stop();held=busy;
  monitor=win[Symbol.for('aieyra.runtime.immune')]?.baseline;owned=!monitor;
  if(owned)monitor=createHealthMonitor(win);
  unsubscribe=monitor.subscribe(changed);refresh();
 }
 let mode='full';
 function layout(){
  if(!surface?.words)return;
  const {words,reading,labels,make}=surface;
  const key=mode+words.join('/');
  if(surface.key===key)return;
  surface.key=key;
  const [font,limit]=profiles[mode];
  reading.setAttribute('font-size',font);
  reading.setAttribute('visibility',mode==='far'?'hidden':'visible');
  let y=103+font*.85;
  for(let i=0;i<words.length;i++){
   const lines=readingLines(words[i],limit);
   labels[i].replaceChildren(...lines.map((line,j)=>make('tspan',{x:0,y:y+font*j*1.24},line)));
   y+=font*(lines.length*1.24+.24);
  }
 }
 function mount(group,make){
  clear();cancelEffects();
  const screen=make('g',{class:'hub-chip','pointer-events':'none','aria-hidden':'true'});
  const add=(name,attrs={},parent=screen)=>{
   const el=make(name,attrs);parent.append(el);return el;
  };
  const paint=add('linearGradient',{id:'hub-chip-fill',x1:'0%',y1:'0%',x2:'70%',y2:'100%'});
  add('stop',{offset:'0%','stop-color':'#1e5157'},paint);
  add('stop',{offset:'100%','stop-color':'#102032'},paint);
  const pulse=add('rect',{x:-75,y:-75,width:150,height:150,rx:23,stroke:'var(--sense-tone)',fill:'none','stroke-width':3,opacity:0,class:'chip-pulse'});
  add('rect',{x:-74,y:-74,width:148,height:148,rx:22,fill:'url(#hub-chip-fill)'});
  add('rect',{x:-72,y:-72,width:144,height:144,rx:20,stroke:'var(--sense-tone)',opacity:.34,fill:'none','stroke-width':1.8});
  for(const side of [-1,1]){
   const pins=[-32,0,32].map(y=>'M'+(side*78)+' '+y+'h'+(side*(y?9:15))).join('');
   add('path',{d:pins,stroke:'var(--sense-tone)','stroke-width':4,'stroke-linecap':'round',opacity:.78});
  }
  const trace=add('path',{class:'chip-trace',d:'M-43 0H-22L-11 -28 4 28 17 -11 23 0H43',stroke:'#fff',fill:'none',
   'stroke-width':8,'stroke-linecap':'round','stroke-linejoin':'round',pathLength:1,'stroke-dasharray':'.25 1',opacity:0});
  const reading=add('g',{class:'chip-reading'});
  const labels=['chip-event','chip-response'].map(name=>add('text',{'text-anchor':'middle',class:name},reading));
  group.append(screen);
  surface={group,screen,make,reading,labels,trace,pulse};
  refresh();
 }
 function scale(px){
  const next=chipMode(px);
  if(mode!==next){mode=next;layout();}
 }
 return {mount,scale,stop,start,hold,activity(){if(!held)changed('sample');}};
}
