// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: TYPE; word; revealStep; createTypewriter
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/typewriter.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 正文流式呈现：极速跟随、丝滑连贯，兼顾即时获取与顺畅阅读（流结束后 160ms 内干净收尾）。
import {motionAllowed,observeMotion} from './motion.mjs';
export const TYPE={lagMs:150,finishMs:160,renderMs:24};

const word=/[A-Za-z0-9_'’-]/;
let graphemes;
// UTF-16 offsets can land inside flags, skin tones, joined emoji or accents.
// Ordinary text needs no segmentation. Inspect just the boundary in question.
function completeGlyph(text,next){
 if(next>=text.length)return next;
 const code=text.charCodeAt(next);
 if(code>=0xdc00&&code<=0xdfff)next++;
 if(next>=text.length)return next;
 const after=text.codePointAt(next);
 if(text.charCodeAt(next-1)!==0x200d&&after<0x300)return next;
 if(text.charCodeAt(next-1)!==0x200d&&after<0x10000&&!/[\p{M}\u200d]/u.test(text[next]))return next;
 graphemes??=new Intl.Segmenter(undefined,{granularity:'grapheme'});
 const part=graphemes.segment(text).containing(next);
 return part&&part.index<next?part.index+part.segment.length:next;
}
// 纯函数：这一帧之后应显示到第几个字符。
export function revealStep({shown,length,done,dt,doneFor=0,text=''},{lagMs=TYPE.lagMs,finishMs=TYPE.finishMs}={}){
 const backlog=length-shown;if(backlog<=0)return length;
 // 大段积压时主动提速，避免长代码/长回复拖慢显示
 const dynamicLag=backlog>240?Math.min(lagMs,70):backlog>90?Math.min(lagMs,110):lagMs;
 const budget=done?Math.max(16,finishMs-doneFor):dynamicLag;
 let next=shown+Math.max(2,Math.ceil(backlog*Math.min(1,dt/budget)));
 if(next>=length)return length;
 for(let i=0;i<16&&next<length&&word.test(text[next]||'')&&word.test(text[next-1]||'');i++)next++;
 return Math.min(completeGlyph(text,next),length);
}

export function createTypewriter({render,win=globalThis.window,now=()=>performance.now()}){
 let el=null,text='',shown=0,done=false,doneAt=0,frame=0,last=0,rendered='',lastRender=0,stopMotion=null,observedDoc=null;
 const targetDoc=target=>target?.ownerDocument||win?.document;
 const targetWin=target=>target?.ownerDocument?.defaultView||win;
 const instant=(target=el)=>{const d=targetDoc(target),w=targetWin(target);return !motionAllowed(d)||w?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;};
 const cancelFrame=()=>{if(frame){win.cancelAnimationFrame(frame);frame=0;}last=0;};
 const settle=allowed=>{if(allowed||!el)return;if(el.isConnected===false){cancelFrame();el.classList?.remove('typing');return;}cancelFrame();shown=text.length;draw(true);};
 function draw(force){
  const target=el;if(!target||target.isConnected===false)return;
  const t=now();if(!force&&t-lastRender<TYPE.renderMs&&shown<text.length)return;
  const visible=text.slice(0,shown);
  if(rendered!==visible){lastRender=t;rendered=visible;render(target,visible);}
  if(el===target)target.classList?.toggle('typing',shown<text.length||!done);
 }
 function tick(){
  frame=0;
  if(!el||el.isConnected===false){el?.classList?.remove('typing');last=0;return;}
  const t=now(),dt=last?Math.min(100,t-last):16;last=t;
  shown=instant(el)?text.length:revealStep({shown,length:text.length,done,dt,doneFor:done?t-doneAt:0,text});
  draw(shown>=text.length);
  if(el&&el.isConnected!==false&&shown<text.length)frame=win.requestAnimationFrame(tick);else last=0;
 }
 const start=()=>{if(!frame&&el&&el.isConnected!==false)frame=win.requestAnimationFrame(tick);};
 return {
  // 显示 next 到 target。同一元素、新文本是旧文本的延续时接着打；换了元素可用 from 指定已显示的长度（回复落进聊天时接着打）。
  show(target,next,{done:finished=false,from=null}={}){
   if(target===el&&next===text&&done===finished)return;
   const doc=targetDoc(target);
   if(doc!==observedDoc){stopMotion?.();stopMotion=observeMotion(doc,settle);observedDoc=doc;}
   const continues=target===el&&next.startsWith(text.slice(0,shown));
   if(!continues){
    cancelFrame();
    if(el&&el!==target)el.classList?.remove('typing');
    el=target;rendered=null;shown=from===null?0:Math.min(from,next.length);done=false;doneAt=0;
   }
   text=next;
   if(instant(target)){cancelFrame();shown=text.length;}
   // 换了元素时当帧就画出已显示的部分，不让旧内容闪一帧。
   if(!continues&&shown<text.length)draw(true);
   if(finished&&!done){done=true;doneAt=now();}else if(!finished){done=false;}
   if(shown<text.length)start();else{cancelFrame();draw(true);}
  },
  // 交出当前进度（供落进聊天的回复接着打）。
  progress(){return {text:text.slice(0,shown),full:text,el};},
  detach(){cancelFrame();stopMotion?.();stopMotion=null;observedDoc=null;el?.classList?.remove('typing');el=null;text='';rendered='';shown=0;done=false;},
  get active(){return !!el&&el.isConnected!==false&&shown<text.length;},
 };
}
