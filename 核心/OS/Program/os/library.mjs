// AI-NODE: os.matrix-library | 工具库 | #lib-add | workspace.library
import {showDirectory} from './tool-directory.mjs';
const sample={
 id:'outline',version:'1.0.0',description:'文本去重排序',
 code:'LC_ALL=C sort -u',sample:'Pear\nApple\nPear\n',expected:'Apple\nPear',
};
const fields=[['id','工具名'],['version','版本'],['description','说明'],['code','脚本'],['sample','测试输入'],['expected','预期输出']];
const actionNames={propose:'提交',verify:'验证',activate:'启用',trial:'试运行',run:'运行',rollback:'回退',disable:'停用'};
const icons={propose:'＋',verify:'✓',activate:'↗',trial:'▷',run:'▶',rollback:'↶',disable:'−'};
const cmp=(a,b)=>a.id.localeCompare(b.id)||b.version.localeCompare(a.version,undefined,{numeric:true});
function receiptStatus({Action,Status}){
 const action=actionNames[Action]||Action;
 if(Action==='rollback'&&Status==='已启用')return '已回退';
 if(Status==='已取消')return '已取消'+action;
 return Status.includes(action)?Status:action+Status;
}
function makeField(row,key,title,value,multi=false){
 const label=document.createElement('label'),control=document.createElement(multi?'textarea':'input');
 control.name=key;control.value=value;control.autocomplete='off';control.spellcheck=false;control.required=true;
 control.setAttribute('aria-label',title);label.textContent=title;label.append(control);row.append(label);return control;
}

