// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat
// Regions: CHAT_LAYOUT; snapValue; normalizeChatLayout; readViewportScale; readViewportWidth; chatMargins; autoMargins; marginBindings; bindViewportMargins; applyChatLayout; bindChatBottomRoom; shownValue; slider; bindChatSurface
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/chat-layout.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 外观里的尺寸与版面（存在个人资料的 chatLayout 里）：头像、名字、正文字号与行距、版面、光圈。
// 全部落成 body 上的 CSS 变量，forms.css 只读变量。字体、字重、间距、描边与阴影存在外观配置里（look.mjs）。
// 尺寸直接使用用户的自定义值，数值输入保留两位小数。
// Eyra 的 SVG 留出外圈空间，User 的头像与其内部图像等大。
import {fillRange} from './profile-media.mjs';
import {tidyValue,magneticValue,bindTidyRange} from './tidy-range.mjs';

import chatLayoutSchema,{SIDEBAR_CHAT_LAYOUT} from './chat-layout-schema.mjs';
export {SIDEBAR_CHAT_LAYOUT};
export const CHAT_LAYOUT=chatLayoutSchema;

// 拖动接近推荐值或末位 0、5 的整数时磁吸；精确输入不经过此路径。
export function snapValue(f,raw){
 return magneticValue(raw,f);
}

// 缺项用默认值，超出主题支持的范围时取边界。旧版只有一个名字字号时，两人沿用它。
export function normalizeChatLayout(value={},fields=CHAT_LAYOUT){
 const source={...(value||{})};
 if(source.nameSize!==undefined){source.eyraName??=source.nameSize;source.userName??=source.nameSize;}
 const out={};
 for(const f of fields){
  const raw=Number(source[f.key]);
  out[f.key]=Number.isFinite(raw)?tidyValue(raw,f):f.value;
 }
 // The work ring follows Eyra's main avatar. Eyra and the user's message avatar
 // remain independent so the people settings can control them separately.
 if(fields===CHAT_LAYOUT)out.ring=out.eyraAvatar;
 return out;
}

// 窗口比例：缩窗口时尺寸跟着一起收（用户 2026-10-13 第 2 项）。
// 这里直接乘进数值（而不是写成 calc(...)），因为 plan-orb、subconscious、profile-media 都读这些变量的数字，
// 写成算式它们会读到 0，右侧栏会算错位置。
export function readViewportScale(root=globalThis.document?.body){
 // 浏览器之外（测试、工具）没有可读的样式：按 1 处理，尺寸就是用户设定的值。
 const css=root&&typeof globalThis.getComputedStyle==='function'?globalThis.getComputedStyle(root):null;
 if(!css)return 1;
 const value=parseFloat(css.getPropertyValue('--ui-scale'))||1;
 const zoom=parseFloat(css.getPropertyValue('--scale'))||1;
 return Math.min(2,Math.max(0.5,value*zoom));
}

// 取 CSS 视口宽度。优先使用所属文档的窗口，设置页预览和真实页面因此共用同一套计算；
// 工具/测试没有窗口时返回 0，自动留白退回 0，而不把旧配置里的不对称边距带回界面。
export function readViewportWidth(root=globalThis.document?.body){
 const doc=root?.ownerDocument||globalThis.document;
 const win=doc?.defaultView||globalThis;
 return win.innerWidth||doc?.documentElement?.clientWidth||root?.clientWidth||0;
}

