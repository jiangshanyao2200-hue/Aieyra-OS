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
 let el=null,text='',shown=0,done=false,doneAt=0,frame=0,last=0,rendered='',lastRender=0,stopMotion=null;
 const instant=()=>!motionAllowed(win?.document)||win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const settle=allowed=>{if(allowed||!el)return;if(frame)win.cancelAnimationFrame(frame);frame=0;last=0;shown=text.length;draw(true);};
 function draw(force){
  const t=now();if(!force&&t-lastRender<TYPE.renderMs&&shown<text.length)return;
  const visible=text.slice(0,shown);
  if(rendered!==visible){lastRender=t;rendered=visible;render(el,visible);}
  el.classList.toggle('typing',shown<text.length||!done);
 }
 function tick(){
  frame=0;if(!el)return;const t=now(),dt=last?Math.min(100,t-last):16;last=t;
  shown=instant()?text.length:revealStep({shown,length:text.length,done,dt,doneFor:done?t-doneAt:0,text});
  draw(shown>=text.length);
  if(shown<text.length)frame=win.requestAnimationFrame(tick);else last=0;
 }
 const start=()=>{if(!frame)frame=win.requestAnimationFrame(tick);};
 return {
  // 显示 next 到 target。同一元素、新文本是旧文本的延续时接着打；换了元素可用 from 指定已显示的长度（回复落进聊天时接着打）。
  show(target,next,{done:finished=false,from=null}={}){
   if(target===el&&next===text&&done===finished)return;
   if(!stopMotion)stopMotion=observeMotion(win?.document,settle);
   const continues=target===el&&next.startsWith(text.slice(0,shown));
   if(!continues){if(el&&el!==target)el.classList.remove('typing');el=target;rendered=null;shown=from===null?0:Math.min(from,next.length);done=false;doneAt=0;}
   text=next;
   if(instant()){if(frame)win.cancelAnimationFrame(frame);frame=0;shown=text.length;last=0;}
   // 换了元素时当帧就画出已显示的部分，不让旧内容闪一帧。
   if(!continues&&shown<text.length)draw(true);
   if(finished&&!done){done=true;doneAt=now();}else if(!finished){done=false;}
   if(shown<text.length)start();else draw(true);
  },
  // 交出当前进度（供落进聊天的回复接着打）。
  progress(){return {text:text.slice(0,shown),full:text,el};},
  detach(){if(frame)win.cancelAnimationFrame(frame);stopMotion?.();stopMotion=null;frame=0;el?.classList.remove('typing');el=null;text='';rendered='';shown=0;done=false;last=0;},
  get active(){return !!el&&shown<text.length;},
 };
}
