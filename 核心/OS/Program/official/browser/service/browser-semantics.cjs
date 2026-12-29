'use strict';
// These functions run inside the isolated page world, including open shadow roots.
function observe(a){
 if(!globalThis.__aieyraWatchingEdits){
  globalThis.__aieyraWatchingEdits=true;
  const edited=()=>{globalThis.__aieyraEdited=true;};
  document.addEventListener('input',edited,true);document.addEventListener('change',edited,true);
 }
 const sensitiveRe=/(?:^|[_-])(token|secret|credential|password|otp|api[_-]?key)(?:$|[_-])/i;
 const sensitive=e=>e.matches('input[type=password],[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^="cc-"]')||
  sensitiveRe.test(String(e.name||''))||sensitiveRe.test(String(e.id||''));
 // Keep the decision in this isolated world. Never use the field's value
 // to classify it and never forward an autofilled secret with a handle.
 const handoff=element=>{
  if(!a.navi||!element)return;
  const e=element.control||element;
  const token=e.getAttribute?.('autocomplete')?.toLowerCase().split(/\s+/)||[];
  const field=[e.name,e.id,e.placeholder,e.getAttribute?.('aria-label')].filter(Boolean).join(' ');
  if(e.type==='file')return 'files';
  if(token.includes('one-time-code')||/(?:^|[-_ ])(?:otp|captcha|verification.?code)(?:$|[-_ ])|验证码|人机验证/i.test(field))return 'verification';
  if(token.some(t=>t.startsWith('cc-')))return 'payment';
  if(token.includes('new-password'))return 'signup';
  if(token.includes('username')||sensitive(e))return 'login';
  if(e.form?.querySelector('input[type=password]')&&e.matches('input,select,textarea,button'))
   return e.form.querySelector('[autocomplete~="new-password"]')?'signup':'login';
 };
 globalThis.__aieyraHandoff=handoff;
 const labels=new WeakMap();
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
 const role=e=>e.getAttribute('role')||({A:e.hasAttribute('href')?'link':'',BUTTON:'button',TEXTAREA:'textbox',SELECT:e.multiple?'listbox':'combobox',SUMMARY:'button',CANVAS:'canvas',TABLE:'table',OUTPUT:'status',INPUT:({checkbox:'checkbox',radio:'radio',button:'button',submit:'button',range:'slider',number:'spinbutton'})[e.type]||'textbox'})[e.tagName]||(e.isContentEditable?'textbox':'');
 const name=e=>{const root=e.getRootNode();
  if(!e.hasAttribute('aria-labelledby')&&e.getAttribute('aria-label'))return norm(e.getAttribute('aria-label'));
  if(e.tagName==='BUTTON'&&!e.hasAttribute('aria-labelledby')){
   if(!labels.has(root))labels.set(root,!!root.querySelector('label'));
   if(!labels.get(root))return norm(e.innerText||e.title||'');
  }
  return norm((e.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>root.getElementById?.(id)?.textContent||'').join(' '))||norm(e.getAttribute('aria-label')||[...(e.labels||[])].map(l=>l.innerText).join(' ')||e.innerText||e.placeholder||e.title||e.alt||'');};
 const ancestors=e=>{const items=[];for(let node=e;node;node=node.parentElement||node.getRootNode()?.host)items.push(node);return items;};
 const unavailable=e=>e.matches(':disabled')||ancestors(e).some(n=>n.hasAttribute('inert')||n.getAttribute('aria-disabled')==='true');
 const signature=e=>JSON.stringify([e.tagName,role(e),name(e),e.type,e.href,e.formAction,e.form?.action,e.form?.method,unavailable(e),e.readOnly,e.value,e.checked,e.tagName==='SELECT'?[...e.options].map(o=>[o.value,o.disabled,o.parentElement.disabled]):null]);
 const visible=e=>(e.getClientRects().length>0||getComputedStyle(e).display==='contents')&&ancestors(e).every(n=>{const style=getComputedStyle(n);return !n.hidden&&n.getAttribute('aria-hidden')!=='true'&&!n.hasAttribute('inert')&&style.visibility!=='hidden'&&style.visibility!=='collapse'&&style.display!=='none';});
 const all=[],roots=[document],shadowText=[];
 const omitText=a.text_limit===0,focused=omitText&&!!a.role;
 const inView=e=>{const box=e.getBoundingClientRect();return box.right>0&&box.bottom>0&&box.left<innerWidth&&box.top<innerHeight;};
 const wanted=a.name&&!a.exact?a.name.toLocaleLowerCase():'';
 const matchesName=s=>!a.name||(a.exact?s===a.name:s.toLocaleLowerCase().includes(wanted));
 for(let i=0;i<roots.length;i++)for(const e of roots[i].querySelectorAll('*')){if(e.shadowRoot&&visible(e)){roots.push(e.shadowRoot);if(!omitText)shadowText.push([...e.shadowRoot.children].filter(visible).map(n=>n.innerText||'').join('\n'));}
  if(a.viewport){
   if(e.matches('a[href],button,input,textarea,select,[role],[contenteditable],[tabindex],[onclick],summary,canvas,table,output')&&inView(e)&&visible(e))all.push(e);
   continue;
  }
  // A role match cannot depend on measuring a generic scroll container.
  // Name and visibility are still rechecked before any subsequent action.
  if(focused){
   if(role(e)===a.role&&(!a.name||matchesName(name(e).slice(0,180)))&&visible(e))all.push(e);
   continue;
  }
  const style=getComputedStyle(e),scrollable=!['HTML','BODY'].includes(e.tagName)&&(e.scrollHeight>e.clientHeight&&/auto|scroll/.test(style.overflowY)||e.scrollWidth>e.clientWidth&&/auto|scroll/.test(style.overflowX));if((e.matches('a,button,input,textarea,select,[role],[contenteditable],[tabindex],[onclick],summary,canvas,table,output')||scrollable)&&visible(e))all.push(e);}
 globalThis.__aieyraElements=all;globalThis.__aieyraRevision=a.revision;
 globalThis.__aieyraValidate=(id,revision)=>{if(globalThis.__aieyraRevision!==revision)throw Error('stale_snapshot');const e=all[id];if(!e?.isConnected||signature(e)!==signatures[id])throw Error('stale_snapshot: target changed; observe again');if(unavailable(e)||!visible(e))throw Error('Element unavailable');return e;};
 globalThis.__aieyraHit=(e,x,y)=>{let hit=document.elementFromPoint(x,y);while(hit?.shadowRoot){const next=hit.shadowRoot.elementFromPoint(x,y);if(!next||next===hit)break;hit=next;}return hit===e||e.contains(hit);};
 const signatures=[],matches=[];
 for(let i=0;i<all.length;i++){
  const e=all[i];
  if((!focused||a.viewport)&&(a.role&&role(e)!==a.role||a.name&&!matchesName(name(e).slice(0,180))))continue;
  matches.push(i);
 }
 // Only issue actionable handles for the requested page of results.
 const rows=matches.slice(a.offset,a.offset+a.limit).map(i=>{
  const e=all[i],needs_user=handoff(e);signatures[i]=signature(e);
  return {id:String(i),tag:e.tagName.toLowerCase(),role:role(e),name:name(e).slice(0,180),type:e.type||'',needs_user,value:e.type==='file'?'[file]':needs_user||sensitive(e)?'[password]':String(e.value??(e.isContentEditable?e.innerText:'')).slice(0,300),disabled:unavailable(e),readonly:!!e.readOnly,checked:e.matches('input[type=checkbox],input[type=radio]')?e.checked:e.getAttribute('aria-checked'),expanded:e.getAttribute('aria-expanded'),href:e.href||null,scrollable:e.scrollHeight>e.clientHeight||e.scrollWidth>e.clientWidth,multiple:e.tagName==='SELECT'?e.multiple:undefined,files:e.type==='file'?(a.navi?{count:e.files.length}:[...e.files].map(f=>({name:f.name,size:f.size}))):undefined,options:e.tagName==='SELECT'?[...e.options].map(o=>({value:o.value,text:o.text,selected:o.selected,disabled:o.disabled||o.parentElement.disabled===true})):undefined};
 });

 const text=omitText?'':(document.body?.innerText||'')+(shadowText.length?'\n'+shadowText.join('\n'):'');
 return {title:document.title,url:location.href,text_omitted:omitText||undefined,text:text.slice(a.text_offset,a.text_offset+a.text_limit),text_offset:a.text_offset,text_has_more:text.length>a.text_offset+a.text_limit,total:matches.length,offset:a.offset,has_more:matches.length>a.offset+a.limit,elements:rows,shadow_roots:roots.length-1};
}
function condition(a){
 const roots=[document];for(let i=0;i<roots.length;i++)for(const e of roots[i].querySelectorAll('*'))if(e.shadowRoot)roots.push(e.shadowRoot);
 if(a.url)return location.href.includes(a.url);
 if(a.text){
  if(roots.some(root=>(root===document?document.body?.innerText:root.textContent||'')?.includes(a.text)))return true;
  // Alternative text is a visible image's accessible name. Do not interpret
  // the text as a CSS selector or match hidden metadata and form values.
  return a.includeAlt===true&&roots.some(root=>[...root.querySelectorAll('img[alt],area[alt],input[type=image][alt]')].some(e=>
   e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden],[inert],[aria-hidden=true]')&&e.alt.includes(a.text)));
 }
 const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
 return roots.some(root=>[...root.querySelectorAll(a.selector)].some(visible));
}
// Called with a DOM node resolved by CDP in the isolated world. The web page
// never receives IPC capabilities; only bounded visible semantics leave it.
function referenceRegion(mode,id){
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
 let node=this.nodeType===1?this:this.parentElement;
 if(mode==='block')node=node.closest('p,article,section,li,figure,[role=group],div')||node;
 if(mode==='table')node=node.closest('table,[role=table],[role=grid]')||node;
 const visible=e=>{if(!e?.getClientRects().length)return false;for(let n=e;n;n=n.parentElement||n.getRootNode()?.host){const style=getComputedStyle(n);if(n.matches('script,style,noscript,input,textarea')||n.isContentEditable||n.hidden||n.hasAttribute('inert')||n.getAttribute('aria-hidden')==='true'||style.display==='none'||['hidden','collapse'].includes(style.visibility))return false;}return true;};
 if(!visible(node))throw Error('这个区域没有可引用的公开内容');
 const textOf=e=>{
  const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let text='',count=0,n;
  while((n=walker.nextNode())&&count++<2500&&text.length<12000)if(visible(n.parentElement))text+=' '+n.textContent;
  return norm(text).slice(0,12000);
 };
 const text=textOf(node),role=node.getAttribute('role')||node.tagName.toLowerCase();
 const links=[...node.querySelectorAll('a[href]')].filter(visible).slice(0,40).map(e=>({text:textOf(e).slice(0,160),url:/^https?:/.test(e.href)?e.href:''}));
 const controls=[...node.querySelectorAll('button,input,select,textarea,[role=button]')].filter(e=>e.getClientRects().length&&visible(e.parentElement)&&getComputedStyle(e).visibility==='visible').slice(0,40).map(e=>({role:e.getAttribute('role')||e.tagName.toLowerCase(),name:norm(e.getAttribute('aria-label')||e.labels?.[0]?.textContent||(e.matches('button,[role=button]')?textOf(e):'')).slice(0,160),disabled:!!e.disabled}));
 const table=[...node.querySelectorAll('tr,[role=row]')].slice(0,40).map(row=>[...row.querySelectorAll('th,td,[role=cell],[role=columnheader]')].slice(0,16).map(e=>textOf(e).slice(0,300)));
 const rect=node.getBoundingClientRect();
 globalThis.__aieyraReferences||=new Map();const records=globalThis.__aieyraReferences;
 while(records.size>=100)records.delete(records.keys().next().value);
 records.set(id,{node,text,textOf});
 const old=node.style.outline;node.style.outline='2px solid #a9c0ec';setTimeout(()=>{if(node.style.outline==='rgb(169, 192, 236) solid 2px'||node.style.outline==='2px solid rgb(169, 192, 236)')node.style.outline=old;},1600);
 return {id,url:location.href,title:document.title.slice(0,240),text,role,tag:node.tagName.toLowerCase(),links,controls,table,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}};
}
function revealReference(id){
 const record=globalThis.__aieyraReferences?.get(id);
 if(!record||!record.node.isConnected||record.textOf(record.node)!==record.text)return {ok:false,error:'页面已变化，已保留引用时的快照；请重新引用当前区域。'};
 record.node.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 record.node.animate([{outline:'3px solid #a9c0ec',outlineOffset:'4px'},{outline:'3px solid transparent',outlineOffset:'4px'}],{duration:1800});return {ok:true};
}
module.exports={observe,condition,referenceRegion,revealReference};