export function chatMargins(width,viewportWidth,position=50){
 const viewport=Number(viewportWidth);
 const room=Number.isFinite(viewport)&&viewport>0?Math.max(0,viewport-width):0;
 const left=Math.round(room*Math.min(100,Math.max(0,position))/100*2)/2,right=Math.max(0,room-left);
 return {left,right};
}
function autoMargins(style,width,viewportWidth,position){
 const margins=chatMargins(width,viewportWidth,position);
 style.setProperty('--chat-left',margins.left+'px');style.setProperty('--chat-right',margins.right+'px');
 return margins;
}
// AI-SPEC: chat.avatar-gap-ownership | Eyra 与用户头像到名字的间距各自计算，不改变对方位置 | 知识库/共识/模块/M05-设置外观与光圈动效.md
export function applyChatLayout(style,value,scale=readViewportScale(),viewportWidth=readViewportWidth(),fields=CHAT_LAYOUT){
 const layout=normalizeChatLayout(value,fields),shown={};
 for(const f of fields){
  // 行距是无单位倍数，不缩放；其余按窗口比例收，取整到 0.5px 免得尺寸抖动。
  const n=f.unit==='px'?Number((layout[f.key]*scale).toFixed(2)):layout[f.key];
  shown[f.key]=n;
  // Eyra 的光圈画布（.role-ring）外框包着 70% 直径的人像（.role-face），
  // 按视觉头像直径 / 0.7 换算外框，使 Eyra 与用户在同一像素值下头像等大。
  const rendered=f.key==='eyraAvatar'||f.key==='ring'?Number((n/.7).toFixed(2)):n;
  style.setProperty(f.css,rendered+(f.unit==='px'?'px':''));
 }
 style.setProperty('--eyra-face-size',shown.eyraAvatar+'px');
 for(const [key,css] of [['eyraAvatar','--work-avatar'],['userAvatar','--work-user-avatar'],['eyraName','--work-name'],['userName','--work-user-name']]){
  const rendered=key==='eyraAvatar'?Number((shown[key]/.7).toFixed(2)):shown[key];
  style.setProperty(css,rendered+'px');
 }
 // Position distributes the space left by the chosen width. Narrow windows
 // naturally have no spare space, so horizontal positioning never clips text.
 const width=Number(shown.maxWidth) || viewportWidth;
 let margins;
 if(style===globalThis.document?.body?.style){
  // Let Chromium resolve the margins in its resize layout. Updating inherited
  // pixel values on body in a resize event forces a second style pass.
  const room='max(0px, 100vw - var(--chat-max))';
  style.setProperty('--chat-left','round(nearest, calc('+room+' * '+(layout.position/100)+'), .5px)');
  style.setProperty('--chat-right','calc('+room+' - var(--chat-left))');
  margins=chatMargins(width,viewportWidth,layout.position);
 }else{
  margins=autoMargins(style,width,viewportWidth,layout.position);
 }
 shown.left=margins.left;shown.right=margins.right;
 return shown;
}

export const normalizeSidebarChatLayout=value=>normalizeChatLayout(value,SIDEBAR_CHAT_LAYOUT);
export function applySidebarChatLayout(style,value,width){
 const shown=applyChatLayout(style,value,1,width,SIDEBAR_CHAT_LAYOUT);
 // The theme's author-specific text rules read these variables directly.
 // Keep font, color, weight and effects inherited from the global appearance.
 for(const author of ['assistant','user']){
  style.setProperty('--os-'+author+'-size',shown.textSize+'px');
  style.setProperty('--os-'+author+'-line',String(shown.lineHeight));
 }
 style.setProperty('--chat-max','100%');
 return shown;
}

