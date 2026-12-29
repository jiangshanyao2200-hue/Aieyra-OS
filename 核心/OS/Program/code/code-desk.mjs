// AI-CHAIN: code.canvas -> desktop.ipc | One Code surface, separate file and map permissions. | partners | partners.navigation
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';

const leaf=s=>s.split('/').at(-1);
const dir=s=>s.slice(0,s.lastIndexOf('/')+1);
const hash=s=>/^[0-9a-f]{64}$/i.test(s||'')?s:'';
// Parse only. Project scripts, package hooks and configuration will not run.
export async function syntaxProblem(path,text){
 const ext=path.split('.').at(-1).toLowerCase();
 if(!['mjs','cjs','js','json'].includes(ext))return null;
 const parser=ext==='json'?null:await import('../../../../中枢/依赖/acorn.mjs');
 try{
  if(!parser)JSON.parse(text);
  else parser.parse(text,{ecmaVersion:'latest',sourceType:ext==='cjs'?'commonjs':'module',allowHashBang:true});
  return {ok:true};
 }catch(error){
  if(!(error instanceof SyntaxError))throw error;
  const match=String(error.message).match(/line (\d+) column (\d+)/i);
  const line=error.loc?.line||Number(match?.[1])||1;
  const column=error.loc?error.loc.column+1:Number(match?.[2])||1;
  return {ok:false,line,column};
 }
}
const cleanError=e=>String(e?.message||e||'暂时无法读取项目').replace(/^Error invoking remote method.*?: Error: /,'');
// The conservative interval covers all changed lines on one side. Ambiguous
// insertions or overlapping ranges require an explicit manual resolution.
export function combineDraft(base,local,remote){
 if(local===remote||base===remote)return local;
 if(local===base)return remote;
 const lines=base.split('\n');
 function span(next){
  const rows=next.split('\n');
  let start=0,end=lines.length,tail=rows.length;
  while(start<end&&start<tail&&lines[start]===rows[start])start++;
  while(end>start&&tail>start&&lines[end-1]===rows[tail-1]){end--;tail--;}
  return {start,end,rows:rows.slice(start,tail)};
 }
 const [a,b]=[span(local),span(remote)].sort((x,y)=>x.start-y.start);
 if(a.end>b.start||a.start===b.start)return null;
 return [...lines.slice(0,a.start),...a.rows,...lines.slice(a.end,b.start),...b.rows,...lines.slice(b.end)].join('\n');
}
export function setupCodeDesk(root,api,{active,signal,refresh,board}){
 const doc=root.ownerDocument,win=doc.defaultView;
 const make=(parent,tag,cls,text)=>{
  const el=doc.createElement(tag);el.className=cls;
  if(text!=null)el.textContent=text;
  parent.append(el);return el;
 };
 const button=(parent,cls,label,fn)=>{
  const b=make(parent,'button',cls,label);b.type='button';b.onclick=fn;return b;
 };
 const icon=(parent,kind,label,fn)=>{
  const b=button(parent,'',null,fn);setControlIcon(b,kind,label);return b;
 };
 const panel=make(root,'section','code-desk');
 panel.hidden=true;panel.setAttribute('aria-label','项目编辑区');panel.dataset.canvasInput='';
 const head=make(panel,'header','desk-head');
 const toggle=icon(head,'folder','切换文件列表',()=>showFiles(panel.dataset.files!=='open'));
 const crumb=make(head,'bdi','desk-path','项目文件');
 const aria=button(head,'desk-aria','Aria 提案',()=>void fetchProposal());
 aria.title='查看当前项目中 Aria 提交的改动';
 const reload=icon(head,'restore','核对磁盘版本',()=>current&&loadFile({path:current.path,recheck:true}));
 const review=button(head,'desk-primary','预览改动',()=>void preview());
 const close=icon(head,'close','返回项目地图',()=>hide(true));
 close.classList.add('desk-close');
 const split=make(panel,'div','desk-split'),files=make(split,'aside','desk-files');
 const tabs=make(files,'div','desk-tabs');
 const modes=[['list','文件'],['search','代码'],['ranked','相关']];
 const tabButtons=modes.map(([v,label])=>button(tabs,'',label,()=>choose(v)));
 const form=make(files,'form','desk-form'),input=make(form,'input','desk-query');
 input.type='search';input.autocomplete='off';input.spellcheck=false;input.maxLength=128;
 const submit=make(form,'button','desk-go','查找');submit.type='submit';
 const hint=make(files,'div','desk-summary'),results=make(files,'div','desk-list');
 const recovery=make(results,'div','desk-recovery'),list=make(results,'div','desk-matches');
 const more=button(files,'desk-more','继续查找',()=>void search(true));
 const center=make(split,'div','desk-center'),empty=make(center,'div','desk-empty');
 const gate=make(empty,'strong',''),intro=make(empty,'span','');
 const grant=button(empty,'desk-primary','授权读取正文',()=>void authorize());
 const editor=make(center,'div','desk-editor'),diff=make(center,'div','desk-diff');
 const foot=make(panel,'footer','desk-foot'),msg=make(foot,'span','desk-message');
 msg.setAttribute('role','status');
 const pos=make(foot,'span','desk-pos'),fmt=make(foot,'span','desk-format');
 const actions=make(foot,'div','desk-actions');
 const undo=button(foot,'desk-undo','撤销保存…',()=>void preview(null,true));
 undo.title='先比较上次保存前的内容，确认后再写入';
 const diagnose=button(foot,'desk-diagnose','检查语法',()=>void checkSyntax());
 const reject=button(actions,'','退回提案',()=>void rejectProposal());
 const back=button(actions,'','继续编辑',()=>leaveReview());
 const commit=button(actions,'desk-primary','确认保存…',()=>void save());
 const drafts=new Map(),locations=new Map(),undoByFile=new Map();
 let view,scope,current,mode='list',target,previous,suspended=false,revision=0,round=0,queryId=0,loadId=0;
 let proposal=null,saving=false,preparing=false,cursor='',priorQuery='',changed=false,filterTimer;
 const live=(id)=>round===id&&active()&&!panel.hidden&&root.dataset.projectId===scope?.id;
 const key=path=>JSON.stringify([scope.id,scope.binding,path]);
 const tell=(s,problem=false)=>{msg.textContent=s;msg.title=s;msg.toggleAttribute('data-error',problem);};
 const showFiles=yes=>{panel.dataset.files=yes?'open':'closed';toggle.setAttribute('aria-expanded',String(yes));};
 const narrow=()=>panel.clientWidth<670;
 function sync(){
  const writing=!!proposal||saving;
  editor.inert=writing;
  editor.hidden=!current||writing;diff.hidden=!writing;empty.hidden=!!current;
  actions.hidden=!writing;back.disabled=saving;commit.disabled=saving||!proposal;
  review.hidden=writing;review.disabled=preparing||!current?.editable||!changed;
  reload.disabled=!current||writing||preparing;files.inert=writing||preparing;
  close.disabled=saving;toggle.disabled=writing;
  aria.hidden=writing||!scope?.read_content;aria.disabled=preparing;
  diagnose.hidden=writing||!current||!/\.(?:[cm]?js|json)$/i.test(current.path);diagnose.disabled=preparing;
  reject.hidden=!proposal?.fromAgent;reject.disabled=saving;
  undo.hidden=writing||!current?.editable||changed||!!current.conflict||undoByFile.get(key(current.path))?.version!==current.version;
  undo.disabled=preparing;
  crumb.textContent=current?.path||scope?.name||'项目文件';crumb.title=crumb.textContent;
  crumb.toggleAttribute('data-dirty',changed);
  fmt.textContent=current&&!writing?[current.editable?'UTF-8':'只读',current.bom?'BOM':'',current.eol].filter(Boolean).join(' · '):'';
  pos.hidden=writing;
 }
 async function call(action,fields={},ctx=scope){
  const data=await api.codeMap({id:ctx.id,action,binding:ctx.binding,selection:ctx.selection,...fields});
  if(data?.ok===false)throw Error(data.error?.message||data.error||'操作失败');
  return data;
 }
 function remember(){
  if(!current||!view)return;
  const k=key(current.path);
  if(locations.size>=64)locations.delete(locations.keys().next().value);
  locations.set(k,{offset:view.state.selection.main.head,scroll:view.scrollDOM.scrollTop});
  if(changed){
   const {conflict,...base}=current;
   drafts.set(k,{base,text:view.state.doc.toString(),merge:current.merge});
  }
  else drafts.delete(k);
 }
 function checkDrafts(){
  if(saving||preparing||view?.composing)throw Error('Code 正在编辑或核对保存，请稍后再切换。');
  remember();
  if(drafts.size)throw Error('Code 有 '+drafts.size+' 份未保存的草稿。按 Ctrl+Shift+F 查看本窗口草稿，保存或放弃后再切换。');
 }
 // Draft actions live only in the explicitly opened editor. Revalidate
 // scope before showing paths and the exact snapshot before forgetting one.
 function recover(id){
  recovery.replaceChildren();
  if(!drafts.size||!live(id))return;
  make(recovery,'strong','desk-dir','本窗口未保存 · '+drafts.size);
  let i=0;
  for(const [k,entry] of drafts){
   const [project,binding,path]=JSON.parse(k);
   const allowed=scope.read_content&&scope.id===project&&scope.binding===binding;
   const row=make(recovery,'div','desk-recovery-row');
   i++;
   if(allowed){
    const openDraft=button(row,'desk-file',null,()=>{if(live(id))void loadFile({path,recheck:true});});
    make(openDraft,'bdi','','打开 '+path);openDraft.title=path;
   }else make(row,'span','desk-dir','其他授权下的草稿 '+i);
   button(row,'','放弃草稿…',()=>{
    if(!live(id)||saving||proposal||preparing)return;
    row.replaceChildren();
    make(row,'span','desk-dir','只放弃这份草稿？磁盘文件保持不变。');
    button(row,'','保留草稿',()=>recover(id)).focus();
    button(row,'','确认放弃这份草稿',()=>{
     if(!live(id)||saving||proposal||preparing||drafts.get(k)!==entry)return;
     if(current&&key(current.path)===k){
      tell('当前文件正在编辑，请返回画布后再核对草稿。',true);return;
     }
     drafts.delete(k);locations.delete(k);recover(id);selectFile(current?.path);
    });
   });
  }
 }
 function discard(){
  const item=proposal;proposal=null;
  back.textContent='继续编辑';commit.textContent='确认保存…';
  if(item?.preview_id)void call('document_discard',{preview_id:item.preview_id}).catch(()=>{});
  diff.replaceChildren();
 }
 function unmount(){
  remember();view?.destroy();view=null;current=null;changed=false;pos.textContent='';
  editor.replaceChildren();discard();preparing=false;
 }
 function hide(focus=false){
  if(panel.hidden)return;
  previous={id:scope?.id,path:current?.path};
  suspended=!focus;round++;queryId++;loadId++;clearTimeout(filterTimer);
  unmount();panel.hidden=true;delete root.dataset.editing;scope=null;target=null;
  recovery.replaceChildren();results.prepend(recovery);list.replaceChildren();input.value='';hint.textContent='';tell('');crumb.textContent='';crumb.title='';
  if(focus)root.querySelector('.code-viewport')?.focus({preventScroll:true});
 }
 function welcome(allowed){
  gate.textContent=allowed?'选择项目文件':'当前仅查看项目结构';
  intro.textContent=allowed?'按路径查找文件，或切换到代码与相关检索。':'授权后可查看项目正文。编辑会先生成差异，保存前再次确认。';
  grant.hidden=allowed;files.inert=!allowed;toggle.disabled=!allowed;
  if(!allowed){
   // Keep a revoked draft discardable without exposing the old path or text.
   if(recovery.childElementCount)empty.append(recovery);
   showFiles(false);
  }
 }
 async function authorize(){
  const id=round,ctx=scope;grant.disabled=true;
  try{
   const reply=await call('allow_content',{},ctx);
   if(!live(id)||reply?.cancelled)return;
   refresh();await open(target);
  }catch(e){if(live(id))tell(cleanError(e),true);}
  finally{grant.disabled=false;}
 }
 async function open(initial){
  if(!active()||saving)return;
  if(!panel.hidden)hide();
  const id=++round;
  scope={id:root.dataset.projectId};if(!scope.id)return;
  suspended=false;target=initial;panel.hidden=false;root.dataset.editing='true';showFiles(true);
  sync();welcome(false);grant.hidden=true;gate.textContent='正在核对项目权限';intro.textContent='';
  try{
   const status=await call('document_status');
   if(!live(id))return;
   if(!status.connected)throw Error('请先关联本机目录');
   Object.assign(scope,status);recover(id);
   if(!status.read_content){welcome(false);return;}
   sync();welcome(true);showFiles(true);
   choose('list',false);
   const pick=initial?.path?initial:!drafts.size&&previous?.id===scope.id&&previous.path?previous:null;
   if(initial?.proposal)await fetchProposal();
   else if(pick)await loadFile(pick);
   else input.focus({preventScroll:true});
  }catch(e){if(live(id)){
   if(!scope.read_content){recover(id);welcome(false);grant.hidden=true;}
   gate.textContent='项目暂不可用';tell(cleanError(e),true);
  }}
 }
 function choose(next,focus=true){
  mode=next;clearTimeout(filterTimer);
  for(let i=0;i<modes.length;i++)tabButtons[i].setAttribute('aria-pressed',String(mode===modes[i][0]));
  input.placeholder=mode==='list'?'筛选项目路径':mode==='ranked'?'中英文相关片段':'搜索代码内容';
  input.setAttribute('aria-label',input.placeholder);
  if(mode==='list'||input.value.trim())void search();
  else{queryId++;hint.textContent=mode==='ranked'?'按相关度排列候选片段':'每个文件显示代表命中';list.replaceChildren();more.hidden=true;}
  if(focus){input.focus();input.select();}
 }
 form.onsubmit=e=>{e.preventDefault();void search();};
 input.oninput=()=>{
  clearTimeout(filterTimer);queryId++;cursor='';more.hidden=true;list.replaceChildren();
  if(mode==='list')filterTimer=setTimeout(()=>void search(),180);
  else hint.textContent='按回车查找';
 };
 async function search(append=false){
  if(!scope?.read_content||panel.hidden||proposal)return;
  const query=input.value.trim(),id=round,n=++queryId;
  if(!append){cursor='';list.replaceChildren();priorQuery=query;}
  if(priorQuery!==query)return;
  more.hidden=true;
  if(!query&&mode!=='list'){hint.textContent='输入关键词后按回车';return;}
  hint.textContent='正在查找…';
  try{
   const res=await call(mode==='list'?'document_list':'document_search',{query,cursor,ranked:mode==='ranked'});
   if(!live(id)||n!==queryId||res.binding!==scope.binding)return;
   const entries=res.files||res.matches||[];
   let folder=null;
   for(const row of entries){
    const path=row.path;
    if(mode==='list'&&folder!==dir(path)){
     folder=dir(path);const label=make(list,'bdi','desk-dir',folder||'项目根目录');label.title=folder;
    }
    const b=button(list,'desk-file',null,()=>void loadFile(row));b.title=path;b.dataset.path=path;
    make(b,'bdi','',leaf(path));if(row.line)make(b,'small','',String(row.line));
    if(mode!=='list'&&dir(path))make(b,'bdi','desk-parent',dir(path));
    if(row.snippet)make(b,'span','desk-snippet',row.snippet);
    b.toggleAttribute('data-dirty',current?.path===path?changed:drafts.has(key(path)));
    if(current?.path===path)b.setAttribute('aria-current','true');
   }
   cursor=res.cursor||res.coverage?.next_cursor||'';
   more.hidden=!cursor;
   const count=list.querySelectorAll('.desk-file').length,partial=!!(cursor||res.coverage?.truncated||res.coverage?.skipped||res.coverage?.unread||res.coverage?.partial_documents);
   const scopeNote=mode==='list'?'索引文件':mode==='ranked'?'相关候选':'匹配文件';
   hint.textContent=(count?scopeNote+' · '+count:partial?'本页未命中':'当前索引未命中')+(partial?' · 部分范围':'')+(mode!=='list'?' · 磁盘版':'');
  }catch(e){if(live(id)&&n===queryId){hint.textContent=cleanError(e);more.hidden=true;}}
 }
 function selectFile(path){
  for(const b of list.querySelectorAll('.desk-file')){
   if(b.dataset.path===path)b.setAttribute('aria-current','true');
   else b.removeAttribute('aria-current');
   b.toggleAttribute('data-dirty',b.dataset.path===path?changed:drafts.has(key(b.dataset.path)));
  }
 }
 function jump(line,stored){
  const d=view.state.doc;
  const anchor=line?d.line(Math.min(d.lines,Math.max(1,Number(line)||1))).from:Math.min(stored?.offset||0,d.length);
  view.dispatch({selection:{anchor},scrollIntoView:true});
  if(!line&&stored)view.scrollDOM.scrollTop=stored.scroll;
 }
 async function checkSyntax(){
  if(!view||!current||view.composing||proposal)return;
  const id=round,rev=revision;
  try{
   const r=await syntaxProblem(current.path,view.state.doc.toString());
   if(!live(id)||rev!==revision||proposal||!r)return;
   if(r.ok){tell('当前草稿语法通过 · 未执行代码');return;}
   const where=view.state.doc.line(Math.min(view.state.doc.lines,r.line));
   view.dispatch({selection:{anchor:Math.min(where.to,where.from+r.column-1)},scrollIntoView:true});view.focus();
   tell('语法错误 · 第 '+r.line+' 行，第 '+r.column+' 列',true);
  }catch{if(live(id)&&rev===revision)tell('本地语法检查暂不可用',true);}
 }
 async function loadFile(row){
  if(!scope?.read_content||proposal||saving||preparing)return;
  const id=round,load=++loadId;
  if(current?.path===row.path&&!row.recheck&&!row.sha256){
   if(row.line)jump(row.line);
   if(narrow())showFiles(false);
   view.focus();return;
  }
  tell('正在核对文件…');
  try{
   const [file,cm]=await Promise.all([
    call('document_read',{path:row.path,expected_sha:hash(row.sha256)}),
    import('../../Client/Desktop/ui/vendor/codemirror.mjs')
   ]);
   if(!live(id)||load!==loadId||proposal||saving||preparing)return;
   if(file.binding!==scope.binding||file.path!==row.path||typeof file.text!=='string')throw Error('来源已变化，请重新查找');
   unmount();
   const k=key(file.path),draft=drafts.get(k);
   recovery.replaceChildren();
   if(undoByFile.get(k)?.version!==file.version)undoByFile.delete(k);
   const conflict=draft&&file.version!==draft.base.version&&draft.text!==file.text;
   current=conflict?draft.base:file;
   const text=draft?.text??file.text;
   changed=text!==current.text;
   const {EditorView,EditorState,basicSetup,keymap,indentWithTab,markdown}=cm;
   const extensions=[basicSetup,keymap.of([indentWithTab]),EditorView.lineWrapping,
    EditorView.contentAttributes.of({'aria-label':'源码 · '+file.path,spellcheck:'false',autocorrect:'off',autocapitalize:'off'}),
    EditorState.readOnly.of(!current.editable),EditorView.editable.of(!!current.editable),
    EditorView.updateListener.of(update=>{
     if(view!==update.view)return;
     const head=update.state.selection.main.head,l=update.state.doc.lineAt(head);
     pos.textContent='行 '+l.number+' · 列 '+(head-l.from+1);
     if(update.docChanged){
      revision++;changed=update.state.doc.toString()!==current.text;
      if(!changed)drafts.delete(key(current.path));
      sync();selectFile(current.path);
      tell(current?.conflict?'磁盘版已变化。草稿保留，须先比较版本。':changed?'本窗口有未保存的修改':'与打开时一致',!!current?.conflict);
     }
    })];
   if(/\.(md|markdown)$/i.test(file.path))extensions.push(markdown());
   revision++;sync();
   view=new EditorView({parent:editor,state:EditorState.create({doc:text,extensions})});
   jump(conflict?null:row.line,locations.get(k));
   selectFile(file.path);if(narrow())showFiles(false);
   if(conflict){
    current={...current,conflict:file,merge:draft.merge?.version===file.version?draft.merge:undefined};
    review.textContent='比较版本';
    tell('磁盘内容已改变，当前显示保留的草稿。',true);
   }else{
    review.textContent='预览改动';
    tell(changed?'已恢复本窗口草稿':row.receipt?'已打开当前版本，历史行号仅供定位':file.editable?'已核对磁盘版本':'此文件仅可查看');
   }
   if(!row.recheck)view.focus();
  }catch(e){
   if(live(id)&&load===loadId){
    const message=cleanError(e);tell(message,true);
    if(!current){gate.textContent='无法打开此文件';intro.textContent=message;}
   }
  }
 }
 function part(title,text,kind){
  const group=make(diff,'section','desk-change '+kind);
  make(group,'h4','',title);
  make(group,'pre','',text||'（空）');
 }
 function leaveReview(){
  if(saving)return;
  discard();back.textContent='继续编辑';commit.textContent='确认保存…';sync();
  tell(changed?'已保留草稿':'');view?.focus();
 }
 async function fetchProposal(){
  if(!scope?.read_content||proposal||saving||preparing)return;
  const id=round;
  try{
   tell('正在查找 Aria 的待审改动…');
   const {proposal:item}=await call('document_proposal');
   if(!live(id)||proposal||saving||preparing)return;
   if(!item){tell('当前项目没有待审提案');return;}
   if(drafts.has(key(item.path))||changed&&current?.path===item.path){
    tell('提案文件存在个人草稿，请先核对并处理草稿。',true);return;
   }
   await loadFile({path:item.path,sha256:item.sha256,line:item.change.line});
   if(!live(id)||proposal||saving||preparing)return;
   if(!current||current.path!==item.path||changed||current.version!==item.version||!current.editable){
    tell('提案与当前文件不匹配，请让 Aria 重新核对。',true);return;
   }
   await preview(item);
  }catch(e){if(live(id))tell(cleanError(e),true);}
 }
 async function rejectProposal(){
  const item=proposal;
  if(!item?.fromAgent||saving)return;
  try{
   const result=await call('document_proposal_discard',{proposal_id:item.fromAgent});
   if(item!==proposal)return;
   leaveReview();tell(result.discarded?'已退回提案，文件未改动':'提案已过期，文件未改动');
  }catch(e){if(item===proposal)tell(cleanError(e),true);}
 }
 async function preview(agent=null,reverting=false){
  if(!current?.editable||(!changed&&!agent&&!reverting)||preparing||saving||proposal||view.composing)return;
  const prior=reverting&&undoByFile.get(key(current.path));
  if(reverting&&(!prior||changed||current.conflict||prior.version!==current.version))return;
  const id=round,rev=revision;
  if(current.conflict){
   const combined=combineDraft(current.text,view.state.doc.toString(),current.conflict.text);
   proposal={compare:true,combined};
   sync();showFiles(false);
   make(diff,'h3','','磁盘版本已变化');
   make(diff,'p','',combined===null?'双方修改有重叠。请手动合并下方内容，之后仍需重新预览。':'改动位于不同的行，可合并后重新预览。此处不会写入磁盘。');
   part('打开时',current.text,'base');part('磁盘现有版本',current.conflict.text,'old');part('本窗口草稿',view.state.doc.toString(),'next');
   if(combined===null){
    const manual=make(diff,'textarea','desk-manual');
    manual.setAttribute('aria-label','手动合并结果');manual.spellcheck=false;
    manual.placeholder='从上方复制需要保留的内容，输入合并结果';
    manual.value=current.merge?.text??'';
    manual.oninput=()=>{
     current.merge={version:current.conflict.version,text:manual.value};
     commit.disabled=!manual.value||manual.value===current.conflict.text;
    };
    manual.oninput();
    proposal.manual=manual;
   }
   commit.textContent='合并并重新预览';return;
  }
  preparing=true;sync();tell('正在核对改动与入口…');
  try{
   const text=prior?prior.text:agent?.text??view.state.doc.toString();
   const check=await syntaxProblem(current.path,text).catch(()=>({unavailable:true}));
   if(!live(id)||revision!==rev)return;
   const result=await call('document_preview',{path:current.path,text,
    version:current.version,buffer_revision:String(rev),proposal_id:agent?.proposal_id,dependencies:prior?prior.dependencies:agent?.dependencies});
   if(!live(id)||revision!==rev){
    if(live(id)){tell('草稿已变化，请重新预览');void call('document_discard',{preview_id:result.preview_id}).catch(()=>{});}
    return;
   }
   if(!result.preview_id||!result.request_id||!result.change)throw Error('未取得有效预览');
   proposal={...result,fromAgent:agent?.proposal_id,reverting,text};sync();showFiles(false);
   if(agent)back.textContent='稍后处理';
   if(reverting){back.textContent='取消撤销';commit.textContent='确认撤销…';}
   const change=result.change,dep=result.dependencies||[];
   make(diff,'h3','',(reverting?'撤销上次保存':agent?'Aria 提案':'改动预览')+' · 第 '+change.line+' 行起');
   if(check)make(diff,'p',check.ok?'':'desk-warning',check.ok?'本地语法通过 · 未执行代码':check.unavailable?'当前环境未完成语法检查':'语法错误 · 第 '+check.line+' 行，第 '+check.column+' 列。保存前请核对。');
   make(diff,'p','',dep.length?'提交前还会核对 '+dep.length+' 个关联文件。':'本次核对当前文件。未找到可确认的关联入口。');
   if(result.scope)make(diff,'p','',result.scope);
   if(dep.length)make(diff,'p','desk-sources',dep.map(r=>r.path).join('  ·  '));
   part('移除',change.before,'old');part('写入',change.after,'next');
   tell('核对差异后再保存');diff.scrollTop=0;back.focus();
  }catch(e){if(live(id)){
   if(reverting)undoByFile.delete(key(current.path));
   tell(cleanError(e)+(reverting?'。已停止撤销，请核对磁盘版本。':'。可核对磁盘版本，草稿会保留。'),true);
  }}
  finally{if(live(id)){preparing=false;sync();}}
 }
 async function save(){
  if(!proposal||saving||!current||!active())return;
  if(proposal.compare){
   if(!current.conflict?.editable){tell('当前磁盘版本仅可阅读',true);return;}
   const merged=proposal.combined??proposal.manual.value;
   current=current.conflict;
   view.dispatch({changes:{from:0,to:view.state.doc.length,insert:merged}});
   changed=view.state.doc.toString()!==current.text;
   leaveReview();review.textContent='预览改动';
   remember();await preview();return;
  }
  const id=round,path=current.path,item=proposal;
  saving=true;sync();tell('等待本机确认…');
  try{
   let result,recovered=false;
   try{
    result=await call('document_apply',{preview_id:item.preview_id,request_id:item.request_id});
    if(!result?.cancelled&&(!result?.saved||!result.verified||result.path!==path||!result.version||
      (item.sha256&&(result.sha256!==item.sha256||result.request_id!==item.request_id||result.binding!==scope?.binding))))throw Error('需要核实写入结果');
   }catch(error){
    if(!live(id)||!item.sha256)throw error;
    tell('正在核对原请求，未再次提交…');
    const receipt=await call('document_receipt',{path,expected_sha:item.sha256,request_id:item.request_id}).catch(()=>null);
    if(!live(id))return;
    if(receipt?.state==='changed')throw Error('原保存已完成，当前磁盘版本已改变或不可用');
    if(receipt?.state!=='current'||!receipt.saved||!receipt.verified||!receipt.version||
       receipt.binding!==scope.binding||receipt.request_id!==item.request_id||receipt.path!==path||receipt.sha256!==item.sha256)throw error;
    result=receipt;recovered=true;
   }
   if(!live(id))return;
   if(result.cancelled){tell('已取消保存，草稿未改动');return;}
   const k=key(path);
   undoByFile.delete(k);
   if(!item.reverting){
    if(undoByFile.size>=8)undoByFile.delete(undoByFile.keys().next().value);
    undoByFile.set(k,{version:result.version,text:current.text,dependencies:item.dependencies});
   }
   if(item.fromAgent||item.reverting){
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:item.text}});
   }
   current={...current,version:result.version,sha256:result.sha256,reference:result.reference,text:item.text};
   changed=view.state.doc.toString()!==current.text;
   drafts.delete(k);
   discard();selectFile(path);refresh();
   tell(changed?'已保存预览版本，仍有未保存的修改':(recovered?'已通过原请求核实 · ':'')+(item.reverting?'已撤销并回读文件':'已保存并回读文件')+' · 未运行项目测试');view.focus();
  }catch(e){
   if(live(id)){discard();tell(cleanError(e)+'。请先核对磁盘版本，未自动重试。',true);}
  }finally{saving=false;if(live(id))sync();}
 }
 panel.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault();e.stopPropagation();void preview();
  }else if(e.key==='Escape'&&!e.defaultPrevented&&!e.target.closest('.cm-panels,.cm-tooltip')&&!saving){
   e.preventDefault();e.stopPropagation();
   if(proposal)leaveReview();else hide(true);
  }
 },{signal});
 doc.addEventListener('keydown',e=>{
  if(active()&&(root.dataset.mapped||drafts.size)&&!e.defaultPrevented&&!e.isComposing&&(e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='f'&&!doc.querySelector('dialog:modal')){
   if(panel.hidden&&e.target.closest?.('input,textarea,[contenteditable=true]'))return;
   e.preventDefault();e.stopPropagation();
   void (async()=>{
    if(panel.hidden)await open();
    if(scope?.read_content&&!proposal&&!preparing){showFiles(true);choose('search');}
   })();
  }
 },{signal,capture:true});
 signal.addEventListener('abort',()=>{hide();drafts.clear();undoByFile.clear();locations.clear();panel.remove();},{once:true});
 return {checkDrafts,suspend:()=>hide(),observe(data){
  if(suspended&&active()&&previous?.id===root.dataset.projectId&&data?.connected&&data.content){void open(previous);return;}
  if(panel.hidden||!scope?.read_content)return;
  if(!data?.connected||!data.content){hide();suspended=false;return;}
  const id=round,ctx=scope;
  void call('document_status').then(status=>{
   if(live(id)&&(!status.read_content||status.binding!==ctx.binding||status.selection!==ctx.selection)){hide();suspended=false;}
  }).catch(()=>{if(live(id))hide();});
 }};
}
