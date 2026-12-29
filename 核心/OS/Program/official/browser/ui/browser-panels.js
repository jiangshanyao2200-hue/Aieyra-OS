'use strict';
globalThis.createBrowserPanels=function({command,openFind,layout,beforeOpen,present=(node,open,_away,done)=>{node.hidden=!open;node.inert=!open;done?.();},paintTabIcon,confirmCookieClear,confirmPasswordClear}){
 const $=id=>document.getElementById(id),panel=$('browser-panel'),content=$('panel-content');
 let state={},current='',signature='',returnFocus,access=null,accessBusy=false,accessTimer,noticeTimer,copyButton,copyState='';
 const icons={settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/>',bookmark:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',window:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M11 8h5v5m0-5-8 8"/>',plus:'<path d="M12 5v14M5 12h14"/>'};
 Object.assign(icons,{
  servers:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  clear:'<path d="m7 21-4-4a2 2 0 0 1 0-3L14 3a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L10 21H7Zm-1-10 7 7m-3 3h11"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  disconnect:'<path d="m4 4 16 16m-5-13 2-2a4 4 0 0 1 6 6l-3 3M9 17l-2 2a4 4 0 0 1-6-6l3-3"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>'
 });
 const icon=name=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');el.innerHTML=icons[name]||icons.window;return el;};
 const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
 const english=()=>state.language==='en-US';
 const text=(zh,en)=>english()?en:zh;
 function item(label,action,kind,shortcut,container=content){const b=node('button',undefined,'panel-item');b.type='button';if(kind)b.append(icon(kind));b.append(node('span',label,'item-label'));if(shortcut)b.append(node('span',shortcut,'item-meta'));b.onclick=action;container.append(b);return b;}
 function empty(message,kind){const el=node('div',undefined,'panel-empty');el.append(icon(kind),node('p',message));content.append(el);}
 const shade=$('menu-shade'),back=$('panel-back');
 const slide={opacity:.55,transform:'translateX(100%)'},dim={opacity:0,transform:'none'};
 let history=[],closing=false;
 function close({focusIcon=false,restore=true}={}){
  if(!current)return;
  current='';signature='';history=[];closing=true;
  const target=returnFocus;returnFocus=null;
  const restorable=target&&target!==document.body&&target!==document.documentElement&&target.isConnected&&
   !target.disabled&&!target.closest?.('[hidden],[inert]')&&!panel.contains(target)&&target.checkVisibility?.({visibilityProperty:true})!==false;
  for(const id of ['browser-menu','tab-stack','bookmarks-button'])$(id).setAttribute('aria-expanded','false');
  present(shade,false,dim);
  present(panel,false,slide,()=>{
   if(current)return;
   closing=false;layout();
   if(restore&&focusIcon&&state.mergedTitlebar&&!restorable)window.aieyraBrowserTitlebar?.focusIcon();
  });
  if(restore&&restorable)target.focus({preventScroll:true});
 }
 function open(name,left,mode='root'){
  if(name===current){close();return;}
  beforeOpen?.();
  const entering=!current,previous=current;
  if(mode==='root'){
   history=[];
   const trigger={menu:'browser-menu',tabs:'tab-stack',bookmarks:'bookmarks-button'}[name];
   returnFocus=trigger&&!document.body.classList.contains?.('navigation-folded')?$(trigger):document.activeElement;
  }else if(mode==='push')history.push(current);
  closing=false;current=name;panel.dataset.kind=name;signature='';
  back.hidden=!history.length;
  if(entering){
   present(shade,true,dim);
   present(panel,true,slide);
  }
  paint();layout();content.scrollTop=0;
  if(!entering&&content.animate&&!state.appearance?.reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   content.getAnimations().forEach(a=>{if(a.id==='page')a.cancel();});
   content.animate([{opacity:.35,transform:'translateX('+(mode==='back'?-12:12)+'px)'},{opacity:1,transform:'none'}],
    {duration:175,easing:'cubic-bezier(.22,.8,.2,1)',id:'page'});
  }
  const preferred=mode==='back'&&name==='menu'?content.querySelector('[data-tool="'+previous+'"]'):null;
  const initial=name==='tabs'?content.querySelector('[aria-current=true]'):name==='menu'||name==='bookmarks'?content.querySelector('button'):null;
  (preferred||initial||(!back.hidden?back:$('panel-close'))).focus({preventScroll:true});
 }
 const push=name=>open(name,undefined,'push');
 back.onclick=()=>{if(history.length)open(history.pop(),undefined,'back');};
 function geometry(){
  const overlay=!!current||closing;
  document.body.classList.toggle('panel-overlay',overlay);
  return {right:0,overlay,page:false};
 }
 const copyNotice=node('div',undefined,'reference-notice');copyNotice.hidden=true;copyNotice.setAttribute('role','status');document.body.append(copyNotice);
 function notifyCopy(message){clearTimeout(noticeTimer);copyNotice.textContent=message;copyNotice.hidden=false;noticeTimer=setTimeout(()=>copyNotice.hidden=true,4200);}
 function updateCopy(){
  if(!copyButton||current!=='menu')return;
  copyButton.disabled=accessBusy;
  copyButton.setAttribute('aria-busy',String(accessBusy));
  copyButton.setAttribute('data-copied',String(copyState==='copied'));
  copyButton.children[1].textContent=accessBusy?text('正在复制…','Copying…'):copyState==='copied'?text('已复制','Copied'):text('复制接入说明','Copy access guide');
 }
 function finishAccess(){clearTimeout(accessTimer);accessBusy=false;updateCopy();}
 function copyAccess(){
  if(accessBusy)return;accessBusy=true;copyState='';updateCopy();
  accessTimer=setTimeout(()=>{finishAccess();notifyCopy(text('接入说明暂不可用，请重试。','Access instructions are unavailable. Please retry.'));},12000);
  command({action:'access_enable'});
 }
 async function receiveAccess(value){
  access=value;signature='';paint();
  if(!accessBusy||!value?.enabled&&!value?.error)return;
  finishAccess();
  if(value.error||!value.token){notifyCopy(text('接入说明生成失败，请重试。','Could not prepare access instructions. Please retry.'));return;}
  try{await navigator.clipboard.writeText(accessText(value));
   copyState='copied';updateCopy();
   notifyCopy(text('已复制使用与接入说明。','Help and access instructions copied.'));}
  catch{notifyCopy(text('复制失败，请再次点击复制。','Copy failed. Click again to retry.'));}
 }
 function act(a){close();command(a);}
 // Single action list for the merged bar and the independent window.
 const tools=[
  ['new','新开浏览器','New browser window','window',()=>act({action:'new_instance'})],
  ['find','页内查找','Find in page','search',()=>{close({restore:false});openFind();},null,'Ctrl F'],
  ['bookmarks','收藏夹','Bookmarks','bookmark',()=>push('bookmarks')],
  ['downloads','下载','Downloads','download',()=>push('downloads'),null,'Ctrl J'],
  null,
  ['profiles','浏览身份','Browser profiles','profile',()=>push('profiles')],
  ['login','使用已保存的密码登录','Sign in with saved password','lock',()=>act({action:'password_use',profile:state.profile,origin:state.passwords.origin}),()=>state.passwords?.available&&state.passwords.saved],
  ['passwords','登录密码','Saved passwords','lock',()=>push('passwords')],
  ['clear','清理浏览数据','Clear browsing data','clear',confirmCookieClear,()=>state.cookies?.available],
  null,
  ['copy','复制接入说明','Copy access guide','copy',copyAccess],
  ['revoke','撤销外部接入','Revoke external access','disconnect',()=>act({action:'access_revoke'}),()=>access?.enabled],
  ['close','关闭当前窗口','Close window','close',()=>act({action:'close_instance'}),()=>state.embedded]
 ];
 function paint(){
  if(!current)return;
  const key=JSON.stringify([current,state.language,current==='tabs'||(current==='menu'&&!state.mergedTitlebar)?state.tabs?.map(t=>[t.tab_id,t.active,t.title,t.url,t.favicon]):null,current==='profiles'||current==='identity'?state.profiles:null,current==='profiles'?[state.profile,state.proxyTest]:null,current==='downloads'?state.downloads:null,current==='bookmarks'?[state.url,state.bookmarks]:null,current==='passwords'?[state.profile,state.passwords]:null,current==='menu'?[state.activity,state.savedPlugins,state.plugin,state.mergedTitlebar,state.embedded,state.profile,state.cookies?.available,access?.enabled,state.passwords]:null]);if(signature===key)return;signature=key;
  const focusedBookmark=current==='bookmarks'&&content.contains(document.activeElement)?[...content.querySelectorAll('button')].indexOf(document.activeElement):-1;
  const historyOpen=!!content.querySelector?.('.navi-history[open]');
  const focusedTool=content.contains(document.activeElement)?document.activeElement.dataset.tool:null;
  const focusedTab=content.contains(document.activeElement)?document.activeElement.dataset.tabId:null;
  const titles={tabs:text('标签页','Tabs'),menu:text('浏览器','Browser'),passwords:text('登录密码','Saved passwords'),downloads:text('下载','Downloads'),bookmarks:text('收藏夹','Bookmarks'),profiles:text('浏览身份','Browser profiles'),identity:text('新建身份','New profile'),edit_identity:text('编辑身份','Edit profile')};$('panel-title').textContent=titles[current];content.replaceChildren();
  for(const [id,name] of [['tab-stack','tabs'],['browser-menu','menu'],['bookmarks-button','bookmarks']])$(id).setAttribute('aria-expanded',String(current===name));
  if(current==='tabs'){
   for(const tab of state.tabs||[]){
    const label=tab.url==='about:blank'?text('正在加载','Loading page'):(tab.title||tab.url);
    const row=item(label,()=>act({action:'activate',tab_id:tab.tab_id}),null,tab.active?'✓':'');
    const glyph=node('span',undefined,'tab-icon panel-tab-icon');glyph.setAttribute('aria-hidden','true');paintTabIcon(glyph,tab);row.prepend(glyph);
    row.dataset.tabId=tab.tab_id;row.setAttribute('aria-current',String(!!tab.active));row.title=tab.url||label;
   }
   if(focusedTab)[...content.children].find(b=>b.dataset.tabId===focusedTab)?.focus({preventScroll:true});
  }else if(current==='menu'){
   // Candidate text is untrusted. Display its exact scope with plain text
   // and bind the button to the digest rendered at this moment.
   const plugin=state.plugin,tab_id=state.tabs?.find(t=>t.active)?.tab_id;
   if(state.activity){
    const {owner,label,steps}=state.activity;
    const history=node('details',undefined,'navi-history');
    history.open=historyOpen;
    history.append(node('summary','Navi · '+label+'   /   '+text('最近操作','Recent activity')));
    if(owner==='human')history.append(node('p',text('请在页面完成操作，完成后发消息告诉 Navi 继续。','Finish on the page and message Navi to continue.')));
    const states={running:text('进行中','Running'),completed:text('已执行','Executed'),failed:text('未完成','Incomplete'),handed_over:text('已交接','Handed over'),superseded:text('已重读','Read again')};
    for(const step of steps){
     const row=node('div');row.dataset.state=step.state;
     row.append(node('span',step.sequence+'  '+step.label),node('span',states[step.state]||''));
     history.append(row);
    }
    content.append(history,node('div',undefined,'panel-rule'));
   }
   if(plugin?.development){
    const work=plugin.development;
    const note=node('p',text('Navi · 仅预览本标签的地址栏和查找框宽度，原文件不变','Navi · Preview address and search widths in this tab only'),'plugin-scope');
    content.append(note);
    const allow=item(work.allowed?text('已允许临时编辑','Temporary edit allowed'):text('允许本任务编辑宽度副本','Allow editing a temporary copy'),
     ()=>act({action:'source_approve',tab_id,id:work.id}),'window');
    allow.dataset.tool='source-approve';allow.disabled=work.allowed;
   }
   if(plugin&&!plugin.revoked&&(plugin.draft||plugin.active)){
    const version=plugin.draft||plugin.active;
    const detail=node('p',[
     version.id+' · '+version.version+' · '+version.digest.slice(0,10),version.origin,
     version.table+' · '+version.columns.join(' / '),
     text('仅本任务、当前标签页，滚动并读取最多 '+version.maxRows+' 行','Read up to '+version.maxRows+' rows in this tab and task only'),
     plugin.last?text('上次读取 ','Last read ')+plugin.last.rows_read+text(' 行',' rows'):''
    ].filter(Boolean).join('\n'),'plugin-scope');
    content.append(detail);
    if(plugin.draft&&plugin.verified){
     const allow=item(plugin.approved?text('已允许试用','Trial allowed'):text('允许 Navi 试用此版本','Allow Navi to try this version'),
      ()=>act({action:'plugin_approve',tab_id,digest:version.digest,id:plugin.approval_request}),'bookmark');
     allow.dataset.tool='plugin-approve';allow.disabled=plugin.approved;
    }
   }
   const saved=state.savedPlugins;
   if(saved?.unavailable)content.append(node('p',text('本地插件库无法读取，已保留原文件。','Cannot read saved plugins. Original file preserved.'),'plugin-scope'));
   if(saved&&!saved.unavailable){
    const active=plugin?.active;
    if(active&&!plugin.draft&&!plugin.revoked&&!saved.items.some(i=>i.digest===active.digest)){
     const save=item(text('保存当前插件到本机','Save plugin locally'),
      ()=>act({action:'plugin_save',tab_id,digest:active.digest,origin:saved.origin}),'bookmark');
     save.dataset.tool='plugin-save';save.disabled=!!plugin.reading;
     save.title=text('仅保留此站点的插件定义，不保存网页数据和授权','Saves the declaration for this site without page data or approval');
    }
    if(saved.items.length){
     content.append(node('p',text('本站已保存 · 使用时需重新授权','Saved on this site · approval required'),'plugin-scope'));
     for(const version of saved.items){
      const forget=item(text('移除本机副本 ','Remove saved copy ')+version.id+' · '+version.version,
       ()=>act({action:'plugin_remove',tab_id,origin:saved.origin,digest:version.digest}),'disconnect');
      forget.dataset.tool='plugin-remove-'+version.digest;
     }
    }
   }
   if(plugin&&!plugin.revoked&&(plugin.draft||plugin.active||plugin.development)){
    const disable=item(text('停用此任务的插件和预览','Disable plugins and previews for this task'),()=>act({action:'plugin_disable',tab_id}),'disconnect');
    disable.dataset.tool='plugin-disable';content.append(node('div',undefined,'panel-rule'));
   }
   if(!state.mergedTitlebar&&state.tabs?.length){
    const tabList=node('div',undefined,'browser-panel-tabs');content.append(tabList);
    for(const tab of state.tabs||[]){
     const select=node('button',tab.title||tab.url||text('新标签页','New tab'));select.type='button';select.title=select.textContent;
     select.setAttribute('aria-current',String(!!tab.active));select.onclick=()=>act({action:'activate',tab_id:tab.tab_id});
     const remove=node('button','×');remove.type='button';remove.setAttribute('aria-label',text('关闭标签页 ','Close tab ')+select.title);remove.onclick=()=>act({action:'close',tab_id:tab.tab_id});
     const pair=node('div');pair.append(select,remove);tabList.append(pair);
    }
    item(text('新建标签页','New tab'),()=>act({action:'new_tab'}),'plus','Ctrl T');
   }
   for(const tool of tools){
    if(!tool){content.append(node('div',undefined,'panel-rule'));continue;}
    const [id,zh,en,glyph,run,available,shortcut]=tool;
    if(available&&!available())continue;
    const button=item(text(zh,en),run,glyph,shortcut);
    button.dataset.tool=id;
    if(['bookmarks','downloads','profiles','passwords'].includes(id)){
     const more=icon('next');more.innerHTML='<path d="m9 6 6 6-6 6"/>';more.setAttribute('class','panel-next');button.append(more);
    }
    if(id==='login')button.id='browser-use-password';
    if(id==='copy'){copyButton=button;button.id='browser-copy-access';updateCopy();}
   }
   if(focusedTool)([...content.children].find(b=>b.dataset.tool===focusedTool&&!b.disabled)||content.querySelector('button'))?.focus({preventScroll:true});
  }else if(current==='passwords'){
   const origins=Array.isArray(state.passwords?.origins)?state.passwords.origins.filter(origin=>typeof origin==='string'&&origin.trim()):[];
   if(!origins.length)empty(text('暂无已保存的登录密码','No saved passwords'),'profile');
   for(const origin of origins){let host=origin;try{host=new URL(origin).host||origin;}catch{}const line=node('div',undefined,'panel-record');line.append(node('strong',host));const remove=node('button',text('删除','Delete'),'panel-item');remove.onclick=()=>confirmPasswordClear(origin);line.append(remove);content.append(line);}
  }else if(current==='bookmarks'){
   if(/^https?:\/\//i.test(state.url||'')){
    const saved=(state.bookmarks||[]).some(bookmark=>bookmark.url===state.url);
    const toggle=item(saved?text('取消收藏此页','Remove current page from bookmarks'):text('收藏此页','Bookmark current page'),()=>command({action:'bookmark_toggle',tab_id:state.tabs?.find(t=>t.active)?.tab_id}),'bookmark');
    toggle.setAttribute('aria-pressed',String(saved));toggle.id='bookmark-current';
   }
   if(!state.bookmarks?.length)empty(text('收藏的网页会显示在这里。','Your saved pages will appear here.'),'bookmark');
   for(const b of state.bookmarks||[]){
    const row=node('div',undefined,'bookmark-row');
    const visit=node('button',undefined,'panel-item');visit.type='button';visit.title=b.url;
    const label=node('span',undefined,'item-label');
    label.append(node('span',b.title||b.url,'bookmark-name'));
    try{label.append(node('small',new URL(b.url).host));}catch{}
    visit.append(icon('bookmark'),label);visit.onclick=()=>act({action:'navigate',url:b.url});
    const remove=node('button',undefined,'icon-button');remove.type='button';remove.setAttribute('aria-label',text('移除收藏','Remove bookmark')+' '+(b.title||b.url));remove.title=text('移除收藏','Remove bookmark');
    remove.innerHTML='<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>';remove.onclick=()=>command({action:'bookmark_remove',bookmark_id:b.id});
    row.append(visit,remove);content.append(row);
   }
   if(focusedBookmark>=0){
    const actions=content.querySelectorAll('button');
    (actions[Math.min(focusedBookmark,actions.length-1)]||$('panel-close')).focus({preventScroll:true});
   }
  }else if(current==='downloads'){
   const labels=english()?{completed:'Completed',progressing:'Downloading',cancelled:'Cancelled',interrupted:'Interrupted'}:{completed:'已完成',progressing:'下载中',cancelled:'已取消',interrupted:'已中断'};
   if(!state.downloads?.length)empty(text('下载的文件会显示在这里。','Your downloads will appear here.'),'download');
   for(const d of [...(state.downloads||[])].reverse()){const card=node('div',undefined,'panel-record');card.append(node('strong',d.name),node('p',(labels[d.state]||d.state)+' · '+Math.ceil(d.received_bytes/1024)+' KB'));const actions=node('div',undefined,'record-actions');if(d.state==='completed'){const reveal=node('button',text('在文件夹中显示','Show in folder'));reveal.onclick=()=>command({action:'download_reveal',download_id:d.download_id});actions.append(reveal);}else if(['progressing','interrupted'].includes(d.state)){const cancel=node('button',text('取消下载','Cancel'));cancel.onclick=()=>command({action:'download_cancel',download_id:d.download_id});actions.append(cancel);}card.append(actions);content.append(card);}
  }else if(current==='profiles'){
   content.append(node('p',text('每个身份分别保存 Cookie 和网站数据。','Each profile keeps its own cookies and site data.'),'panel-caption'));
   for(const p of state.profiles||[]){const b=item(p.id==='default'?text('默认身份','Default profile'):p.label||p.id,()=>act({action:'profile_select',profile:p.id}));b.dataset.profile=p.id;b.classList.toggle('selected',state.profile===p.id);b.prepend(node('span',(p.id==='default'?'A':p.label||p.id).slice(0,1).toUpperCase(),'profile-badge'));if(state.profile===p.id)b.append(node('span',text('当前','Current'),'item-meta'));}
   content.append(node('div',undefined,'panel-rule'));item(text('新建身份','New profile'),()=>push('identity'),'plus').id='browser-create';
   const active=state.profiles?.find(p=>p.id===state.profile);
   if(active&&active.id!=='aieyra-account')item(text('编辑当前身份','Edit current profile'),()=>push('edit_identity')).id='browser-edit-identity';
   if(active?.proxy&&active.id!=='aieyra-account'){
    const pending=state.proxyTest?.profile===active.id&&state.proxyTest.state==='pending';
    const testProxy=item(text('测试代理连接','Test proxy connection'),()=>command({action:'proxy_test'}));
    testProxy.id='browser-test-proxy';testProxy.disabled=pending;
    const exitIP=item(text('查询代理出口 IP','Check proxy exit IP'),()=>command({action:'proxy_exit'}));
    exitIP.id='browser-proxy-exit';exitIP.disabled=pending;
    if(state.proxyTest?.profile===active.id&&state.proxyTest.ip){
     const reputation=item(text('查询出口路由名单','Check the exit route list'),()=>command({action:'proxy_reputation'}));
     reputation.id='browser-proxy-reputation';reputation.disabled=pending;
    }
   }
   const check=state.proxyTest;
   if(active&&check?.profile===active.id){
    const result=node('section');result.id='browser-proxy-result';result.setAttribute('role','status');
    result.append(node('strong',check.message));
    if(check.state==='passed'){
     const fields=node('dl');
     for(const [label,value] of [[text('出口 IP','Exit IP'),check.ip],[text('名单日期','List date'),check.published],[text('来源','Source'),check.source]]){
      if(value)fields.append(node('dt',label),node('dd',value));
     }
     if(fields.children.length)result.append(fields);
    }
    content.append(result);
   }
  }else if(current==='identity'||current==='edit_identity'){
   const form=node('form');form.id='identity-form';
   const editing=current==='edit_identity',active=editing?state.profiles?.find(p=>p.id===state.profile):null;
   if(editing)$('panel-title').textContent=text('编辑浏览身份','Edit browser profile');
   const proxyInput=globalThis.aieyraBrowserProxyInput;
   for(const [id,label,value,placeholder] of [['browser-name',text('身份名称','Name'),' ',text('例如：工作、个人','For example: Work, Personal')],['browser-timezone',text('时区','Timezone'),'Asia/Shanghai','Asia/Shanghai']]){const l=node('label',label),input=node('input');input.id=id;input.required=true;input.maxLength=80;input.value=value.trim();input.placeholder=placeholder;l.append(input);form.append(l);}
   const l=node('label',text('语言','Language')),select=node('select');select.id='browser-locale';for(const [value,label] of [['zh-CN','简体中文'],['en-US','English (US)'],['ja-JP','日本語']]){const option=node('option',label);option.value=value;select.append(option);}l.append(select);form.insertBefore(l,form.children[1]);
   function proxyField(parent,label,id,tag='input'){
    const row=node('label',label),control=node(tag);
    control.id=id;control.autocomplete='off';control.spellcheck=false;
    row.append(control);parent.append(row);
    return control;
   }
   const saved=active?.proxy?proxyInput.parse(active.proxy):null;
   const network=node('fieldset',undefined,'identity-network');
   network.append(node('legend',text('代理（可选）','Proxy (optional)')));
   const routing=node('div',undefined,'identity-proxy-routing');
   const protocol=proxyField(routing,text('协议','Protocol'),'browser-proxy-protocol','select');
   for(const id of proxyInput.protocols){const option=node('option',id.toUpperCase());option.value=id;protocol.append(option);}
   const port=proxyField(routing,text('端口','Port'),'browser-proxy-port');
   port.inputMode='numeric';port.maxLength=5;
   network.append(routing);
   const host=proxyField(network,text('主机','Host'),'browser-proxy');
   host.placeholder='proxy.example.com';
   const username=proxyField(network,text('用户名','Username'),'browser-proxy-username');
   const password=proxyField(network,text('密码','Password'),'browser-proxy-password');
   password.type='password';password.autocomplete='new-password';
   if(active?.proxy_authenticated)password.placeholder=text('已保存','Saved');
   const clear=node('input');clear.type='checkbox';
   if(active?.proxy_authenticated){
    const clearLabel=node('label',text('清除已保存认证','Clear saved authentication'),'identity-clear-auth');
    clearLabel.prepend(clear);network.append(clearLabel);
   }
   const importBox=proxyField(network,text('粘贴代理配置','Paste proxy configuration'),'browser-proxy-import','textarea');
   importBox.rows=2;importBox.maxLength=4096;
   importBox.addEventListener('blur',()=>{if(!importBox.value.trim())importBox.removeAttribute('aria-invalid');});
   const imported=node('button',text('预览导入','Preview import'),'panel-item');imported.type='button';imported.id='browser-preview-proxy';
   const notice=node('small');notice.setAttribute('role','status');notice.hidden=true;
   network.append(imported,notice);form.append(network);
   const report=message=>{notice.hidden=!message;notice.textContent=message;};
   const fill=values=>{for(const [name,control] of Object.entries({protocol,host,port,username,password}))control.value=values[name];};
   if(saved)fill(saved);
   imported.onclick=()=>{
    try{
     const values=proxyInput.parse(importBox.value,protocol.value);
     fill(values);clear.checked=false;
     importBox.value='';importBox.removeAttribute('aria-invalid');
     report(text('已填入代理字段','Proxy fields filled'));
    }catch{
     importBox.setAttribute('aria-invalid','true');importBox.focus();
     report(text('无法识别代理配置','Could not read proxy configuration'));
    }
   };
   if(active){form.querySelector('#browser-name').value=active.label;select.value=active.fingerprint.locale;select.disabled=true;const zone=form.querySelector('#browser-timezone');zone.value=active.fingerprint.timezone;zone.disabled=true;}
   const submit=node('button',editing?text('保存','Save'):text('创建并打开','Create and open'),'primary');submit.type='submit';submit.id='browser-save-identity';form.append(submit);
   form.onsubmit=e=>{
    e.preventDefault();if(!form.reportValidity())return;
    if(importBox.value.trim()){
     report(text('请先预览粘贴的配置','Preview the pasted configuration first'));imported.focus();return;
    }
    let proxy;
    try{
     proxy=proxyInput.format({protocol:protocol.value,host:host.value.trim(),port:port.value.trim(),username:username.value,password:password.value});
    }catch{
     report(text('请检查代理主机、端口和凭据','Check the proxy host, port and credentials'));return;
    }
    if(username.value&&protocol.value==='socks4'){
     report(text('请为用户名和密码认证选择 SOCKS5','Choose SOCKS5 for username and password authentication'));return;
    }
    if(username.value&&protocol.value==='socks5'){
     const bytes=new TextEncoder();
     if(!password.value||bytes.encode(username.value).length>255||bytes.encode(password.value).length>255){
      report(text('SOCKS5 用户名和密码各须为 1–255 字节','SOCKS5 usernames and passwords must each be 1–255 bytes'));return;
     }
    }
    const value={label:$('browser-name').value.trim(),proxy};
    if(editing)act({action:'profile_update',profile:active.id,clear_proxy_auth:clear.checked,...value});
    else act({action:'profile_create',locale:select.value,timezone:$('browser-timezone').value.trim(),...value});
   };content.append(form);
  }
 }
 function accessText(value){
  const base=value.base_url+'/api/browser/v1',tab=value.scope?.tabs?.find(t=>t.active)?.tab_id||value.scope?.tabs?.[0]?.tab_id||'';
  const shellQuote=source=>"'"+source.replaceAll("'","'\\''")+"'";
  const powershell='$h = @{ Authorization = "Bearer '+value.token+'" }; $requestId = [guid]::NewGuid().ToString(); $body = @{request_id=$requestId; arguments=@{action="snapshot";tab_id="'+tab+'"}} | ConvertTo-Json -Depth 6; Invoke-RestMethod -Method Post -Uri "'+base+'/execute" -Headers $h -ContentType "application/json" -Body $body | ConvertTo-Json -Depth 12';
  const wsl=value.wsl_client?['','WSL 无需 localhost 镜像，可用本机 Windows PowerShell 发起同一接口调用：',shellQuote(value.wsl_client)+' -NoProfile -NonInteractive -Command '+shellQuote(powershell),'保存回执中的 request_id；结果未知时，用相同 Authorization 查询 /requests/<request_id>。']:[];
  return ['Aieyra Browser · aieyra-browser/1','接入用户当前浏览器，沿用现有标签与登录状态。先读取 /status，再观察页面并完成用户任务。','有效期至 '+value.expires_at,'API: '+base,'Authorization: Bearer '+value.token,state.mergedTitlebar?'点击左上角浏览器图标展开或收起顶栏。Ctrl+L 输入网址，Ctrl+T 新建标签，Ctrl+Tab 切换。':'Ctrl+L 输入网址，Ctrl+T 新建标签，Ctrl+Tab 切换。','若返回 human_control，请等待当前人工输入完成；授权范围和有效期以 /status 为准。用户可在菜单撤销接入。','','最小 Python 接入（在浏览器所在系统的 Python 运行，标准库）：','import json, uuid, urllib.request',`base = ${JSON.stringify(base)}`,`headers = {"Authorization": "Bearer ${value.token}", "Content-Type": "application/json"}`,'def call(path, body=None):','    data = None if body is None else json.dumps(body).encode("utf-8")','    req = urllib.request.Request(base + path, data=data, headers=headers)','    with urllib.request.urlopen(req, timeout=100) as response:','        return json.load(response)','print(call("/status"))','request_id = str(uuid.uuid4())',`print(call("/execute", {"request_id": request_id, "arguments": {"action": "snapshot", "tab_id": ${JSON.stringify(tab)}}}))`,'# 连接中断或返回 running：按原编号查询，切勿换编号重投。','print(call("/requests/" + request_id))',...wsl,'','POST /execute: {request_id, arguments:{action, tab_id?, ...}}','GET /status: 当前授权标签组；GET /requests/<request_id>: 原操作回执。','同一编号与相同参数只执行一次；编号参数冲突返回 409。每次授权最多保留 64 次操作，满后先撤销再生成。','可用动作及参数（tab_id 通用；省略时使用当前活动标签）：',JSON.stringify(value.actions,null,2),'','先 snapshot/find，随后依赖动作顺序执行。分页使用 offset/limit 与 text_offset/text_limit。','用户接管会返回 human_control；等输入结束后重新 snapshot。stale_snapshot 要重新观察。','未开放任意 JavaScript、本地文件上传、浏览身份/设置管理。HTTP 不接受网页 Origin/CORS。','完整动作参数以本说明下列接口目录为准；操作结果未知时查询原编号，避免重复执行。'].join('\n');
 }
 panel.addEventListener('keydown',event=>{
  if(!current||event.key!=='Tab'||event.defaultPrevented)return;
  const controls=[...panel.querySelectorAll('button,input,select,textarea,a[href]')].filter(b=>!b.disabled&&b.tabIndex>=0&&b.getClientRects().length);
  const index=controls.indexOf(document.activeElement);
  if(controls.length&&(index<0||index===(event.shiftKey?0:controls.length-1))){
   event.preventDefault();controls[event.shiftKey?controls.length-1:0].focus();
  }
 });
 content.addEventListener('keydown',event=>{
  const menu=current==='menu';
  if(!menu&&current!=='tabs')return;
  if(!['Home','End','ArrowUp','ArrowDown'].includes(event.key))return;
  const rows=[...content.querySelectorAll(menu?'button:not(:disabled)':'[data-tab-id]')];if(!rows.length)return;
  const index=rows.indexOf(document.activeElement),forward=event.key==='ArrowDown';
  const next=event.key==='Home'?0:event.key==='End'?rows.length-1:(index+(forward?1:-1)+rows.length)%rows.length;
  event.preventDefault();rows[next].focus();
 });
 $('menu-shade').onclick=close;$('panel-backdrop').onclick=close;
 $('browser-menu').onkeydown=event=>{
  if(event.key!=='ArrowDown'||current==='menu')return;
  event.preventDefault();open('menu');
 };
 $('browser-menu').onclick=()=>open('menu');$('panel-close').onclick=()=>close({focusIcon:true});$('bookmarks-button').onclick=()=>open('bookmarks');
 window.addEventListener('resize',()=>{geometry();layout();});
 return {update(s){state=s;paint();},receiveAccess,geometry,close,open,get active(){return current;}};
};