// The scroll viewport ends above the entire input region, including attachments
// and queued messages. Measure against its parent: measuring the shortened
// scroller itself would create a ResizeObserver feedback loop.
export function bindChatBottomRoom(doc=globalThis.document){
 const win=doc?.defaultView,body=doc?.body;
 if(!win||!body||body.dataset.chatRoomBound)return null;
 body.dataset.chatRoomBound='true';
 let frame=0,settlement=0,observedAnchor=null,closed=false;
 const measure=()=>{
  frame=0;
  if(closed)return;
  const program=body.dataset.programAgent==='true',scroller=program?doc.querySelector('.program-recent'):doc.getElementById('conversation')||doc.getElementById('conversation-scroll')||doc.getElementById('chat-scroll')||doc.querySelector('.program-recent'),bar=doc.getElementById('bottom-bar');
  if(!scroller)return;
  const readingStyle=win.getComputedStyle(scroller),available=Math.max(0,scroller.clientHeight-(parseFloat(readingStyle.paddingTop)||0)-(parseFloat(readingStyle.paddingBottom)||0)),workHeight=available+'px';
  const box=scroller.parentElement.getBoundingClientRect(),cover=bar&&bar.checkVisibility?.()!==false&&!bar.hidden?bar.getBoundingClientRect():null;
  // Align the input to the real avatar, including theme padding, scrollbar
  // gutters and translated workspace insets. Do not guess a second left edge.
  const workRows=[...scroller.querySelectorAll('.chat-entry[data-work=true]')];
  const visible=node=>node&&node.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})!==false;
  const homeAnchor=!program&&doc.getElementById('eyra-trigger'),workAnchor=scroller.querySelector('.chat-entry[data-work=true] > .role-ring');
  const anchor=visible(homeAnchor)?homeAnchor:visible(workAnchor)?workAnchor:[...scroller.querySelectorAll('.chat-entry > .role-ring')].findLast(visible);
  if(anchor!==observedAnchor){if(observedAnchor)observer.unobserve(observedAnchor);observedAnchor=anchor;if(anchor)observer.observe(anchor);}
  // Returning from settings also animates the existing presence ancestors.
  // Their final position need not resize the viewport or the capped composer.
  // Refit once those finite transitions finish, never to their temporary edge.
  const animations=new Set();
  for(let node=anchor;node&&node!==body;node=node.parentElement)for(const animation of node.getAnimations?.()||[])if(animation.playState==='running'&&Number.isFinite(animation.effect?.getComputedTiming().iterations))animations.add(animation);
  const token=++settlement;
  if(animations.size)void Promise.allSettled([...animations].map(a=>a.finished)).then(()=>{if(!closed&&token===settlement)schedule();});
  let inputLeft=null;
  const axis=readingStyle.getPropertyValue?.('--chat-axis')?.trim(),avatarSize=readingStyle.getPropertyValue?.('--eyra-avatar')?.trim();
  if(cover&&bar.classList.contains('layered-chat-composer')&&body.dataset.chatExpanded!=='false'&&axis&&avatarSize&&scroller.checkVisibility?.()!==false){
   // Consume the very same column expression as the message grid. Briefs and
   // entering rings can shrink or move without moving the input's baseline.
   const reader=scroller.getBoundingClientRect(),left=parseFloat(win.getComputedStyle(bar).left);
   if(Number.isFinite(left))inputLeft='calc('+Math.round((left+reader.left+scroller.clientLeft+(parseFloat(readingStyle.paddingLeft)||0)-cover.left)*100)/100+'px + ('+axis+' - '+avatarSize+') / 2)';
  }else if(cover&&bar.classList.contains('layered-chat-composer')&&body.dataset.chatExpanded!=='false'&&!animations.size&&!anchor?.closest('[data-chat-moving=true]')&&(anchor||scroller.checkVisibility?.()===true)){
   // Before the first message, the avatar column already exists in the
   // retained reader. Use its actual content edge until an avatar is visible.
   const avatar=anchor?anchor.getBoundingClientRect():{left:scroller.getBoundingClientRect().left+scroller.clientLeft+(parseFloat(readingStyle.paddingLeft)||0),width:scroller.clientWidth},left=parseFloat(win.getComputedStyle(bar).left);
   if(avatar.width>0&&Number.isFinite(left)){
    inputLeft=Math.round((left+avatar.left-cover.left)*100)/100+'px';
   }
  }
  const room=cover&&cover.height?Math.max(0,Math.ceil(box.bottom-cover.top))+12:0;
  const value=room+'px';
  // Finish every geometry/style read before committing. These values belong
  // to their consumers, not body: footer animation must not wake unrelated
  // layout observers or invalidate the entire document's inherited style.
  const write=(node,key,value)=>{if(node&&node.style.getPropertyValue(key)!==value)node.style.setProperty(key,value);};
  if(!program)write(doc.getElementById('emergence'),'--chat-work-available-height',workHeight);
  for(const row of workRows)write(row,'--chat-work-available-height',workHeight);
  write(scroller,'--chat-bottom-inset',value);write(doc.getElementById('stage'),'--chat-bottom-inset',value);
  if(inputLeft!==null)write(bar,'--chat-input-left',inputLeft);
 };
 const schedule=()=>{if(!closed&&!frame&&!doc.hidden&&viewports.some(n=>!n.closest?.('[hidden]')))frame=win.requestAnimationFrame(measure);};
 const observer=new win.ResizeObserver(schedule);
 doc.addEventListener('visibilitychange',schedule);
 const viewports=[doc.getElementById('conversation'),doc.getElementById('conversation-scroll'),doc.getElementById('chat-scroll'),doc.querySelector?.('.program-recent')].filter(Boolean);
 const entries=new win.MutationObserver(records=>{if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.('.chat-entry'))))schedule();});
 for(const viewport of viewports){observer.observe(viewport);entries.observe(viewport,{childList:true,subtree:true,attributes:true,attributeFilter:['data-work','hidden']});}
 for(const id of ['bottom-bar','composer'])if(doc.getElementById(id))observer.observe(doc.getElementById(id));
 win.addEventListener('resize',schedule);
 const bodyObserver=new win.MutationObserver(records=>{
  if(records.some(r=>r.target.getAttribute(r.attributeName)!==r.oldValue))schedule();
 });
 bodyObserver.observe(body,{attributes:true,attributeOldValue:true,attributeFilter:['class','style','data-form','data-chat-expanded','data-program-agent']});
 const docEvents=['workspace-inset-change','os-scale','workspace-view-change','workspace-form-change','workspace-theme-change','workspace-chat-layout-settled'];
 for(const event of docEvents)doc.addEventListener(event,schedule);
 const settled=event=>{
  if(event.target?.closest?.('#bottom-bar,#composer,#conversation,#conversation-scroll,#chat-scroll,.program-recent,#emergence'))schedule();
 };
 doc.addEventListener('transitionend',settled,true);doc.addEventListener('animationend',settled,true);
 const close=()=>{
  if(closed)return;
  closed=true;settlement++;observedAnchor=null;
  if(frame){win.cancelAnimationFrame?.(frame);frame=0;}
  observer.disconnect();entries.disconnect();bodyObserver.disconnect();
  doc.removeEventListener('visibilitychange',schedule);
  win.removeEventListener('resize',schedule);
  win.removeEventListener('pagehide',close);
  for(const event of docEvents)doc.removeEventListener(event,schedule);
  doc.removeEventListener('transitionend',settled,true);
  doc.removeEventListener('animationend',settled,true);
  delete body.dataset.chatRoomBound;
 };
 win.addEventListener('pagehide',close,{once:true});
 schedule();
 return {close};
}

