// AI-CHAIN: operations.entry -> operations.canvas | Manual imports, module authoring and explicit platform approval.
import {parseSheet} from './records.mjs';
const exampleHTML='<div class="row"><strong>库存合计</strong><b class="number">{{sum:库存}}</b></div>\n<div class="row line" data-each="rows"><b>{{商品}}</b><span class="chip">{{库存}}</span><button data-action="inc">入库一件</button></div>';
const sample=()=>({kind:'module',title:'库存管理',wide:true,module:{columns:['商品','库存'],rows:[],html:exampleHTML,actions:[{id:'inc',label:'入库一件',op:'add',field:'库存',value:'1'}]}});
const split=s=>s.split(/[,，\n]/).map(v=>v.trim());
function updateEntry(p,w,spec){return {action:w?'update_widget':'add_widget',project_id:p.id,widget_id:w?.id,spec};}
function editable(w){
 const {id,previous,pending,ref,...spec}=w;
 return structuredClone(spec);
}
export function makeModuleEditor(ui,{show,field,action,buttons,hide,save,focus,board,api,picker,edit,rev,currentEpoch=()=>0,view,context,servers,say,reload}){
 const {el,btn}=ui;
 const finish=(s,b,p)=>{if(s.current()){hide();focus(b.projects.find(a=>a.id===p.id));}};
 function importData(p,w){
  const s=show(w?'更新数据':'导入经营数据',p.name+(w?' / '+w.title:''));
  const input=el('input','ops-file');input.type='file';input.accept='.csv,.tsv,.json';input.hidden=true;
  const drop=btn('选择或拖入 CSV、TSV、JSON',()=>input.click(),'ops-drop','import');
  s.body.append(input,drop,el('small','ops-muted','文件在本机处理。请先移除客户身份和敏感字段。每次最多 1000 行、32 列。'));
  const title=w?null:field(s.body,'区块名称','title','经营数据');
  const source=field(s.body,'也可粘贴表格，首行为列名','sheet','','textarea');
  source.maxLength=1048576;source.rows=5;source.placeholder='门店,订单,营业额\n东店,26,1380\n西店,18,960';
  const preview=el('div','ops-sheet-preview');s.body.append(preview);
  let format='';
  const parse=()=>{
   const data=parseSheet(source.value,format);
   if(w&&JSON.stringify(data.columns)!==JSON.stringify(w.module.columns))throw Error('请按现有列名和顺序导入：'+w.module.columns.join('、'));
   if(!data.rows.length)throw Error('请提供至少一条记录。');
   return data;
  };
  function previewRows(){
   preview.replaceChildren();s.error.hidden=true;
   try{
    const d=parse(),table=el('table','ops-table'),sample=el('div','ops-table-wrap');
    for(const [i,row] of [d.columns,...d.rows.slice(0,4)].entries()){
     const tr=el('tr');for(const value of row)tr.append(el(i?'td':'th','',value||'—'));table.append(tr);
    }
    sample.append(table);preview.append(el('small','',d.rows.length+' 行 · '+d.columns.length+' 列 · 预览前 4 行'),sample);
   }catch(e){preview.append(el('small','is-warn',e.message));}
  }
  source.oninput=()=>{format='';previewRows();};
  let generation=0;
  async function read(file){
   const g=++generation;
   try{
    if(!file||!/\.(csv|tsv|json)$/i.test(file.name)||file.size>1048576)throw Error('请选择 1 MiB 内的 CSV、TSV 或 JSON 文件。');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!s.current()||g!==generation)return;
    format=file.name.split('.').pop().toLowerCase();
    source.value=raw;drop.lastChild.textContent=file.name;
    if(title)title.value=file.name.replace(/\.[^.]+$/,'').slice(0,48);
    previewRows();
   }catch(e){if(s.current()&&g===generation){s.error.hidden=false;s.error.textContent=e.name==='TypeError'?'请将文件另存为 UTF-8。':e.message;}}
  }
  input.onchange=()=>void read(input.files[0]);
  for(const event of ['dragenter','dragover','dragleave','drop'])drop.addEventListener(event,e=>{
   e.preventDefault();e.stopPropagation();drop.classList.toggle('is-over',event==='dragenter'||event==='dragover');
   if(event==='drop')void read(e.dataTransfer.files[0]);
  });
  if(w)s.body.append(el('p','ops-muted','保存将替换此区块的数据。引用它的图表和合计会同步变化。'));
  buttons(s,action(s,w?'确认替换数据':'导入到画布',async()=>{
   const data=parse();
   const req=w?{action:'replace_rows',project_id:p.id,widget_id:w.id,rows:data.rows}:
    updateEntry(p,null,{kind:'module',title:title.value.trim(),wide:true,module:data});
   finish(s,await save(req,rev()),p);
  }),btn('返回',()=>w?hide():picker(p),'ops-inline'));
 }
 function platform(p){
  const s=show('接入业务平台',p.name+' · HTTPS / JSON');
  const name=field(s.body,'平台名称','feed_name','门店 ERP');
  const endpoint=field(s.body,'读取路径 · GET','read','/inventory');
  const path=field(s.body,'记录数组位置 · 根数组可留空','path','data.items');
  const cols=field(s.body,'画布列名 · 逗号分隔','columns','商品,库存');
  const keys=field(s.body,'接口字段 · 按列映射，可用点路径','keys','sku,qty');
  const write=field(s.body,'提交路径 · POST，可留空','write','');
  s.body.append(el('p','ops-muted','先保存映射。首次读取时输入平台主机和临时令牌。只有你在系统窗口确认后才会请求平台。'));
  function spec(){
   const title=name.value.trim(),columns=split(cols.value),names=split(keys.value);
   if(!title||!columns.length||columns.length!==names.length||!endpoint.value.trim())throw Error('请核对平台名称、读取路径与逐列映射。');
   const feed={name:title,path:path.value.trim(),keys:names,read:endpoint.value.trim(),write:write.value.trim()};
   const actions=[{id:'pull',op:'refresh',label:'读取平台'}];
   if(feed.write)actions.push({id:'send',op:'submit',label:'提交此行'});
   return {kind:'module',title,wide:true,module:{columns,rows:[],feed,actions}};
  }
  buttons(s,action(s,'保存对接',async()=>finish(s,await save(updateEntry(p,null,spec()),rev()),p)),
   action(s,'设计前端',()=>design(p,null,spec()),'ops-inline'));
 }
 function design(p,w,initial){
  const s=show(w?'编辑业务区块':'设计 HTML 区块',p.name);
  const spec=w?editable(w):initial||sample(),m=spec.module;
  const title=field(s.body,'区块名称','title',spec.title);
  const wide=field(s.body,'显示宽度','width',spec.wide?'full':'auto','',{auto:'自动排列',full:'整行'});
  const html=field(s.body,'HTML · 留空使用表格','html',m.html||'','textarea');
  html.maxLength=16384;html.rows=7;html.className='ops-code';html.spellcheck=false;
  const metadata={columns:m.columns,actions:m.actions||[],...(m.feed?{feed:m.feed}:{})};
  const code=field(s.body,'字段、操作与平台映射 · JSON','mapping',JSON.stringify(metadata,null,2),'textarea');
  code.maxLength=32000;code.rows=6;code.className='ops-code';code.spellcheck=false;
  const help=el('details');help.append(el('summary','','字段与按钮写法'),el('p','ops-note','使用 data-each="rows" 显示每行，{{列名}} 引用当前行，{{sum:列名}} 显示合计。用 <button data-action="编号"> 配合 actions。支持 set、add、refresh、submit。样式类可选 row、stack、grid、card、line、muted、number、good、warn、chip。标签需要闭合，不执行脚本。'));
  const preview=el('div','ops-preview');s.body.append(help,preview);
  function collect(){
   let v;try{v=JSON.parse(code.value);}catch{throw Error('字段与操作需要有效 JSON');}
   if(!Array.isArray(v?.columns)||!v.columns.length||v.columns.length>32||Object.keys(v).some(k=>!['columns','actions','feed'].includes(k)))throw Error('请检查 columns、actions 和 feed。');
   if(w&&m.rows?.length&&JSON.stringify(v.columns)!==JSON.stringify(m.columns))throw Error('已有数据的区块请保留原列，或另建区块。');
   return {...spec,title:title.value.trim(),wide:wide.value==='full',module:{...v,html:html.value.trim(),rows:m.rows||[]}};
  }
  function render(){
   try{
    const v=collect();if(!v.module.rows.length)v.module.rows=[v.module.columns.map(x=>'['+x+']')];
    preview.replaceChildren(el('small','ops-muted',m.rows?.length?'已有数据预览':'字段占位预览 · 不写入数据'),view(p,v,{...context(p),preview:true}));
   }catch(e){preview.replaceChildren(el('p','is-warn',e.message));}
  }
  for(const n of [html,code,title,wide])n.oninput=render;
  render();
  buttons(s,action(s,w?'保存区块':'添加到画布',async()=>{
   const v=collect();if(!v.title)throw Error('请填写名称');
   finish(s,await save(updateEntry(p,w,v),rev()),p);
  }),btn('返回',()=>w?edit(p,w):picker(p),'ops-inline'));
 }
 async function operate(p,w,id,row){
  if(w.pending)return approve(p,w);
  try{
   const b=await save({action:'run_action',project_id:p.id,widget_id:w.id,action_id:id,row},board().revision);
   const q=b.projects.find(a=>a.id===p.id),x=q?.widgets.find(a=>a.id===w.id);
   if(x?.pending)approve(q,x);else say('已更新 '+w.title);
  }catch(e){say(e.message);}
 }
 function approve(p,w){
  if(!w.pending)return;
  if(w.kind==='server')return servers(p);
  const a=w.module?.actions?.find(a=>a.id===w.pending.id);
  const s=show('确认操作',p.name+' / '+w.title);
  async function clear(){
   return save({action:'resolve_action',project_id:p.id,widget_id:w.id,action_id:w.pending.id},rev());
  }
  const cancel=action(s,'拒绝请求',async()=>{await clear();if(s.current())hide();},'ops-danger');
  const feed=w.module?.feed;
  if(!a||!feed||!Array.isArray(feed.keys)){
   if(a&&(!feed||!Array.isArray(feed.keys)))s.body.append(el('p','is-warn','平台映射不完整，无法继续核对。你可以拒绝此请求。'));
   return buttons(s,cancel);
  }
  const write=a.op==='submit';
  s.body.append(el('strong','',a.label),el('code','ops-note',(write?'POST '+feed.write:'GET '+feed.read)));
  if(write){
   const row=Number.isInteger(w.pending.row)&&w.pending.row>=0?w.module.rows?.[w.pending.row]:null;
   if(!Array.isArray(row)){
    s.body.append(el('p','is-warn','待提交的记录行已不存在，无法继续核对。你可以拒绝此请求。'));
    return buttons(s,cancel);
   }
   s.body.append(el('p','ops-note',feed.keys.map((k,i)=>k+'  '+(row[i]??'')).join('\n')));
  }else s.body.append(el('p','ops-note','将读取 '+feed.keys.join('、')+'，替换当前区块的数据。'));
  const host=field(s.body,'平台地址 · 每次由你指定','origin','','url');host.placeholder='https://erp.example.com';host.maxLength=300;
  const token=field(s.body,'本次 Bearer 令牌 · 可选，不保存','token','','password');token.autocomplete='new-password';token.maxLength=4096;
  buttons(s,action(s,'继续核对',async()=>{
   const req={action:'exchange',project_id:p.id,widget_id:w.id,revision:rev(),origin:host.value.trim(),token:token.value};
   token.value='';
   const result=await api.operationsSnapshot(req);
   if(!result?.ok&&!result?.consumed)throw Error(result?.error||'请求没有完成。');
   const wasCurrent=s.current();
   const closedEpoch=wasCurrent?hide():null;
   await reload();
   const status=result?.message||result?.error||'请核实结果';
   if(result?.receipt&&write){
    if(wasCurrent&&currentEpoch()===closedEpoch){
     const receipt=show('提交回执',p.name+' / '+w.title);
     receipt.body.append(el('p','ops-note',status),el('code','ops-note',result.receipt));
    }else say(status+' · '+result.receipt);
   }else say(status);
  }),cancel);
 }
 return {design,platform,importData,operate,approve};
}