export function createLibrary(){
 const selection=new Map();
 return async function paintLibrary({body,project,button,node,metric,run,promptLine,say,read,paint}){
  const container=node('section','lib-page'),left=node('div','lib-list'),right=node('article','lib-item');
  const key=project.Owner;
  container.append(left,right);body.append(container);
  let revision=0;
  const {value}=await read({action:'catalog',project:project.Name,list_only:true});
  if(!container.isConnected)return;
  const items=(value.rows||[]).sort(cmp);
  const restart=async res=>{
   if(res?.tool&&res.version)selection.set(key,res.tool+'@'+res.version);
   await paint();
  };
  function edit(draft){
   directory.setAttribute('aria-pressed','false');
   revision++;records.setAttribute('aria-pressed','false');right.replaceChildren();
   const form=node('form','lib-form');
   form.append(node('h2','','候选版本'),node('small','','Debian 13   /bin/sh    从标准输入读取，向标准输出写入'));
   for(const [idx,[prop,title]] of fields.entries())makeField(form,prop,title,draft[prop],idx>=3);
   const save=button('保存候选',null,'pc-primary');save.id='lib-save';save.type='submit';
   form.append(save);
   form.onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));void run('propose',{draft:d},restart);};
   right.append(form);right.scrollTop=0;
  }
  async function history(){
   directory.setAttribute('aria-pressed','false');
   const ticket=++revision;
   const current=()=>ticket===revision&&container.isConnected;
   const bar=node('div','lib-ledger-bar'),heading=node('h2','','项目记录'),total=node('small');
   const files=button('成果目录',()=>run('folder',{target:'artifacts'},()=>{}));
   files.title='查看项目文件，包括早期未留记录的成果';
   bar.append(heading,total,files);
   const form=node('form','lib-query'),input=node('input'),submit=button('查找');
   input.type='search';input.id='lib-search';input.placeholder='工具、成员、版本或任务编号';
   input.maxLength=96;input.autocomplete='off';input.setAttribute('aria-label','查找项目记录');
   submit.type='submit';form.append(input,submit);
   const list=node('section','lib-ledger'),pager=node('div','lib-pages');
   const back=button('较新记录',()=>void load(offsets.slice(0,-1),query));
   const more=button('较早记录',()=>void load([...offsets,next],query));
   more.id='lib-older';back.id='lib-newer';pager.append(back,more);pager.hidden=true;
   records.setAttribute('aria-pressed','true');
   right.replaceChildren(bar,form,list,pager);right.scrollTop=0;
   for(const el of left.querySelectorAll('[data-tool]'))el.setAttribute('aria-pressed','false');
   let serial=0,next=0,offsets=[0],query='';
   function render(r){
    const line=node('div','lib-history'),summary=node('div','lib-history-body');
    line.append(node('b','',icons[r.Action]||'•'),summary);
    line.dataset.action=r.Action;line.dataset.position=String(r.Position);
    const meta=node('div','lib-history-meta');
    meta.append(node('span','',r.Actor),node('span','',receiptStatus(r)));
    if(r.Millis)meta.append(node('span','',r.Millis+' ms'));
    meta.append(node('time','',new Date(r.Time).toLocaleString('zh-CN',{hour12:false})));
    const details=node('details','lib-trace'),head=node('summary'),facts=node('dl');
    head.append(node('strong','',r.Tool+'   v'+r.Version),meta);
    const fact=(key,val)=>{if(val)facts.append(node('dt','',key),node('dd','',val));};
    fact('记录编号',r.ID);
    if(r.target_kind==='isolated_tool'){
     fact('执行目标',project.Name+' · 独立临时容器');
     fact('目标编号',r.target_id);
     fact('环境范围','无网络，不挂载项目目录');
     if(r.state==='interrupted_unknown')fact('核验','执行中断，结果待核对');
     else if(r.state==='unverified')fact('核验','工具已执行，成果保存或回读未通过');
     else if(r.verified)fact('核验',r.Action==='verify'?'样例输出一致':'已回读成果文件并核对摘要');
    }
    fact('任务',r.TaskID&&r.TaskID+(r.Generation?' / 第 '+r.Generation+' 轮':''));
    fact('工具提交人',r.Author);
    fact('执行环境',({local:'本机 Docker',debian:'专用 Debian'})[r.Backend]);
    fact('容器编号',r.Instance);
    if(r.ID&&r.Revision){
     fact('项目授权',r.Active?'v'+r.Active+'   '+(r.Members?.join('、')||'仅本人'):'已停用');
    }
    fact('版本摘要',r.Manifest);
    fact('成果文件',r.Artifact);
    fact('输出摘要',r.Digest);
    if(!r.ID)fact('来源','早期记录，仅显示当时保存的信息');
    details.append(head,facts);summary.append(details);
    if(r.Artifact){
     const open=button('成果',async()=>{
      const previous=line.querySelector('pre');
      if(previous){previous.remove();open.setAttribute('aria-expanded','false');return;}
      open.disabled=true;
      try{
       const result=await read({action:'artifact',project:project.Name,position:r.Position,text:r.Artifact});
       if(!current()||!line.isConnected)return;
       line.append(node('pre','',result.value));open.setAttribute('aria-expanded','true');
      }catch(e){if(current()&&line.isConnected)say(e.message);}finally{open.disabled=false;}
     });
     open.setAttribute('aria-expanded','false');line.append(open);
    }
    return line;
   }
   async function load(stack,term){
    const seq=++serial;
    list.setAttribute('aria-busy','true');pager.inert=true;
    try{
     const {value:page}=await read({action:'ledger',project:project.Name,position:stack.at(-1),query:term});
     if(!current()||seq!==serial)return;
     query=term;offsets=stack;next=page.Next;
     total.textContent=page.Total+' 条';
     const rows=page.Rows||[];
     list.replaceChildren(...rows.map(render));say('');
     if(!rows.length)list.append(node('small','',!page.Total?'当前项目尚无运行记录。':next?'这批记录没有匹配项，可继续查找。':'没有找到匹配的记录。'));
     back.disabled=offsets.length===1;more.disabled=!next;
     more.textContent=next&&!rows.length?'继续查找':'较早记录';
     pager.hidden=back.disabled&&more.disabled;right.scrollTop=0;
    }catch(e){if(current()&&seq===serial)say(e.message);}
    finally{if(current()&&seq===serial){list.setAttribute('aria-busy','false');pager.inert=false;}}
   }
   form.onsubmit=e=>{e.preventDefault();void load([0],input.value.trim());};
   input.oninput=()=>{if(!input.value)void load([0],'');};
   await load([0],'');
  }
  async function show(item){
   directory.setAttribute('aria-pressed','false');
   const ticket=++revision;
   records.setAttribute('aria-pressed','false');
   selection.set(key,item.id+'@'+item.version);
   for(const el of left.querySelectorAll('[data-tool]'))el.setAttribute('aria-pressed',String(el.dataset.tool===selection.get(key)));
   right.replaceChildren();right.scrollTop=0;
   if(item.broken){right.append(node('p','','版本校验失败，请切换至完整版本。'));return;}
   const target={tool:item.id,version:item.version,grant_revision:item.grant.Revision||0};
   const {value:asset}=await read({action:'detail',project:project.Name,...target});
   if(!container.isConnected||ticket!==revision)return;
   const grant=item.grant,active=grant.Active===item.version;
   const top=node('div','pc-actions'),meta=node('div','lib-meta');
   top.append(node('h2','',asset.description),node('small','','v'+item.version));
   const facts=node('div','lib-facts');
   facts.append(metric('提交人',asset.Author),metric('环境',asset.Platform),metric('授权范围',project.Name));
   const details=node('details','pc-detail');
   details.open=!item.verified;
   details.append(node('summary','','源码和样例'),node('pre','',asset.code),node('small','','输入'),node('pre','',asset.sample),node('small','','预期'),node('pre','',asset.expected),node('small','','SHA-256   '+asset.SourceHash),node('small','',asset.Input+'    '+asset.Output),node('small','',asset.Permissions.join('    ')));
   const controls=node('div','pc-actions');
   const copy=button('新版本',()=>{
    const version=item.version.split('.').map(Number);version[2]++;
    edit({...asset,version:version.join('.')});
   });
   const verify=button(item.verified?'重新验证':'验证样例',()=>run('verify',target,restart),item.verified?'':'pc-primary');
   verify.id='lib-verify';
   controls.append(verify,copy);
   meta.append(top,facts);
   if(!item.verified)meta.append(node('small','','验证会在临时容器中执行该脚本。容器关闭网络和项目目录访问，超时自动停止。'));
   meta.append(controls,details);right.append(meta);
   if(!item.verified)return;
   const roles=node('fieldset','lib-roles');roles.append(node('legend','','允许调用的成员'));
   for(const name of ['Eyra','Vera','Aria','Navi']){
    const label=node('label'),check=node('input');check.type='checkbox';check.value=name;check.checked=active&&grant.Allow?.includes(name);
    label.append(check,name);roles.append(label);
   }
   const members=()=>[...roles.querySelectorAll(':checked')].map(r=>r.value);
   const permit=button(active?'更新授权':'在此项目启用',()=>run('activate',{...target,roles:members()},restart),'pc-primary');
   permit.id='lib-activate';
   const actions=node('div','pc-actions');actions.append(permit);
   if(active){
    if(grant.Previous)actions.append(button('回退至 '+grant.Previous,()=>promptLine('回退工具','回退后只允许你本人调用。可在旧版本上重新勾选成员。',()=>{
     selection.set(key,item.id+'@'+grant.Previous);
     void run('rollback',target,restart);
    })));
    actions.append(button('停用',()=>run('disable',target,restart)));
   }
   const box=node('div','lib-test'),input=makeField(box,'text','输入',asset.sample,true),result=node('pre');
   result.setAttribute('aria-live','polite');result.hidden=true;
   const execute=action=>run(action,{...target,text:input.value},res=>{
    if(!result.isConnected)return;
    result.hidden=false;result.textContent=res.output;
    result.dataset.sha=res.receipt.Digest;
    if(action==='run')say('');
    result.scrollIntoView({block:'nearest'});
   });
   const tools=node('div','pc-actions'),trial=button('试运行',()=>execute('trial'));trial.id='lib-trial';tools.append(trial);
   if(active){const save=button('运行并保存',()=>execute('run'),'pc-primary');save.id='lib-run';tools.append(save);}
   box.append(tools,result);
   right.append(roles,actions,box);
  }
  const navBtn=(id,label,svgPath,click,cls='')=>{
   const b=button('',click,'lib-nav-btn'+(cls?' '+cls:''));
   b.id=id;
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','lib-nav-ico');
   for(const d of svgPath){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);svg.append(p);}
   b.append(svg,node('span','',label));
   return b;
  };
  const directory=navBtn('lib-directory','全部工具',['M2.5 3.5h4.5v4.5H2.5Z','M9 3.5h4.5v4.5H9Z','M2.5 10h4.5v4.5H2.5Z','M9 10h4.5v4.5H9Z'],()=>void overview());
  const records=navBtn('lib-records','运行记录',['M8 3.2v4.8l3.2 2','M8 2a6 6 0 1 0 6 6'],()=>void history());
  const add=navBtn('lib-add','新建',['M8 3v10','M3 8h10'],()=>edit({...sample,id:'',version:'1.0.0',description:'',code:'',sample:'',expected:''}),'pc-primary');
  left.append(directory,records,add);
  async function overview(){
   if(right.querySelector('.lib-directory')){
    right.querySelector('.lib-filter')?.focus({preventScroll:true});
    return;
   }
   const tag=++revision,valid=()=>right.isConnected&&revision===tag;
   for(const b of left.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===directory));
   return showDirectory({right,button,node,say,read,valid});
  }
  for(const item of items){
   const active=item.grant.Active===item.version;
   const entry=button('',()=>show(item).catch(e=>say(e.message)),'lib-row');
   entry.dataset.tool=item.id+'@'+item.version;
   entry.append(node('b','',item.id),node('small','',item.version+' · '+(item.broken?'异常':active?'就绪':item.verified?'已验':'候选')));
   left.append(entry);
  }
  if(!items.length || !selection.has(key)){
   const example=navBtn('lib-example','样例',['M8 2.4c.5 2.5 2.6 4.6 5.1 5.1-2.5.5-4.6 2.6-5.1 5.1-.5-2.5-2.6-4.6-5.1-5.1 2.5-.5 4.6-2.6 5.1-5.1Z'],()=>edit(sample),'pc-primary');
   if(!items.length)left.append(example);
   await overview();
  }else await show(items.find(r=>r.id+'@'+r.version===selection.get(key))||items.find(r=>r.grant.Active===r.version)||items[0]);
 };
}