export const shownValue=(f,v)=>f.unit?v+' '+f.unit:f.step&&f.step<1?Number(v).toFixed(2):String(v);

// 外观滑杆和数字框共用同一个精确值。
export function slider(doc,f,value,onInput){
 const label=doc.createElement('label'),name=doc.createElement('span'),input=doc.createElement('input'),output=doc.createElement('output');
 label.className='slider-field';name.textContent=f.label;label.append(name,input,output);
 if(f.legacy){
  // look.mjs 的字段表仍包含旧版左右边距；隐藏它们可保持存储兼容，同时确保设置页只有一根正文宽度滑条。
  label.hidden=true;label.dataset.legacy='true';input.tabIndex=-1;input.setAttribute('aria-hidden','true');
 }
 Object.assign(input,{type:'range',min:String(f.min),max:String(f.max),step:'.01',value:String(value)});
 const precise=bindTidyRange(input,{...f,output,magnetic:false});
 const paint=v=>{input.value=String(v);precise.paint();fillRange(input);};
 input.oninput=()=>{const v=tidyValue(input.value,f);paint(v);onInput(v);};
 paint(value);
 return {label,input,paint,close(){precise.close?.();}};
}

// The home template leaves space for Eyra. A new contact window has no
// side panel to reserve. Keep every saved position, including 0 and 25,
// and never persist the centered fallback back into the home profile.
const homePosition=CHAT_LAYOUT.find(f=>f.key==='position').value;
export function contactChatLayout(profile){
 const saved=profile?.chatLayout;
 const position=saved?.position;
 const preset=profile?.version==='missing'&&position===homePosition;
 return position==null||!Number.isFinite(position)||preset?{...saved,position:50}:saved;
}

// Native conversations and group pages use their actual reading column width,
// including when previews open. The profile remains the single layout source.
export function bindChatSurface(root,getProfile){
 const doc=root.ownerDocument,win=doc.defaultView;
 root.classList.add('chat-viewport');
 // Sizes inherit from the shared body profile, so work-state theme rules can
 // still override them. Only margins depend on this surface's actual width.
 const refresh=()=>{
  if(root.classList.contains('layered-chat-content')){
   root.style.removeProperty('--chat-left');root.style.removeProperty('--chat-right');return;
  }
  const layout=normalizeChatLayout(contactChatLayout(getProfile()));
  const width=Math.round(layout.maxWidth*readViewportScale(doc.body)*2)/2;
  autoMargins(root.style,width,root.clientWidth,layout.position);
 };
 // Defer ResizeObserver margin writes to the next animation frame so
 // padding/scrollbar adjustments never trigger a synchronous ResizeObserver loop.
 let frame=0,closed=false;
 const schedule=()=>{
  if(closed||frame)return;
  if(typeof win.requestAnimationFrame==='function'){
   frame=win.requestAnimationFrame(()=>{frame=0;if(!closed)refresh();});
  }else refresh();
 };
 const observer=new win.ResizeObserver(schedule);observer.observe(root,{box:'border-box'});
 win.addEventListener('os-scale',refresh);refresh();
 return {refresh,close(){closed=true;if(frame){win.cancelAnimationFrame?.(frame);frame=0;}observer.disconnect();win.removeEventListener('os-scale',refresh);}};
}
