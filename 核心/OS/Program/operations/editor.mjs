// AI-CHAIN: operations.entry -> operations.canvas | Explicit edits and manual server samples.
import {kinds,accents,sources,parseNumbers,serverSample,fmt,pct,stamp,margin} from './operations-data.mjs';
import {makeModuleEditor} from './module-editor.mjs';
export function createEditor(ui,{panel,api,save,board,view,context,focus,close,copy,viewport,say,reload,directory,currentRevision}){
 const {doc,el,btn,ctrl,icon}=ui;
 let epoch=0,rev,origin;
 function hide(){
  const id=++epoch;const canFocus=viewport.isConnected&&!viewport.closest('[hidden]');
  panel.hidden=true;panel.style.width='';panel.style.height='';delete panel.dataset.spatialCard;panel.replaceChildren();
  if(canFocus){
   if(origin?.isConnected&&!origin.closest('[hidden]'))origin.focus({preventScroll:true});
   else viewport.focus({preventScroll:true});
  }
  origin=null;close();
  return id;
 }
 function show(title,subtitle=''){
  if(panel.hidden)origin=doc.activeElement;
  const id=++epoch;rev=board().revision;
  panel.hidden=false;panel.setAttribute('aria-label',title);
  const h=el('div','ops-side-title');h.append(el('strong','',title),ctrl('关闭详情','close',hide));
  const error=el('div','ops-msg');error.hidden=true;error.setAttribute('role','alert');
  const body=el('div','ops-side-body');if(subtitle)body.append(el('p','ops-muted',subtitle));
  panel.replaceChildren(h,body,error);panel.scrollTop=0;
  h.lastChild.focus({preventScroll:true});
  return {body,id,current:()=>id===epoch,error,revision:rev};
 }
 function action(s,label,task,cls='ops-primary',symbol){
  const b=btn(label,async()=>{
   if(b.disabled||!s.current())return;b.disabled=true;s.error.hidden=true;
   try{await task();}catch(e){if(s.current()){s.error.hidden=false;s.error.textContent=e.message||'请重试';}}
   finally{b.disabled=false;}
  },cls,symbol);return b;
 }
 function field(parent,label,name,value='',type='text',options=null){
  const row=el('label','ops-field'),node=el(options?'select':type==='textarea'?'textarea':'input');
  if(options)for(const [id,text] of Object.entries(options)){const option=el('option','',text);option.value=id;node.append(option);}
  if(node.tagName==='INPUT')node.type=type;
  node.name=name;node.autocomplete='off';node.value=value??'';
  if(!options)node.maxLength=type==='textarea'?9000:120;
  row.append(el('span','',label),node);parent.append(row);return node;
 }
 const buttons=(s,...nodes)=>{const f=el('div','ops-buttons');f.append(...nodes);s.body.append(f);return f;};
 function confirmRemove(s,label,task){
  let ready=false;const b=action(s,label,async()=>{
   if(!ready){ready=true;b.textContent='确认'+label;return;}
   await task();
  },'ops-danger');return b;
 }
 const modules=makeModuleEditor(ui,{show,field,action,buttons,hide,save,focus,board,api,picker,edit,rev:()=>rev,currentEpoch:()=>epoch,view,context,servers,say,reload});
 function projects(){
  const s=show('运营项目','每个项目有独立的画布区域。拖动区域名称可以移动整组区块。');
  buttons(s,btn('新建项目',()=>project(),'ops-primary','plus'));
  for(const p of board().projects){
   const choice=btn(p.name,()=>{hide();focus(p);},'ops-choice','folder');choice.append(el('small','',p.widgets.length+' 个区块'),icon('open'));s.body.append(choice);
  }
 }
 function project(p){
  const s=show(p?'项目设置':'新建项目',p?'项目区域和区块布局一起保存。':'可用于门店、网站、网店或其他业务。');
  const name=field(s.body,'项目名称','name',p?.name);name.placeholder='例如 南山店运营';name.maxLength=48;
  const submit=action(s,p?'保存修改':'创建项目',async()=>{
   const value=name.value.trim();if(!value)throw Error('请填写项目名称');
   const b=await save({action:p?'update_project':'add_project',project_id:p?.id,name:value},rev);
   if(!s.current())return;
   hide();const q=b.projects.find(a=>a.name===value);focus(q);
   if(!p)picker(q);
  });
  buttons(s,submit);name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit.click();};
  if(p){
   if(directory())s.body.append(el('small','ops-muted','项目成果目录'),el('code','ops-note ops-folder',directory()+'\\项目\\p-'+p.id));
   s.body.append(btn('关联服务器',()=>servers(p),'ops-choice','server'),action(s,'复制运营简报',()=>copy(p),'ops-choice','copy'));
   buttons(s,confirmRemove(s,'移除项目',async()=>{await save({action:'remove_project',project_id:p.id},rev);if(s.current()){hide();focus();}}));
   s.body.append(el('p','ops-muted','移除后此区域及区块将从画布消失。服务器档案和原始数据仍会保留。'));
  }
  name.focus();
 }
 function picker(p){
  const s=show('添加区块',p.name);
  const grid=el('div','ops-library');
  const ways=el('div','ops-connect');
  for(const [label,hint,iconName,run] of [
   ['导入经营数据','CSV、表格或 JSON','import',()=>modules.importData(p)],
   ['接入业务平台','ERP、网店与服务接口','connect',()=>modules.platform(p)],
   ['设计 HTML 区块','布局、字段与操作','module',()=>modules.design(p)],
   ['服务器管理','关联主机与采样','server',()=>servers(p)]
  ]){
   const b=btn(label,run,'ops-way',iconName);b.append(el('small','',hint));ways.append(b);
  }
  s.body.append(ways,action(s,'建立服务器状态面板',async()=>{
   const b=await save({action:'setup_server',project_id:p.id},rev);
   if(s.current()){hide();focus(b.projects.find(a=>a.id===p.id));}
  },'ops-choice','server'),el('h3','','常用区块'));
  for(const [kind,title] of Object.entries(kinds))if(kind!=='module')grid.append(btn(title,()=>edit(p,null,{kind,title}),'ops-pick',kind));
  s.body.append(grid,btn('用 JSON 设计区块',()=>edit(p,null,{kind:'metric',title:'新指标'},true),'ops-choice','edit'));
  const templates=board().projects.flatMap(q=>q.widgets.map(w=>[q,w]));
  if(templates.length){
   const d=el('details');d.append(el('summary','','从现有区块复制'));
   for(const [q,w] of templates){
    const {id,ref,previous,pending,...spec}=w;
    if(w.binding&&q.id!==p.id)continue;
    if(w.module){spec.module={...w.module,rows:[]};}
    d.append(btn(q.name+' · '+w.title+(w.module?' · 仅复制设计':''),()=>w.module?modules.design(p,null,spec):edit(p,null,spec),'ops-choice',w.kind));
   }
   s.body.append(d);
  }
  s.body.append(el('p','ops-muted','也可以在聊天里告诉 Orin 项目和指标，例如“给南山店添加一张客流趋势图”。'));
 }
 function edit(p,w,initial,code=false){
  const s=show(w?'编辑区块':'设计区块',p.name);
  let spec={...(initial||w)};delete spec.id;delete spec.pending;delete spec.ref;delete spec.previous;
  if(w?.module){
   const m=w.module;
   s.body.append(el('p','ops-note',m.columns.join(' · ')),el('small','ops-muted',(m.rows?.length||0)+' 条记录 · '+(m.feed?.name||'本地数据')));
   if(w.pending)s.body.append(btn('核对待办',()=>modules.approve(p,w),'ops-review','open'));
   else{
    s.body.append(btn('编辑布局与对接',()=>modules.design(p,w),'ops-choice','module'),btn('更新数据',()=>modules.importData(p,w),'ops-choice','import'));
    if(w.previous)buttons(s,action(s,'切回上一版',async()=>{await save({action:'undo_module',project_id:p.id,widget_id:w.id},rev);if(s.current())hide();},'ops-inline'));
   }
   const link=el('div','ops-buttons');
   for(const kind of ['metric','trend','bars'])link.append(btn(kinds[kind],()=>edit(p,null,{kind,title:kinds[kind],binding:{widget_id:w.id,field:m.columns.at(-1)}}),'ops-inline','plus'));
   s.body.append(el('h3','','用这些数据创建'),link);
   ordering(p,w,s);return;
  }
  const form=el('div','ops-form'),preview=el('div','ops-preview');
  const collect=()=>{
   const a=Object.fromEntries([...form.querySelectorAll('[name]')].map(n=>[n.name,n.value.trim()]));
   if(code){
    const v=JSON.parse(a.json);
    if(!v||typeof v!=='object'||!Object.hasOwn(kinds,v.kind)||typeof v.title!=='string'||v.id!==undefined)throw Error('请提供 kind 和 title，移除 id');
    if(v.series&&(!Array.isArray(v.series)||v.series.length>120||!v.series.every(Number.isFinite)))throw Error('series 必须是数值列表');
    if(v.labels&&(!Array.isArray(v.labels)||v.labels.length>120||!v.labels.every(x=>typeof x==='string')))throw Error('labels 必须是文字列表');
    return v;
   }
   const v={kind:spec.kind,title:a.title,accent:a.accent};
   if(a.source?.startsWith('data:'))v.binding={widget_id:a.source.slice(5),field:a.column,label:a.axis||'',reduce:a.reduce||'sum'};
   else if(a.source)v.source=a.source;
   if(a.note)v.note=a.note;
   if(a.unit)v.unit=a.unit;
   if(a.width==='full')v.wide=true;
   if(a.value){v.value=Number(a.value);if(!Number.isFinite(v.value))throw Error('请填写有效数值');}
   if(a.goal)v.goal=Number(a.goal);
   if(a.series)v.series=parseNumbers(a.series);
   if(a.labels)v.labels=a.labels.split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
   return v;
  };
  const redraw=()=>{
   try{preview.replaceChildren(view(p,collect(),{...context(p),preview:true}));}
   catch{preview.replaceChildren(el('p','ops-muted','填写完整后显示预览'));}
  };
  const mode=btn('',()=>{
   try{spec=collect();code=!code;s.error.hidden=true;build();}
   catch(e){s.error.hidden=false;s.error.textContent=e.message;}
  },'ops-inline');
  function build(){
   form.replaceChildren();mode.textContent=code?'返回表单':'编辑 JSON';
   if(code){
    const json=field(form,'区块规格','json',JSON.stringify(spec,null,2),'textarea');
    json.rows=8;json.spellcheck=false;json.className='ops-code';
    form.append(el('small','','使用声明式区块。只渲染受支持的字段，禁止嵌入脚本、凭据或网络地址。'));
   }else{
    const name=field(form,'区块名称','title',spec.title);name.maxLength=48;
    const k=spec.kind;
    if(['metric','trend','bars'].includes(k)){
     const available=k==='metric'?{...sources}:{manual:'手动填写',requests:sources.requests};
     for(const x of p.widgets)if(x.module)available['data:'+x.id]='本项目 · '+x.title;
     const source=field(form,'数据来源','source',spec.binding?'data:'+spec.binding.widget_id:spec.source||'manual','',available);
     source.onchange=()=>{spec={kind:k,title:name.value,source:source.value,wide:form.querySelector('[name=width]').value==='full',accent:form.querySelector('[name=accent]').value};build();};
     if(source.value.startsWith('data:')){
      const x=p.widgets.find(q=>q.id===source.value.slice(5));
      if(x?.module?.columns?.length){
       const options=Object.fromEntries(x.module.columns.map(c=>[c,c]));
       field(form,'数值列','column',spec.binding?.field||x.module.columns.at(-1),'',options);
       if(k==='metric')field(form,'统计方式','reduce',spec.binding?.reduce||'sum','',{sum:'合计',avg:'平均值',last:'最后一行',count:'记录数'});
       else field(form,'横轴标签','axis',spec.binding?.label||'','',{'':'使用行号',...options});
       field(form,'单位','unit',spec.unit).maxLength=12;
      }
     }else if(!spec.source||spec.source==='manual'){
      if(k==='metric')field(form,'当前值','value',spec.value,'number');
      else{
       field(form,'数值 · 逗号分隔','series',spec.series?.join(', ')).placeholder='420, 512, 486, 655';
       field(form,'标签 · 每行一个，可选','labels',spec.labels?.join('\n'),'textarea');
      }
      field(form,'单位','unit',spec.unit).maxLength=12;
     }
     if(k==='metric'){
      field(form,'目标值 · 可选','goal',spec.goal,'number');
      field(form,'说明','note',spec.note);
     }
    }
    if(k==='note')field(form,'内容','note',spec.note,'textarea').maxLength=800;
    if(k==='list')field(form,'每行一项','labels',spec.labels?.join('\n'),'textarea');
    if(!['new_api','groups'].includes(k))field(form,'卡片宽度','width',spec.wide?'full':'auto','',{auto:'自动排列',full:'整行'});
    field(form,'图表颜色','accent',spec.accent||'mint','',accents);
   }
   redraw();
  }
  const submit=action(s,w?'保存区块':'添加到画布',async()=>{
   const v=collect();if(!v.title)throw Error('请输入区块名称');
   const b=await save({action:w?'update_widget':'add_widget',project_id:p.id,widget_id:w?.id,spec:v},rev);
   if(!s.current())return;hide();const q=b.projects.find(a=>a.id===p.id);focus(q);
   if(v.kind==='server'&&!q.bound)await servers(q);
  });
  form.oninput=redraw;s.body.append(form,mode,preview);build();
  buttons(s,submit,btn('返回',()=>w?hide():picker(p),'ops-inline'));
  if(w)ordering(p,w,s);
 }
 function ordering(p,w,s){
   const idx=p.widgets.findIndex(a=>a.id===w.id);
   const shift=i=>async()=>{await save({action:'move_widget',project_id:p.id,widget_id:w.id,index:i},rev);if(s.current())hide();};
   const up=action(s,'前移',shift(idx-1),'ops-inline','up'),down=action(s,'后移',shift(idx+1),'ops-inline','down');
   up.disabled=idx===0;down.disabled=idx===p.widgets.length-1;
   buttons(s,up,down,confirmRemove(s,'移除区块',async()=>{await save({action:'remove_widget',project_id:p.id,widget_id:w.id},rev);if(s.current())hide();}));
 }
 async function serverCall(request){
  const result=await api.serverDesk(request);
  if(!result?.ok)throw Error(result?.error||'服务器管理暂不可用');
  return result;
 }
 function register(p,alias){
  const s=show('添加 SSH 档案','仅添加你有权管理的服务器。凭据由本机服务器管理保存，不进入区块或对话。');
  const name=field(s.body,'显示名称','name',alias?.alias||p.name),host=field(s.body,'服务器地址','host',alias?.host||''),port=field(s.body,'SSH 端口','port',String(alias?.port||22),'number'),user=field(s.body,'用户名','user',alias?.user||'');
  const auth=field(s.body,'身份验证','auth','agent','',{agent:'本机 SSH Agent',key:'本机私钥',password:'密码'});
  let key='';
  const pick=action(s,'选择私钥文件',async()=>{
   const result=await serverCall({action:'chooseKey'});
   if(result.path){key=result.path;pick.textContent='已选择 '+key.split(/[\\/]/).pop();}
  },'ops-choice','folder');
  s.body.append(pick);
  const secret=field(s.body,'密码或私钥口令','secret','','password');secret.autocomplete='new-password';secret.maxLength=8192;
  auth.onchange=()=>{secret.value='';key='';pick.textContent='选择私钥文件';pick.hidden=auth.value!=='key';secret.parentElement.hidden=auth.value==='agent';};
  if(alias?.needsKey){auth.value='key';auth.onchange();s.body.append(el('p','ops-muted','配置指定了私钥。请在本机独立选择对应的文件。'));}
  else if(alias?.key_path){auth.value='key';auth.onchange();key=alias.key_path;pick.textContent='已选择 '+key.split(/[\\/]/).pop();}
  else auth.onchange();
  buttons(s,action(s,'保存并关联',async()=>{
   const credentials={action:'save',name:name.value.trim(),host:host.value.trim(),port:Number(port.value),user:user.value.trim(),auth:auth.value,key_path:key,secret:secret.value};
   secret.value='';
   const result=await serverCall(credentials);
   if(!s.current())return;
   try{await bind(p,result.server.id,s);}
   catch{throw Error('档案已保存，项目关联未完成。请返回，从已有档案选择，避免重复添加。');}
  }),btn('返回',()=>servers(p),'ops-inline'));
 }
 async function bind(p,id,s){
  const b=await save({action:'bind_server',project_id:p.id,server:id},rev);
  if(s.current())await servers(b.projects.find(q=>q.id===p.id));
 }
 async function servers(p){
  const s=show('服务器与探针',p.name+' · 只有点击采样时才连接服务器。');
  const pending=p.widgets.find(w=>w.kind==='server'&&w.pending);
  if(pending){
   const notice=el('div','ops-toolbar');
   notice.append(el('strong','',pending.pending.id==='attach'?'待选择档案 · 尚未连接':'待确认只读采样'),
    action(s,'拒绝请求',async()=>{
     await save({action:'resolve_action',project_id:p.id,widget_id:pending.id,action_id:pending.pending.id},rev);
     if(s.current())hide();
    },'ops-danger'));
   s.body.append(notice);
  }
  const loading=el('p','ops-muted','正在读取本机档案…');s.body.append(loading);
  let rows;
  try{rows=(await serverCall({action:'list'})).servers;}
  catch{
   if(s.current()){
    loading.textContent='本机档案暂时不可用，尚未连接服务器。';
    buttons(s,action(s,'重新读取档案',()=>servers(p),'ops-inline','refresh'));
   }
   return;
  }
  if(!s.current())return;loading.remove();
  const active=rows.find(q=>q.id===p.server);
  const reopen=async t=>{
   const ok=await reload();
   if(!t.current())return;
   if(!ok)throw Error('画布暂不可用，请关闭后重新打开。');
   const latest=board().projects.find(q=>q.id===p.id);
   if(!latest){hide();say('原项目已移除');return;}
   await servers(latest);
  };
  // Capture the version the user saw, including across the fingerprint dialog.
  // Rereading a project is safe. Never repeat a connection or probe on a timer.
  async function measure(t,trust){
   if(!t.current()||t.busy||t.needsReview)return;
   t.busy=true;
   const id=active.id,progress=el('div','ops-probe-progress','正在核对项目与服务器…');
   progress.setAttribute('role','status');
   t.body.before(progress);t.body.inert=true;
   let stage='check';
   try{
    if(!await currentRevision(s.revision))throw Error();
    if(!t.current())return;
    stage='connect';progress.textContent='正在连接服务器…';
    const result=await serverCall({action:'connect',id,trust});
    if(!t.current())return;
    if(result.challenge&&!trust){
     const next=show('核对主机指纹','请从服务器控制台或管理员处核实指纹。仅在完全匹配后继续。');
     next.body.append(el('strong','',active.name),el('code','ops-note',result.challenge));
     buttons(next,action(next,'已核对并采样',()=>measure(next,result.challenge)),btn('取消',()=>servers(p),'ops-inline'));return;
    }
    if(result.challenge||!result.server)throw Error();
    stage='check';
    if(!await currentRevision(s.revision))throw Error();
    if(!t.current())return;
    stage='probe';progress.textContent='正在读取 CPU、内存和磁盘…';
    const raw=await serverCall({action:'status',id});
    if(!t.current())return;
    const sample=serverSample(raw.sample);
    stage='save';progress.textContent='正在保存本次快照…';
    const b=await save({action:'sample',project_id:p.id,server:id,sample},s.revision);
    if(t.current())await servers(b.projects.find(q=>q.id===p.id));
   }catch{
    if(!t.current())return;
    t.needsReview=true;
    const msg={check:'项目版本已变化或暂时无法核对，已停止采样。',connect:'连接未完成，请核对档案、主机指纹和网络。',probe:'未取得有效读数，保留原有快照。',save:'未能确认快照已保存，请重新读取项目。'}[stage];
    t.error.hidden=false;t.error.textContent=msg;
    // Returning here explicitly reopens the current selection; no trust value is replayed.
    const again=action(t,'重新核对项目',()=>reopen(t),'ops-inline','refresh');
    t.error.append(again);again.focus({preventScroll:true});
   }finally{
    t.busy=false;progress.remove();t.body.inert=!!t.needsReview;
   }
  }
  if(active){
   s.body.append(el('strong','',active.name),el('p','ops-muted',active.user+' @ '+active.host+' · '+active.port));
   const usage=v=>Number.isFinite(v)?fmt(v)+'%':'—';
   if(p.sample)s.body.append(el('p','ops-note','上次采样 '+new Date(p.sample.at).toLocaleString('zh-CN',{hour12:false})+'\nCPU '+usage(p.sample.cpu)+'   内存 '+usage(p.sample.memory)+'   磁盘 '+usage(p.sample.disk)));
   buttons(s,action(s,'采样一次',()=>measure(s),'ops-primary','refresh'),action(s,'解除关联',()=>bind(p,'',s),'ops-inline'));
   if(active.connected)buttons(s,action(s,'断开 SSH',async()=>{await serverCall({action:'disconnect',id:active.id});if(s.current())await servers(p);},'ops-inline'));
  }else if(p.server){
   s.body.append(el('p','is-warn','原服务器已移除。请重新选择档案。'));
   buttons(s,action(s,'解除关联',()=>bind(p,'',s),'ops-inline'));
  }
  s.body.append(el('h3','','本机 SSH 档案'));
  for(const row of rows.filter(q=>q.id!==p.server)){
   const b=action(s,row.name,()=>bind(p,row.id,s),'ops-choice','server');b.append(el('small','','关联'));s.body.append(b);
  }
  s.body.append(btn('添加服务器',()=>register(p),'ops-choice','plus'));
  const aliases=el('div','ops-aliases');
  const choices=async request=>{
   const result=await serverCall({action:request});
   if(!s.current()||result.cancelled)return;
   aliases.replaceChildren();
   for(const a of result.items||[]){
    if(a.added||a.proxy||rows.some(q=>q.host===a.host&&q.port===a.port&&q.user===a.user))continue;
    aliases.append(btn(a.alias,()=>register(p,a),'ops-choice','server'));
   }
   if(!aliases.childElementCount)aliases.append(el('p','ops-muted','没有可导入的直连档案。请检查 SSH 配置是否可读，或点击添加服务器。'));
  };
  s.body.append(action(s,'从本机 SSH 配置选择',()=>choices('importable'),'ops-inline'),
   action(s,'选择项目 SSH 配置文件',()=>choices('chooseConfig'),'ops-inline'),aliases);
  s.body.append(el('p','ops-muted','手动探针通过 SSH 读取 Linux 资源使用情况。画布只保存档案编号、采样时间、CPU、内存和磁盘使用率。'));
 }
 function inspect(g){
  const {snapshot:s}=context(),box=show(g.name,'渠道详情 · '+stamp(s.at));
  const facts=el('dl','ops-facts');
  function add(a,b){facts.append(el('dt','',a),el('dd','',b));}
  add(g.kind==='image'?'上游每张':'上游倍率',g.cost==null?'待核对':fmt(g.cost,8)+(g.kind==='image'?'':'×'));
  add('本站倍率',fmt(g.rate,8)+'×');if(g.kind==='image')add('本站每张',fmt(g.rate*g.base,8));
  add('正常充值毛利率',pct(margin(g,0)));add('赠送 '+s.maxBonus+'% 后',pct(margin(g,s.maxBonus)));
  add('计费额度',fmt(g.credits,6));add('缓存读取',fmt(g.cache));add('输入 / 输出',fmt(g.input)+' / '+fmt(g.output));
  add('上游采集',stamp(s.quoted));add('异常记录',fmt(g.failures)+' 条');
  if(g.failures){add('最近异常',stamp(g.lastFailure));add('HTTP 404 / 502',fmt(g.e404)+' / '+fmt(g.e502));}
  const notes=el('div','ops-notes');
  for(const item of g.missing)notes.append(el('p','is-warn',item+' · 上游缺价'));
  for(const item of g.drift)notes.append(el('p','is-warn',item+' · 报价有变化'));
  notes.append(el('p','ops-muted','按可核对的标准报价测算，未计支付手续费及其他支出。实际入账以账单为准。'));
  box.body.append(facts,notes);
 }
 function help(){
  const s=show('接入 New API','此区块读取本机已汇总的 New API 运营快照。');
  s.body.append(el('p','ops-note','通过已有的“刷新运营数据”工具更新本机快照。回到项目，点击刷新图标读取快照。\n\n这里不需要 API 密钥、账号密码或单笔订单信息。'));
 }
 return {hide,project,projects,edit,picker,inspect,servers,help,...modules};
}
