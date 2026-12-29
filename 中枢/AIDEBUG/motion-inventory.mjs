// 素材 token.motion · 验收 appearance.reduced · 动效定义、使用点、取消与停绘线索。仅解析传入源码，不执行应用代码。
import {parse} from '../依赖/acorn.mjs';

const labels={
 keyframes:'关键帧',animation:'样式动画',transition:'样式过渡',initial:'入场初态',timing:'时间与曲线令牌',
 waapi:'浏览器动画',shared:'共用动效',scroll:'平滑滚动',view:'视图转场',frame:'逐帧调度',canvas:'画布入口',
 native:'窗口动效',svg:'矢量动画',cancel:'中断与停绘',policy:'动效偏好',unparsed:'未解析脚本'
};
const brief=(s,max=180)=>{
 const text=String(s??'').replace(/\s+/g,' ').replace(/(?:data:|https?:\/\/)[^'")\s]+/gi,'…').trim();
 return text.length>max?text.slice(0,max-1)+'…':text;
};
const propRE=/^(?:-(?:webkit|moz)-)?(transition|animation)(?:-[a-z-]+)?$/i;
const motionClass=/(?:^|[^\w-])(?:prefers-reduced-motion|reduce-motion|reduced-motion)(?=[^\w-]|$)/i;
const layout=/(?:^|[\s,{'"(])(?:width|height|(?:min|max)-(?:width|height)|top|left|right|bottom|inset|margin|padding|gap|flex-basis|font-size|grid-template-(?:columns|rows))(?=[\s:,;)}'"]|$)/i;
const heavy=/(?:^|[\s,{'"(])(?:filter|backdrop-filter|box-shadow|text-shadow|clip-path|mask-image)(?=[\s:,;)}'"]|$)/i;
const disabled=/^(?:none|initial|unset|0(?:s|ms)?)(?:\s*!\s*important)?$/i;
function checks(value){
 const flags=[];
 if(/\b(?:infinite|Infinity)\b/.test(value))flags.push('循环，复核隐藏后停绘');
 if(layout.test(value))flags.push('布局变化，复核重排与命中');
 if(heavy.test(value))flags.push('绘制变化，复核长帧');
 return flags;
}
function propertyKind(prop,value){
 const type=propRE.exec(prop)?.[1];
 if(type)return type.toLowerCase();
 if(prop==='scroll-behavior'&&/\bsmooth\b/i.test(value))return 'scroll';
 if(prop==='caret-animation')return 'animation';
 if(prop.startsWith('--')&&(/(?:^|[\s,(])(?:\d*\.)?\d+(?:ms|s)\b|\b(?:cubic-bezier|steps|linear)\s*\(/i.test(value)||
    /(?:duration|delay|ease|motion|transition|animation|speed|timing)/i.test(prop)&&/\bvar\(/.test(value)))return 'timing';
}
function style(at,target,prop,value,add,hint=''){
 const kind=propertyKind(prop,value);if(!kind)return;
 const off=kind!=='timing'&&!/(?:delay|timing-function|fill-mode)$/.test(prop)&&(disabled.test(value)||/^(?:paused|manual)\b/.test(value));
 const flags=off||kind==='timing'?[]:checks(value);
 if(kind==='transition'&&/(?:^|,)\s*all(?:\s|,|$)/i.test(value))flags.push('全属性过渡，复核无关属性');
 add(at,kind,kind==='timing'?prop:target,prop+' · '+value,off?'此处停用或暂停':hint,flags);
}

// Tokenize only structural delimiters, preserving source offsets. Strings,
// comments, URLs, calc(), data URIs and bracketed selectors may contain braces.
export function collectSelectors(text,onRule){css(text,0,()=>{},'',onRule);}
function css(source,offset,add,inline='',onRule){
 const code=source.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,m=>m.startsWith('/*')?' '.repeat(m.length):m);
 const hint=motionClass.test(code)?'同段样式含降动效条件':'';
 const stack=[{target:inline,hint}],head=()=>stack.at(-1);
 let start=0,depth=0,quote='';
 function declaration(end){
  const token=code.slice(start,end),match=/^\s*([-\w]+)\s*:\s*([\s\S]*?)\s*$/.exec(token);
  const block=head();
  if(!match||!block.target)return;
  const [,prop,value]=match,at=offset+start+token.indexOf(prop);
  if(block.frames){block.frames.props.add(prop);return;}
  if(block.initial)block.props.add(prop+' '+value);
  style(at,block.target,prop,value,add,block.hint);
 }
 for(let i=0;i<=code.length;i++){
  const ch=code[i];
  if(ch==='\\'){i++;continue;}
  if(quote){if(quote===ch)quote='';continue;}
  if(ch==='"'||ch==="'"){quote=ch;continue;}
  if(ch==='('||ch==='['){depth++;continue;}
  if(ch===')'||ch===']'){depth=Math.max(0,depth-1);continue;}
  if(depth)continue;
  if(ch==='{'){
   const parent=head(),prelude=code.slice(start,i),selector=prelude.trim();
   const at=offset+start+prelude.search(/\S|$/);
   onRule?.(at,selector);
   const block={at,target:selector.startsWith('@')?parent.target:selector,hint:parent.hint,
    initial:parent.initial,frames:parent.frames,props:new Set()};
   const key=selector.match(/^@(?:-\w+-)?keyframes\s+(.+)$/i);
   if(key){
    block.key=key[1].replace(/^['"]|['"]$/g,'');
    block.frames={props:block.props,steps:[]};
   }else if(block.frames)block.frames.steps.push(selector);
   if(/^@starting-style\b/i.test(selector))block.initial=true;
   if(/^(?:@(?:view-transition|scroll-timeline))\b/i.test(selector))
    add(at,'view',selector,'样式转场或时间轴',block.hint);
   if(motionClass.test(selector)){
    block.hint=/no-preference|:not\([^)]*\.reduce-motion/.test(selector)?'选择条件排除降动效':'选择条件含降动效';
    if(/^@media\b/.test(selector))add(at,'policy',selector,'系统动效偏好',block.hint);
   }
   stack.push(block);start=i+1;
  }else if(ch===';'||ch==='}'||i===code.length){
   declaration(i);start=i+1;
   if(ch==='}'&&stack.length>1){
    const b=stack.pop();
    if(b.key){
     const props=[...b.props].join(', ');
     add(b.at,'keyframes',b.key,props+' · '+b.frames.steps.join(' → '),b.hint,checks(props));
    }else if(b.initial&&b.props.size)add(b.at,'initial',b.target,[...b.props].join(', '),b.hint);
   }
  }
 }
}

const scriptCue=/animat|motion|transition|smooth|frameRate|drawImage|OffscreenCanvas|getContext|setOpacity|setBounds|canvas|VideoFrameCallback|startViewTransition|(?:scroll|view)Timeline|moveWorkspace|setInterval|\.cssText/i;
const keyOf=n=>n?.name??n?.value;
const camelToCss=s=>String(s).replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const browserEffects=new Set(['animate','Animation','KeyframeEffect','ScrollTimeline','ViewTimeline']);
const schedules=new Set(['requestAnimationFrame','requestVideoFrameCallback','setAnimationLoop']);
const stops=new Set(['cancelAnimationFrame','cancelVideoFrameCallback','cancelMotion']);
const shared=new Set(['animateUI','moveWorkspace']);
const nativeProps=new Set(['setFrameRate','setOpacity','setAnimationBehavior']);
function script(source,offset,add){
 if(!scriptCue.test(source))return;
 let root;
 try{
  root=parse(source,{ecmaVersion:'latest',sourceType:'module',allowReturnOutsideFunction:true,allowHashBang:true});
 }catch{
  try{root=parse(source,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true,allowHashBang:true});}
  catch(err){
   add(offset+(err.pos||0),'unparsed','脚本','无法静态解析，保留原位置','未知',['手工核对语法或模板']);
   return;
  }
 }
 const aliases=new Map();
 for(const n of root.body){
  if(n.type==='ImportDeclaration'&&/(?:^|\/)motion\.m?js$/.test(n.source.value))
   for(const spec of n.specifiers)if(spec.imported)aliases.set(spec.local.name,spec.imported.name);
 }
 const raw=n=>n?source.slice(n.start,n.end):'';
 const short=n=>n?brief(source.slice(n.start,Math.min(n.start+320,n.end)),110):'';
 const safe=n=>n?.type==='Literal'&&typeof n.value==='string'&&n.value.length>86?'…':short(n);
 const hint=/prefers-reduced-motion|reduce-motion|\b(?:motionAllowed|reducedMotion|shouldReduceMotion|reduceMotion|motionEnabled|observeMotion|isReducedMotion|motion)\s*[\s.(?]/.test(source)?'同文件含动效偏好线索':'';
 const role=n=>keyOf(n?.property)??n?.name;
 const sheet=n=>n?.type==='MemberExpression'&&role(n)==='style';
 function declaration(node,target,property,value){
  const prop=camelToCss(property);
  const v=value?.type==='Literal'?String(value.value):raw(value);
  if(property==='textContent'&&!/@keyframes|animation\s*:|transition\s*:/.test(v))return;
  if(prop==='css-text'||prop==='text-content'){
   const src=raw(value);
   if(/^['"\x60]/.test(src))css(src.slice(1,-1),offset+value.start+1,add,prop==='css-text'?target:'');
  }else if(v!==''&&propertyKind(prop,v))style(offset+node.start,target,prop,v,add,hint);
 }
 function call(n,owner){
  const callee=n.callee,fn=role(callee),name=callee.type==='Identifier'?aliases.get(fn)??fn:fn;
  const args=n.arguments,[arg,second]=args,target=callee.object,at=offset+n.start;
  const emit=(kind,detail,flags=[],why=hint)=>add(at,kind,(owner?owner+' · ':'')+short(callee),detail,why,flags);
  if(shared.has(name)||browserEffects.has(name)&&!(name==='animate'&&!target)){
   const engine=shared.has(name),a=name==='animateUI'?1:0;
   const frames=raw(args[a]),opts=raw(args[a+1]);
   const flags=checks(frames+' '+opts);
   if(!engine&&owner!=='animateUI')flags.push('直接动画，核对打断与恢复');
   const meta=name==='moveWorkspace'?'工作区换位':brief(opts||'默认参数',110)+' · '+brief(frames,96);
   emit(engine?'shared':'waapi',meta,flags,engine?'共用动效入口':hint);
  }else if(schedules.has(name)){
   if(name==='setAnimationLoop'&&arg?.type==='Literal'&&arg.value===null)emit('cancel','停止动画循环');
   else{
    const callback=arg?.type==='Identifier'?arg.name:arg?.type==='MemberExpression'?safe(arg):'内联回调';
    const loop=name==='setAnimationLoop'||!!owner&&owner===callback;
    emit('frame',callback+(loop?' · 循环调度':' · 帧调度，可能只做布局'),loop?['循环，复核隐藏后停绘']:[]);
   }
  }else if(stops.has(name))emit('cancel',safe(arg));
  else if(name==='startViewTransition')emit('view','视图过渡');
  else if(['scroll','scrollTo','scrollBy','scrollIntoView'].includes(name)&&/\bsmooth\b/.test(raw(arg)))emit('scroll',safe(arg));
  else if(nativeProps.has(name)||name==='setBounds'&&(second?.value===true||/setOpacity\s*\(/.test(source))){
   emit('native',name==='setBounds'?'窗口边界 · '+safe(arg):safe(arg));
  }else if(name==='setInterval'&&arg&&/\.(?:setOpacity|setBounds|animate|drawImage|fillRect|clearRect|render)\s*\(/.test(raw(arg))){
   emit('frame','绘制间隔 · '+safe(second)+' ms',['循环，复核隐藏后停绘']);
  }else if(name==='getContext'&&(!arg||arg.type!=='Literal'||/^(?:2d|webgl2?|experimental-webgl|bitmaprenderer|webgpu)$/.test(arg.value))||
    name==='OffscreenCanvas'||name==='createElement'&&arg?.value==='canvas'||name==='transferControlToOffscreen'){
   emit('canvas',name==='getContext'?safe(arg):'创建画布');
  }else if(['motionAllowed','observeMotion','setupMotion'].includes(name)||name==='matchMedia'&&/prefers-reduced-motion/.test(raw(arg))){
   emit('policy','系统或程序动效偏好');
  }else if(name==='setProperty'&&sheet(target)&&typeof arg?.value==='string'&&second){
   declaration(n,short(target.object),arg.value,second);
  }else if(name==='assign'&&sheet(arg)){
   for(const obj of args.slice(1))for(const field of obj.properties??[])
    if(field.key)declaration(field,short(arg.object),keyOf(field.key),field.value);
  }else if(name==='setAttribute'&&arg?.value==='style'&&second)declaration(n,short(target),'cssText',second);
 }
 function visit(node,owner,parent){
  if(!node?.type)return;
  if(/^(?:FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(node.type))
   owner=node.id?.name||parent?.id?.name||keyOf(parent?.key)||parent?.left?.name||owner;
  if(node.type==='CallExpression'||node.type==='NewExpression')call(node,owner);
  else if(node.type==='AssignmentExpression'&&node.left.type==='MemberExpression'){
   const lhs=node.left,prop=role(lhs);
   if(sheet(lhs.object)||prop==='textContent'&&/style|sheet|css/i.test(short(lhs.object)))
    declaration(lhs,short(lhs.object.object??lhs.object),prop,node.right);
  }else if(node.type==='Property'&&keyOf(node.key)==='style'&&node.value.type==='ObjectExpression'){
   for(const p of node.value.properties)if(p.key)declaration(p,owner||'style',keyOf(p.key),p.value);
  }else if(node.type==='TemplateElement'||node.type==='Literal'&&typeof node.value==='string'){
   const value=node.type==='TemplateElement'?node.value.raw:node.value;
   if(/<style\b|<[^<>]*\bstyle\s*=|<animate\w*\b/i.test(value)){
    const from=node.start+(node.type==='Literal'?1:0);
    markup(source.slice(from,node.end),offset+from,add,false);
   }
  }else if(node.type==='TaggedTemplateExpression'&&role(node.tag)==='css'){
   css(source.slice(node.quasi.start+1,node.quasi.end-1),offset+node.quasi.start+1,add);
  }
  for(const k in node){
   const next=node[k];
   if(Array.isArray(next)){for(const child of next)visit(child,owner,node);}
   else if(next?.type)visit(next,owner,node);
  }
 }
 visit(root,'',null);
}

// Match the script body as a single span so text inside script examples is
// never interpreted as sibling markup. Do not evaluate inline scripts.
function markup(source,offset,add,scripts=true){
 const stripped=source.replace(/<!--[\s\S]*?-->/g,m=>' '.repeat(m.length));
 const tags=/<(style|script)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<([a-z][\w:-]*)\b((?:[^'">]|'[^']*'|"[^"]*")*)>/gi;
 for(const m of stripped.matchAll(tags)){
  const at=offset+m.index;
  if(m[1]){
   const start=at+m[1].length+m[2].length+2;
   if(/^style$/i.test(m[1]))css(m[3],start,add);
   else if(scripts&&!/type\s*=\s*["'](?:application\/(?:ld\+)?json|importmap|text\/(?:template|html))/.test(m[2]))script(m[3],start,add);
   continue;
  }
  const tag=m[4],attrs=m[5],inline=/\sstyle\s*=\s*(["'])([\s\S]*?)\1/i.exec(attrs);
  const id=attrs.match(/\sid\s*=\s*(["'])(.*?)\1/i)?.[2],name=id?tag+'#'+id:tag;
  if(inline)css(inline[2],at+1+tag.length+inline.index+inline[0].length-inline[2].length-1,add,name);
  if(/^animate(?:Transform|Motion|Color)?$/i.test(tag)||/^set$/i.test(tag)&&/\bdur\s*=/.test(attrs)){
   const params=[...attrs.matchAll(/\b(attributeName|begin|dur|repeatCount|calcMode|type)\s*=\s*(["'])(.*?)\2/gi)].map(p=>p[1]+' '+p[3]).join(' · ');
   add(at,'svg',name,params,'',/\bindefinite\b/.test(params)?['循环，复核隐藏后停绘']:[]);
  }else if(/^canvas$/i.test(tag))add(at,'canvas',name,'画布元素');
 }
}

function locationIndex(text){
 const starts=[0];for(let i=0;i<text.length;i++)if(text.charCodeAt(i)===10)starts.push(i+1);
 return at=>{
  let lo=0,hi=starts.length;
  while(lo+1<hi){const mid=(lo+hi)>>>1;if(starts[mid]<=at)lo=mid;else hi=mid;}
  return {line:lo+1,column:at-starts[lo]+1};
 };
}

/**
 * Static evidence only. A frame callback may just perform layout, and a canvas
 * can be static. File-local hints do not establish inherited theme or runtime
 * policy. The caller owns the source boundary and filters tests and vendors.
 */
export function collectMotion(files){
 const rows=[];
 for(const {path,text} of files){
  if(typeof text!=='string'||!text||typeof path!=='string')continue;
  const ext=path.split('.').pop().toLowerCase();
  const isScript=/^(?:[cm]?js|jsx|ts|tsx)$/.test(ext);
  if(isScript&&!scriptCue.test(text))continue;
  if(!isScript&&!/^(?:css|html?|svg|go)$/.test(ext))continue;
  if(ext==='go'&&!/<(?:style|script|animate|canvas)\b|\bstyle\s*=/i.test(text))continue;
  const position=locationIndex(text),local=[];
  function add(at,kind,name,detail,hint='',flags=[]){
   local.push({path,...position(at),kind,label:labels[kind],name:brief(name||labels[kind],145),detail:brief(detail),
    reduced:hint||'需检查引用处或主题',flags});
  }
  if(ext==='css')css(text,0,add);
  else if(isScript)script(text,0,add);
  else markup(text,0,add);
  local.sort((a,b)=>a.line-b.line||a.column-b.column);
  for(const item of local)rows.push(item);
 }
 return rows;
}
