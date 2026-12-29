// AI-CHAIN: hub.library -> hub.map | 从产品源文件提取原件、状态与调用位置。只在显式审查时解析源码，普通桌面仅读目录。
import fs from 'node:fs';
import path from 'node:path';
import {parse} from '../依赖/acorn.mjs';
import {project,sha} from './project-sources.mjs';
import {collectSelectors,collectMotion} from './motion-inventory.mjs';

const kb='中枢/AIDEBUG/知识库/',lib=kb+'素材库/',guide='素材库/元件/档案/',manifest=lib+'全量索引.json';
const words={ui:'界面',motion:'动效',logic:'功能',review:'复核'};
const skipDirs=new Set(['.git','node_modules','__pycache__','vendor','third_party','third-party','test','tests','testdata','fixtures','runtime-bundle','依赖','知识库','.cache','coverage','.pytest_cache','local']);
const asset=/\.(?:avif|png|jpe?g|webp|gif|svg|ico|icns|woff2?|ttf|otf|wav|mp[34]|webm|ogg|cur)$/i;
const tags=new Set(('a abbr address area article aside audio b base bdi bdo blockquote body button canvas caption cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hgroup hr i iframe img input ins kbd label legend li main map mark menu meter nav noscript object ol optgroup option output p picture pre progress q rp rt ruby s samp search section select slot small source span strong sub summary sup table tbody td template textarea tfoot th thead time tr track u ul var video webview svg circle clippath defs desc ellipse g image line lineargradient marker mask path pattern polygon polyline radialgradient rect stop symbol text textpath tspan use foreignobject filter animate animatetransform animatemotion set').split(' '));
const script=/\.(?:[cm]?js|jsx|tsx?)$/i;
const types=/\.(?:[mc]?js|jsx|tsx?|css|html?|go|rs|py|vue|svelte|cpp|h|cs)$/i;
const legacy=p=>/^(?:程序\/|中枢\/库\/|核心\/[^/]+$)/.test(p);
const chunk=(s,len=128)=>{const t=String(s??'').replace(/(?:data:|https?:\/\/)[^\s'")]+/gi,'…').replace(/\s+/g,' ').trim();return t.length>len?t.slice(0,len-1)+'…':t};
const stable=(a,b)=>a<b?-1:a>b?1:0;
const parseFile=f=>JSON.parse(fs.readFileSync(project(f),'utf8').replace(/^\uFEFF/,''));
const sum=(list,f)=>list.reduce((a,b)=>a+f(b),0);
function *sources(dir,excluded){
 for(const ent of fs.readdirSync(project(dir),{withFileTypes:true}).sort((a,b)=>stable(a.name,b.name))){
  const p=dir+'/'+ent.name;
  if(ent.isSymbolicLink()||/^中枢\/AIDEBUG\/(?:material|motion)-inventory\.mjs$/.test(p)||skipDirs.has(ent.name)||p.endsWith('official/link/product/runtime')||p.startsWith('中枢/AIDEBUG/snapshots/')){excluded.push(p);continue}
  if(ent.isDirectory()){yield* sources(p,excluded);continue}
  if(!ent.isFile()||(!asset.test(p)&&!types.test(p)&&!/(?:\/(?:catalog|manifest|identity|roles|features|modules|tools)\.json)$/.test(p)))continue;
  if(/(?:_test\.go|[.-](?:test|spec)\.[cm]?js|\/test_[^/]*\.py|\.min\.[cm]?js)$/i.test(p)){excluded.push(p);continue}
  yield p;
 }
}
function group(p){
 if(legacy(p))return '旧原型';
 if(p.startsWith('中枢/UI/'))return '共用界面';
 if(p.startsWith('中枢/AIDEBUG/simulator/'))return '模拟器';
 if(p.startsWith('中枢/AIDEBUG/'))return '中枢与诊断';
 if(/^核心\/OS\/(?:AIDEBUG|scripts)\//.test(p))return '工程诊断';
 if(p.startsWith('核心/OS/SDK/'))return '扩展示例与接口';
 if(p.includes('/Client/Desktop/ui/')){
  const f=path.basename(p);
  for(const [prefix,key] of [[/^(chat|conversation|message|composer|brief|thought|layered|history|fold|eyra|turn|agent-|reply)/,'会话与输入'],[/^(dock|module|account|session|topbar|titlebar|menu|tooltip|surface|interaction)/,'顶栏与浮层'],[/^(settings|model|api|pool|profile|prompt|appearance|color|theme|onboarding)/,'偏好与模型'],[/^(group|contact|team|member|channel)/,'群组与联系人']])if(prefix.test(f))return key;
  return '桌面界面';
 }
 if(p.includes('/Client/Desktop/host/'))return '桌面宿主';
 if(p.includes('/Client/Desktop/'))return '窗口与资源';
 const program=p.match(/\/Program\/(?:official\/)?([^/]+)/)?.[1];
 if(program)return ({link:'Link 协同',os:'首页与工作电脑',browser:'浏览器',workspace:'Workspace 创作',code:'Code 编程',settings:'设置',contacts:'联系人',operations:'运营'})[program]||'程序框架';
 return p.includes('/Agent/')?'角色与协作':p.includes('/Tool/')?'工具与执行':/\/(Theme|Halo)\//.test(p)?'主题与光圈':p.includes('/Core/')?'核心与启动':'协议与服务';
}
function locator(text){
 const starts=[0];for(let i=0;i<text.length;i++)if(text[i]==='\n')starts.push(i+1);
 return at=>{let a=0,b=starts.length;while(a+1<b){const m=(a+b)>>1;if(starts[m]>at)b=m;else a=m}return [a+1,at-starts[a]+1]};
}
function walk(tree,visit){
 const stack=[tree];
 while(stack.length){
  const n=stack.pop();visit(n);
  for(const v of Object.values(n)){
   if(v?.type)stack.push(v);
   else if(Array.isArray(v))for(const k of v)if(k?.type)stack.push(k);
  }
 }
}
export function inspectMaterial(p,text){
 const records=[],loc=locator(text);
 function put(type,at,kind,name,detail=''){
  const [line,column]=loc(at);
  records.push({type,line,column,kind,name:chunk(name,204)||kind,...(detail?{detail:chunk(detail,216)}:{})});
 }
 const review=(at,label,anchor)=>put('review',at,label,anchor);
 function selectors(css,offset){
  collectSelectors(css,(at,name)=>{
   if(!name)return;
   put('ui',at+offset,name.startsWith('@')?'条件或定义':'样式',name);
   const begin=css.indexOf('{',at)+1,end=css.indexOf('}',begin);
   if(!begin||end<begin||end-begin>2200)return;
   const body=css.slice(begin,end);
   if(!body.includes('{')&&/outline(?:-style)?\s*:\s*(?:none|0)\b/i.test(body)&&!/(?:shadow|border|background|text-decoration)\s*:/.test(body))review(at+offset,'复核键盘焦点替代标记',name);
   if(/(?:model-display|model-slot|account-status|session-indicators|usage-anchor)/.test(name)&&/display\s*:\s*none/.test(body))review(at+offset,'复核入口隐藏条件',name);
  });
  for(const m of css.matchAll(/(--[\w-]+)\s*:\s*([^{};]+)/g))put('ui',offset+m.index,'变量',m[1],m[2]);
 }
 function markup(html,offset){
  for(const m of html.replace(/<!--[\s\S]*?-->/g,v=>' '.repeat(v.length)).matchAll(/<([a-z][\w:-]*)(?=[\s/>])((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi)){
   const tag=m[1].toLowerCase(),attrs=m[2];
   if(!tags.has(tag)&&!/^fe[a-z]+$/.test(tag)&&!tag.includes('-'))continue;
   if(tag==='ai-chain'||(script.test(p)&&tag.includes('-')&&!attrs.trim()&&!html.toLowerCase().includes('</'+tag+'>')))continue;
   const val=key=>new RegExp('\\s'+key+'\\s*=\\s*["\\x27]([^"\\x27]+)').exec(attrs)?.[1]||'';
   const name=tag+(val('id')?'#'+val('id'):'')+(val('class')?'.'+val('class').trim().split(/\s+/).join('.'):'');
   put('ui',offset+m.index,'标记',name,[val('role'),val('aria-label'),val('title'),val('type')].filter(Boolean).join(' · '));
   if(tag==='button'&&!/\s(?:aria-label(?:ledby)?|title|data-tip)\s*=/.test(attrs)&&/^\s*(?:<\/button>|<svg\b)/i.test(html.slice(m.index+m[0].length,m.index+m[0].length+48)))review(offset+m.index,'复核图标按钮名称',name);
  }
 }
 if(/\.css$/i.test(p))selectors(text,0);
 if(/\.(?:html?|svg|vue|svelte|go)$/i.test(p)){
  if(!p.endsWith('.go')||/<(?:html|body|div|button|svg)(?=[\s>])/i.test(text))markup(text,0);
  for(const x of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))selectors(x[1],x.index+x[0].indexOf('>')+1);
 }
 if(script.test(p)){
  let tree;
  for(const sourceType of ['module','script']){
   try{tree=parse(text,{ecmaVersion:'latest',sourceType,allowHashBang:true,allowReturnOutsideFunction:true});break}
   catch(err){if(sourceType==='script')review(err.pos||0,'脚本语法需人工解析',p)}
  }
  const code=n=>n?chunk(text.slice(n.start,Math.min(n.start+220,n.end))):'';
  if(tree)walk(tree,n=>{
   if(n.type==='ExportNamedDeclaration'||n.type==='ExportDefaultDeclaration'){
    const decl=n.declaration,names=[...(n.specifiers||[]).map(x=>code(x.exported)),...(decl?.declarations||[]).map(x=>code(x.id))];
    if(decl?.id)names.push(code(decl.id));
    for(const name of names.length?names:['default'])put('logic',n.start,'导出',name,(decl?.params||[]).map(code).join(', '));
   }
   if(n.type==='AssignmentExpression'){
    const lhs=code(n.left);
    if(/^(?:module\.)?exports(?:\.|$)/.test(lhs)){
     if(n.right.type==='ObjectExpression')for(const prop of n.right.properties)put('logic',prop.start,'公共接口',code(prop.key||prop.argument));
     else put('logic',n.start,'公共接口',lhs);
    }
    if(/\.(className|id|hidden|innerHTML|inert|disabled|ariaExpanded|tabIndex|on\w+|dataset\.[\w$]+|style\.[\w$]+)$/.test(lhs))put('ui',n.start,'动态状态',lhs,code(n.right));
   }
   if(n.type==='CallExpression'||n.type==='NewExpression'){
    const owner=code(n.callee),key=n.callee.property?.name||n.callee.name;
    if(/^(?:add|element|make|node|append|create|mount)$/.test(key)){
     const tag=n.arguments.slice(0,2).find(a=>a.type==='Literal'&&tags.has(a.value));
     if(tag)put('ui',n.start,'界面构造',owner,code(n));
    }
    if(/^(?:createElement(?:NS)?|querySelector(?:All)?|getElementById|setAttribute(?:NS)?|toggleAttribute|addEventListener|showModal|showOpenDialog|showMessageBox|BrowserWindow|WebContentsView|MenuItem|Tray|createWindow|setBounds|setWindowOpenHandler|insertCSS|createTextNode|setProperty|replaceChildren|attachShadow|insertAdjacentHTML|el|button|icon|svg|h|drawImage|fillText|strokeText)$/.test(key)||owner.includes('.classList.'))put('ui',n.start,'创建或交互',owner,code(n.arguments[key==='createElementNS'?1:0]));
    if(/(?:ipcMain|ipcRenderer|contextBridge|\.rpc\b|\.exposeInMainWorld|\.registerTool|\.invoke$|\.handle$|\.dispatchEvent$|\.emit$)/.test(owner))put('logic',n.start,'消息链路',owner,code(n.arguments[0]));
   }
   if(n.type==='TemplateElement'||(n.type==='Literal'&&typeof n.value==='string')){
    const raw=text.slice(n.start,n.end);
    if(/<[a-z][\w:-]*[\s/>]/i.test(raw))markup(raw, n.start);
    if(/(?:[.#][\w-]+|:root|@(?:media|keyframes))[^{}]{0,130}\{[^{}]*:[^{}]*\}/.test(raw))selectors(raw,n.start);
   }
  });
 }
 if(/\.(go|py|rs|cpp|h|cs)$/.test(p)){
  for(const m of text.matchAll(/^[\t ]*(?:func\s+(?:\([^\n)]*\)\s+)?|(?:async\s+)?def\s+|class\s+|type\s+|pub\s+(?:async\s+)?fn\s+)([\w$]+)([^\n{]{0,110})/gm)){
   if(m[1]==='init')continue;
   put('logic',m.index,'实现',m[1],m[2]);
  }
  for(const m of text.matchAll(/(?:case\s+|(?:HandleFunc|register|RegisterTool|@[\w.]+\.route)\s*\(\s*)["']([\w./:-]+)["']/g))put('logic',m.index,'协议分支',m[1]);
 }
 for(const m of collectMotion([{path:p,text}])){
  const {line,column,kind,label,name,detail,reduced,flags}=m;
  records.push({type:'motion',line,column,kind,label,name,detail,reduced,flags});
  if(flags.length)records.push({type:'review',line,column,kind:flags.join('，'),name});
 }
 return records.sort((a,b)=>a.line-b.line||a.column-b.column);
}

function loadLibrary(){
 const ui=parseFile(lib+'registry.json');
 const functions=parseFile(kb+'功能素材库/catalog.json');
 const refs=new Map();
 for(const c of ui.components)for(const f of [c.source,...(c.consumers||[])]){
  if(!refs.has(f))refs.set(f,{impl:[],uses:[]});
  refs.get(f)[c.source===f?'impl':'uses'].push(c.id);
 }
 return {ui,functions,refs};
}
const isFront=p=>/\.(?:css|html?|vue|svelte|svg)$/.test(p)||/(?:\/ui\/|\/web\/|\/renderer\/|^中枢\/UI\/)/.test(p);
export function scanMaterials(){
 const {ui,functions,refs}=loadLibrary(),excluded=[],files=[];
 const totals={ui:0,motion:0,logic:0,review:0},kinds={},byPath=new Map();
 const catalog=parseFile('核心/OS/Tool/catalog.json');
 for(const dir of ['中枢','核心','程序'])for(const p of sources(dir,excluded)){
  const abs=project(p),binary=asset.test(p)&&!p.endsWith('.svg');
  const text=binary?'':fs.readFileSync(abs,'utf8').replace(/\r\n/g,'\n');
  const rows=inspectMaterial(p,text);
  if(asset.test(p))rows.unshift({type:'ui',line:1,column:1,kind:'资源',name:path.basename(p),detail:fs.statSync(abs).size+' 字节'});
  if(isFront(p)&&!rows.some(r=>r.type==='ui'))rows.unshift({type:'ui',line:1,column:1,kind:'界面模块',name:path.basename(p)});
  const old=refs.get(p)||{impl:[],uses:[]};
  const imports=[];
  if(script.test(p)||/\.(?:css|html)$/.test(p)){
   for(const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\(\s*|@import\s+(?:url\()?|\b(?:src|href)=)["'](\.{1,2}\/[^'"?#]+)["'?#]/g)){
    const q=path.posix.normalize(path.posix.join(path.posix.dirname(p),m[1]));
    if(!imports.includes(q))imports.push(q);
   }
  }
  const label=legacy(p)?'旧原型':p.includes('/SDK/examples/')?'扩展示例':/\/(?:AIDEBUG|scripts|tools)\//.test(p)&&!isFront(p)?'工程工具':'产品与共享层';
  const file={path:p,group:group(p),label,old,imports,usedBy:[],rows,hash:binary?sha(fs.readFileSync(abs)):sha(text)};
  files.push(file);byPath.set(p,file);
 }
 for(const f of files)for(const dep of f.imports)byPath.get(dep)?.usedBy.push(f.path);
 for(const f of files){
  if(f.path==='核心/OS/Tool/catalog.json')for(const t of catalog)f.rows.push({type:'logic',kind:'内置工具',line:1,column:1,name:t.id,detail:[t.folder,...(t.aliases||[])].join(' · ')});
  if(!f.rows.length)f.rows.push({type:'logic',line:1,column:1,kind:'模块',name:path.basename(f.path)});
  for(const r of f.rows){totals[r.type]++;const k=r.type==='review'?'复核':r.kind;kinds[k]=(kinds[k]||0)+1}
 }
 const visual=files.filter(f=>f.rows.some(r=>r.type==='ui'||r.type==='motion'));
 const gaps=visual.filter(f=>!f.old.impl.length&&!f.old.uses.length);
 const stats={files:files.length,visual:visual.length,uiComponents:ui.components.length,implemented:visual.filter(f=>f.old.impl.length).length,consumerOnly:visual.filter(f=>!f.old.impl.length&&f.old.uses.length).length,unlisted:gaps.length,functions:functions.components.length,roles:functions.roles.length,tools:catalog.length,totals,kinds};
 return {stats,files,functions,excluded,ui,gaps};
}
const mention=s=>'\x60'+String(s).replace(/\x60/g,'｀')+'\x60';
function line(r){
 const name=(r.label||r.kind)+' '+r.name;
 return [r.line+'.'+r.column,name,r.detail,r.reduced,...(r.flags||[])].filter(Boolean).join('　').replace(/[\r\n\x60]/g,' ').trimEnd();
}
function pages(data){
 const docs=[],{stats:s,files,functions}=data;
 function add(file,title,kind,content,keys=[]){
  const body='# '+title+'\n\n'+content.trim()+'\n';
  if(Buffer.byteLength(body)>480*1024)throw Error('文档超限 '+title);
  docs.push({rel:guide+file+'.md',title,kind,keys,body});
 }
 const classes=[...new Set(files.map(f=>f.group))].sort(stable);
 const header=['本表按登记前的手工元件清单对照。实现、仅消费与未登记按源文件去重，不能用这些数目推断已验收的控件数。行列从 1 开始，精确实现以原件为准。','',
  '现有 '+s.uiComponents+' 个手工元件。发现 '+s.visual+' 份界面、素材或动效文件。其中 '+s.implemented+' 份登记过实现，'+s.consumerOnly+' 份只登记了消费关系，'+s.unlisted+' 份未列入原清单。新增来源均已按模块编目。','',
  '| 范围 | 界面与动效文件 | 原清单未列入 | 界面记录 | 动效记录 | 待核线索 |','| --- | --- | --- | --- | --- | --- |'];
 for(const g of classes){
  const all=files.filter(f=>f.group===g),counts=['ui','motion','review'].map(t=>sum(all,f=>f.rows.filter(r=>r.type===t).length));
  header.push('| '+[g,all.filter(f=>f.rows.some(r=>['ui','motion'].includes(r.type))).length,data.gaps.filter(f=>f.group===g).length,...counts].join(' | ')+' |');
  for(const t of Object.keys(words)){
   // Limit payload, line count and render work independently of the size of a module.
   const parts=[];let body='',size=0,keys=new Set();
   function finish(){if(body)parts.push({body,keys:[...keys]});body='';size=0;keys=new Set()}
   for(const f of all){
    const rows=f.rows.filter(r=>r.type===t);if(!rows.length)continue;
    const desc=[f.label,f.old.impl.length?'原登记实现 '+f.old.impl.join('、'):f.old.uses.length?'原登记消费 '+f.old.uses.join('、'):t==='logic'?'符号清单':'原清单未列入',
     f.usedBy.length?'直接引用 '+f.usedBy.slice(0,5).map(p=>path.basename(p)).join('、')+(f.usedBy.length>5?' 等 '+f.usedBy.length+' 处':''):''].filter(Boolean).join(' · ');
    const heading='\n## '+path.basename(f.path)+'\n\n'+mention(f.path)+'\n\n'+desc+'\n\n';
    for(let i=0;i<rows.length;){
     const segment=rows.slice(i,i+300);
     const piece=heading+'\x60\x60\x60text\n'+segment.map(line).join('\n')+'\n\x60\x60\x60\n';
     const bytes=Buffer.byteLength(piece);
     if(body&&size+bytes>135000)finish();
     body+=piece;size+=bytes;keys.add(path.basename(f.path));i+=segment.length;
    }
   }
   finish();
   for(const [i,part] of parts.entries()){
    const title=words[t]+' · '+g+(parts.length>1?' · '+(i+1):'');
    const intro=({ui:'标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。',motion:'按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。',logic:'实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。',review:'静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。'})[t];
    add(t+'-'+g+'-'+(i+1),title,t,intro+'\n\n行号.列号　类型　源符号或目标　参数或注意事项\n'+part.body,part.keys);
   }
  }
 }
 header.push('','## 已收录的动效类别','',Object.entries(s.kinds).filter(([k])=>/^[a-z]+$/.test(k)).map(([k,n])=>k+' '+n).join(' · '),'','## 阅读和复用','','在 UI 基建素材库查找“界面”“动效”或“复核”和模块名。每份清单直接展示位置与参数。手工元件保留原样件，批量发现的记录仍需在调用处验证。','',
 '工程工具、模拟器与早期原型分开标注。未把第三方依赖、测试夹具、运行数据纳入可复用材料。解析不到的脚本、运行期生成状态及原生系统界面需人工复核。');
 add('coverage','基建覆盖与原登记差异','overview',header.join('\n'));
 const gaps=['按文件列出旧元件清单未列作实现或消费的界面与动效来源。已登记文件中的新细节也保留在模块清单。'];
 for(const g of classes){
  const list=data.gaps.filter(f=>f.group===g);
  if(list.length)gaps.push('','## '+g+' · '+list.length+' 份','','\x60\x60\x60text',...list.map(f=>f.path),'\x60\x60\x60');
 }
 add('gaps','原 UI 库遗漏的文件','review',gaps.join('\n'));
 return docs;
}

function publish(data,write){
 const docs=pages(data),items=docs.map(({body,...d})=>({...d,digest:sha(body)}));
 const templates=[...data.functions.components,...data.functions.roles,...data.functions.tools].map(c=>({
  id:c.id,name:c.name,guide:(c.guide||kb+'功能素材库/角色与工具目录.md').slice(kb.length),exports:[c.source,...(c.exports||c.tools||[]),...(c.aliases||[])]
 }));
 const value={schema:'aieyra.materials/1',stats:data.stats,chapters:items,templates,
  files:data.files.map(f=>({path:f.path,hash:f.hash,group:f.group,rows:f.rows.length})),excluded:data.excluded};
 const changed=[];
 function emit(f,content){
  const name=project(f);
  if(fs.existsSync(name)){
   if(fs.lstatSync(name).isSymbolicLink())throw Error('不写入链接 '+f);
   if(fs.readFileSync(name,'utf8').replace(/\r\n/g,'\n')===content)return;
  }
  changed.push(f);
  if(!write)return;
  fs.mkdirSync(path.dirname(name),{recursive:true});
  const tmp=name+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,content,{flag:'wx'});fs.renameSync(tmp,name);
 }
 for(const entry of docs)emit(kb+entry.rel,entry.body);
 emit(manifest,JSON.stringify(value,null,1)+'\n');
 return {chapters:items.length,changed};
}
export function runMaterials(args){
 const flags=args.filter(a=>a.startsWith('--'));
 if(flags.some(f=>!['--json','--check','--write','--gaps','--all'].includes(f))||flags.includes('--write')&&flags.includes('--check'))throw Error('materials [关键词] [--json] [--all] [--gaps] [--write 或 --check]');
 const data=scanMaterials(),s=data.stats,terms=args.filter(a=>!a.startsWith('--')).map(x=>x.toLowerCase());
 const matches=str=>terms.every(t=>str.toLowerCase().includes(t)),out={...s};
 if(args.includes('--write')||args.includes('--check')){
  const result=publish(data,args.includes('--write'));
  Object.assign(out,result);
  if(args.includes('--check')&&result.changed.length)process.exitCode=1;
 }
 if(terms.length||args.includes('--all')||args.includes('--gaps')){
  const hits=[];let total=0;
  const hit=o=>{total++;if(hits.length<80||args.includes('--all'))hits.push(o)};
  if(!args.includes('--gaps'))for(const c of [...data.functions.components,...data.functions.roles,...data.functions.tools,...data.ui.components]){
   if(matches(JSON.stringify(c)))hit({type:'catalog',...c});
  }
  for(const file of args.includes('--gaps')?data.gaps:data.files){
   if(args.includes('--gaps')&&!terms.length){hit({path:file.path,group:file.group});continue}
   const prefix=[file.path,file.group,...file.old.impl,...file.old.uses].join(' ');
   for(const row of file.rows)if(matches(prefix+' '+words[row.type]+' '+row.type+' '+line(row)))hit({path:file.path,group:file.group,...row});
  }
  Object.assign(out,{total,hits});
 }
 if(args.includes('--json'))console.log(JSON.stringify(out,null,2));
 else {
  console.log('素材来源 '+s.files+' 份，界面或动效 '+s.visual+' 份。手工元件 '+s.uiComponents+' 项，原清单未列入 '+s.unlisted+' 份。');
  console.log('功能模板 '+s.functions+' 项，角色 '+s.roles+' 项，工具包 '+s.tools+' 个。'+Object.entries(s.totals).map(([k,n])=>words[k]+' '+n).join(' · '));
  if(out.changed)console.log('章节 '+out.chapters+'，'+(args.includes('--write')?'更新':'与现有索引不同')+' '+out.changed.length+' 份。');
  if(out.hits)console.log('命中 '+out.total+' 处。显示 '+out.hits.length+' 处。');
  for(const r of out.hits||[])console.log([r.path||r.source,r.line&&r.line+'.'+r.column,r.id||r.kind,r.name,r.detail].filter(Boolean).join('  '));
 }
}
