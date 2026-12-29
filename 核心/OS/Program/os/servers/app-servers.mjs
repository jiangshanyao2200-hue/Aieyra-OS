// AI-NODE: os.servers | 服务器管理 | #servers-view | workspace.servers
// AI-CHAIN: os.desktop -> os.servers | 从公共工具管理用户授权的 SSH 档案、监控与终端 | workspace | workspace.servers
import {Terminal} from '../../../Client/Desktop/ui/vendor/xterm.mjs';
import {FitAddon} from '../../../Client/Desktop/ui/vendor/xterm-fit.mjs';
import {Unicode11Addon} from '../../../Client/Desktop/ui/vendor/xterm-unicode11.mjs';
import {openTerminal as mountTerminal} from '../../../Client/Desktop/ui/terminal-host.mjs';
import {cropImage} from '../../../../../中枢/UI/image-crop.mjs';

export function setupServerDesk(api,navigation){
 const root=document.createElement("section");root.id="servers-view";root.setAttribute("aria-label","服务器管理");
 root.innerHTML=`<main class="app-main">
 <section id="sv-v-list" aria-label="服务器">
  <div id="sv-rows" class="sv-rows"></div>
  <button id="sv-ask-add" class="sv-add" type="button"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></i><span>添加服务器</span></button>
 </section>
 <section id="sv-v-detail" aria-label="服务器详情" hidden>
  <button id="sv-server-back" type="button" class="sv-back" aria-label="返回服务器列表">‹ 列表</button>
  <header class="sv-hero">
   <span id="sv-d-cover" class="sv-cover"></span>
   <div class="sv-identity">
    <h1 id="sv-d-name"></h1>
    <p id="sv-d-os"></p>
    <p class="sv-address"><svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg><span id="sv-d-address">已隐藏</span><button id="sv-d-reveal" class="sv-link" type="button">显示</button></p>
   </div>
   <div id="sv-d-actions" class="sv-actions"></div>
  </header>
  <p id="sv-summary"></p>
  <details id="sv-server-manage"><summary>管理</summary><div id="sv-m-rows"></div></details>
  <p id="sv-d-error" class="sv-error" role="status" hidden></p>
  <section id="sv-trust" hidden>
 <strong>首次连接，请向管理员核对主机指纹</strong><code id="sv-digest"></code><div><button id="sv-reject">取消</button><button id="sv-accept">核对无误，连接</button></div>
</section><div id="sv-d-tiles" class="sv-tiles"></div>
  <div class="sv-columns">
   <section><h2><svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="4.5" width="11" height="7" rx="1.6"/><path d="M5 8h.01M7.5 8h3.5"/></svg>硬盘</h2><div id="sv-d-disks" class="sv-lines"></div></section>
   <section><h2><svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 10.5 5.5 7l2.5 2.5L11 5.5l2.5 2.5"/></svg>进程</h2><div id="sv-d-procs" class="sv-lines"></div></section>
   <section><h2><svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2 13 4.8v6.4L8 14 3 11.2V4.8L8 2Z"/><path d="M3 4.8 8 7.6l5-2.8M8 7.6V14"/></svg>容器</h2><div id="sv-d-boxes" class="sv-lines"></div></section>
  </div>
  <section class="sv-terminal" id="sv-terminal" hidden><header><span id="sv-t-title">终端</span><button id="sv-t-close" class="pill" type="button">关闭</button></header><div id="sv-t-screen"></div></section>
 </section>
<form id="sv-form" hidden autocomplete="off">
 <header><h2 id="sv-form-title">添加服务器</h2><button type="button" id="sv-import">从 SSH 配置导入</button></header>
 <label class="wide" id="sv-import-field" hidden>导入主机<select id="sv-alias" aria-label="选择 SSH 主机"></select></label>
 <label>名称<input id="sv-name" maxlength="60" placeholder="例如 生产环境"></label>
 <label>分组<input id="sv-group" maxlength="60" placeholder="可选"></label>
 <label>主机地址<input id="sv-host" required maxlength="255" placeholder="IP 或域名" spellcheck="false"></label>
 <label>端口<input id="sv-port" required type="number" min="1" max="65535" value="22"></label>
 <label>登录用户<input id="sv-user" required maxlength="80" spellcheck="false"></label>
 <label>认证方式<select id="sv-auth"><option value="password">密码</option><option value="key">私钥</option><option value="agent">SSH Agent</option></select></label>
 <label id="sv-key-field" class="wide">本机私钥文件<span><input id="sv-key_path" spellcheck="false"><button id="sv-pick" type="button">选择文件</button></span></label>
 <label id="sv-secret-field" class="wide"><span id="sv-secret-label">密码</span><input id="sv-secret" type="password" autocomplete="new-password" maxlength="8192"></label>
 <label id="sv-clear-field" class="wide"><span><input type="checkbox" id="sv-clear">清除已保存的密钥口令</span></label>
 <label class="wide">备注<textarea rows="2" maxlength="1200" id="sv-notes" placeholder="仅记录用途等普通资料，请勿填写凭据"></textarea></label>
 <footer><span>凭据由系统加密保存在本机</span><button type="button" id="sv-cancel">取消</button><button type="submit" id="sv-save">保存</button></footer>
</form>
</main>
<div id="sv-app-notice" class="app-notice" role="status" hidden></div>
`;root.hidden=true;
 const $=id=>root.querySelector('#sv-'+id);
 function el(tag,cls='',value=''){const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;}
 function orb(label,path,callback){
  const n=el('button','sv-action');n.type='button';n.setAttribute('aria-label',label);
  n.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';n.append(el('span','',label));n.onclick=callback||null;return n;
 }
 let notice;
 function say(text,error=false){
  clearTimeout(notice);const box=$('app-notice');box.hidden=false;box.dataset.error=String(error);
  box.textContent=text;notice=setTimeout(()=>box.hidden=true,error?6500:2300);
 }
 async function call(p){
  const r=await api.serverDesk(p);
  if(!r?.ok)throw Error(r?.error||'服务器管理暂时不可用');
  return r;
 }
 const run=fn=>async()=>{try{await fn();}catch(e){say(e.message,true);}};
const SAMPLE_MS=4000,HISTORY=40,REVEAL_MS=20000;
const ICON={
 servers:'<rect x="4" y="4" width="16" height="6.5" rx="2"/><rect x="4" y="13.5" width="16" height="6.5" rx="2"/><path d="M8 7.2h.01M8 16.8h.01"/>',
 manage:'<path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="1.8" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="1.8" fill="currentColor" stroke="none"/>',
 terminal:'<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m8 10 2.5 2L8 14M13 15h3"/>',
 probe:'<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><circle cx="12" cy="12" r="4"/>',
 refresh:'<path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3l1.7-1.8M20 20v-4.5h-4.5"/>',
 picture:'<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m5 17 4.5-4 3 2.5 3-3 3.5 3.5"/>',
 remove:'<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
 edit:'<path d="m5 19 1-4L16 5l3 3L9 18zM14 7l3 3"/>',
};
let servers=[],selected='',view='list',visible=false;
const histories=new Map(),rows=new Map(),inflight=new Set(),charts=new Map();
const bytes=kb=>{const n=Number(kb)||0;return n>=1073741824?(n/1073741824).toFixed(1)+' TB':n>=1048576?(n/1048576).toFixed(1)+' GB':(n/1024).toFixed(0)+' MB';};
const rate=v=>v==null?'—':v>=1048576?(v/1048576).toFixed(1)+' MB/s':(v/1024).toFixed(v>=102400?0:1)+' KB/s';
const total=v=>{const n=Number(v)||0;return n>=1099511627776?(n/1099511627776).toFixed(1)+' TB':(n/1073741824).toFixed(1)+' GB';};
const uptime=s=>{const d=Math.floor(s/86400),h=Math.floor(s%86400/3600);return d?d+' 天 '+h+' 小时':h+' 小时 '+Math.floor(s%3600/60)+' 分';};
const percent=v=>v==null?'—':Math.round(v)+'%';
const level=p=>p>=90?'critical':p>=75?'high':'';
const osName=s=>[s.facts?.os,s.facts?.cores?s.facts.cores+' 核':''].filter(Boolean).join('　');
function bar(pct){const b=el('span','sv-bar'),i=el('i');i.style.transform=`scaleX(${Math.min(100,Math.max(0,pct||0))/100})`;const l=level(pct);if(l)i.dataset.level=l;b.append(i);return b;}
function hash(text){let h=2166136261;for(const c of String(text)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}

// 默认图：OS 的玻璃圆里一台线条服务器。颜色全部来自主题文字色，不用彩色块；
// 每台的机位数和指示灯位置由编号决定，同一台永远一样。
function art(id){
 const h=hash(id),slots=2+h%2,top=slots===2?27:21,lamp=i=>(h>>>(i*2))&1;
 let body='';
 for(let i=0;i<slots;i++){const y=top+i*13;body+=`<rect x="22" y="${y}" width="36" height="9.5" rx="3"/><circle class="lamp" cx="${lamp(i)?28:52}" cy="${y+4.75}" r="1.4"/><path d="M${lamp(i)?34:28} ${y+4.75}h${8+(h>>>(i+3))%7}"/>`;}
 return `<svg viewBox="0 0 80 80" aria-hidden="true"><g class="sv-art">${body}</g></svg>`;
}
const covers=new WeakMap();
function paintCover(node,s){
 node.dataset.state=s.error?'error':s.connected?'ok':'';
 const key=s.image||'art:'+s.id;if(covers.get(node)===key)return;covers.set(node,key);
 if(s.image){const img=el('img');img.alt='';img.src=s.image;node.replaceChildren(img);}else node.innerHTML=art(s.id);
}
function remember(id,s){const h=histories.get(id)||{cpu:[],mem:[],rx:[],io:[]};h.cpu.push(s.cpu);h.mem.push(s.mem_used_pct);h.rx.push((s.rx_rate||0)+(s.tx_rate||0));h.io.push((s.read_rate||0)+(s.write_rate||0));for(const k of ['cpu','mem','rx','io'])if(h[k].length>HISTORY)h[k].shift();h.seq=(h.seq||0)+1;histories.set(id,h);}

// 走势图：平滑曲线加淡淡的面积；每来一个新点，整条线在一个采样周期里匀速向左滑一格，
// 看起来是连续流动而不是一跳一跳。页面看不见时浏览器会暂停动画。
const SVG='http://www.w3.org/2000/svg',W=100,H=30,STEP=W/(HISTORY-1);
function smooth(points){
 if(points.length<2)return points.length?`M${points[0][0]} ${points[0][1]}`:'';
 let d=`M${points[0][0]} ${points[0][1]}`;
 for(let i=0;i<points.length-1;i++){const [x0,y0]=points[Math.max(0,i-1)],[x1,y1]=points[i],[x2,y2]=points[i+1],[x3,y3]=points[Math.min(points.length-1,i+2)];
  d+=` C${(x1+(x2-x0)/6).toFixed(2)} ${(y1+(y2-y0)/6).toFixed(2)} ${(x2-(x3-x1)/6).toFixed(2)} ${(y2-(y3-y1)/6).toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`;}
 return d;
}
function chart(key){
 let c=charts.get(key);if(c)return c;
 const svg=document.createElementNS(SVG,'svg'),g=document.createElementNS(SVG,'g'),area=document.createElementNS(SVG,'path'),line=document.createElementNS(SVG,'path');
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('sv-chart');
 area.classList.add('area');line.classList.add('line');g.append(area,line);svg.append(g);
 c={svg,g,area,line,seq:0,top:1};charts.set(key,c);return c;
}
function paintChart(key,values=[],max=100,seq=0){
 const c=chart(key),peak=Math.max(...values.map(v=>v||0),0);
 // 速率类按最近峰值留出空间，并缓慢回落，避免刻度一跳一跳。
 c.top=max===100?100:Math.max(max,peak*1.2,c.top*.92);
 const start=W-(values.length-1)*STEP,pts=values.map((v,i)=>[start+i*STEP,H-1-(Math.max(0,v||0)/c.top)*(H-3)]);
 const d=smooth(pts);c.line.setAttribute('d',d);c.area.setAttribute('d',pts.length?d+` L${pts.at(-1)[0]} ${H} L${pts[0][0]} ${H} Z`:'');
 if(seq>c.seq&&c.seq>0&&values.length>1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)c.g.animate([{transform:`translateX(${STEP}px)`},{transform:'translateX(0)'}],{duration:SAMPLE_MS,easing:'linear'});
 c.seq=seq;return c.svg;
}

function cell(label,value,detail,pct){const c=el('div','sv-cell');c.append(el('small','',label),el('b','',value));if(pct!==undefined)c.append(bar(pct));c.append(el('em','',detail||' '));return c;}
function metrics(l){return [
 cell('CPU',percent(l?.cpu),l?(l.cores||'—')+' 核　负载 '+String(l.load||'').split(' ')[0]:'',l?.cpu),
 cell('内存',percent(l?.mem_used_pct),l?bytes(l.mem_total_kb-l.mem_avail_kb)+' / '+bytes(l.mem_total_kb):'',l?.mem_used_pct),
 cell('硬盘',percent(l?.disk_used_pct),l?bytes(l.disk_used_kb)+' / '+bytes(l.disk_total_kb):'',l?.disk_used_pct),
 cell('带宽',l?'↓ '+rate(l.rx_rate):'—',l?'↑ '+rate(l.tx_rate):''),
 cell('运行',l?uptime(l.uptime_s):'—',l?(l.containers?.length?l.containers.length+' 容器　':'')+(l.procs||0)+' 进程':''),
];}
// IP 是敏感信息：列表和管理页一律不显示。
function paintRows(){
 const box=$('rows'),ids=new Set(servers.map(s=>s.id));
 for(const [id,row] of rows)if(!ids.has(id)){row.node.remove();rows.delete(id);}
 for(const s of servers){
  let row=rows.get(s.id);
  if(!row){
   const node=el('button','sv-row');node.type='button';const cover=el('span','sv-cover'),copy=el('span','sv-copy'),name=el('strong'),meta=el('span','sv-sub'),state=el('span','sv-state'),cells=el('span','sv-cells');
   copy.append(name,meta,state);node.append(cover,copy,cells);node.onclick=()=>openDetail(s.id);box.append(node);row={node,cover,name,meta,state,cells};rows.set(s.id,row);
  }
  paintCover(row.cover,s);row.name.textContent=s.name;row.meta.textContent=s.group||osName(s)||'SSH';
  row.state.textContent=s.connected?'已连接':s.last?'上次采样':'未连接';row.state.dataset.state=s.error?'error':s.connected?'ok':'';row.node.setAttribute('aria-label',s.name+'　'+row.state.textContent);
  row.cells.replaceChildren(...metrics(s.last));
 }
}
const TILE_ICONS={
 cpu:'<rect x="4.5" y="4.5" width="7" height="7" rx="1.2"/><path d="M6.5 2v2.5M9.5 2v2.5M6.5 11.5V14M9.5 11.5V14M2 6.5h2.5M2 9.5h2.5M11.5 6.5H14M11.5 9.5H14"/>',
 mem:'<rect x="2.5" y="4.5" width="11" height="7" rx="1.4"/><path d="M5.5 7v2M8 7v2M10.5 7v2"/>',
 net:'<path d="M4.5 11.5 4.5 4.5M2.5 6.5l2-2 2 2M11.5 4.5v7M9.5 9.5l2 2 2-2"/>',
 io:'<rect x="2.5" y="4.5" width="11" height="7" rx="1.5"/><path d="M5 8h.01M7.5 8h3.5"/>',
};
function tile(kind,label,value,foot,graph){
 const t=el('div','sv-tile'),head=el('div','sv-tile-head'),title=el('small','sv-tile-label');
 t.dataset.kind=kind;
 title.innerHTML='<svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true">'+(TILE_ICONS[kind]||'')+'</svg><span>'+label+'</span>';
 head.append(title,el('b','',value));t.append(head);if(graph)t.append(graph);
 const f=el('div','sv-tile-foot');for(const part of foot)f.append(el('span','',part));t.append(f);return t;
}
function line(name,value,detail,pct){const row=el('div','sv-line'),top=el('div','sv-line-top');top.append(el('span','',name),el('b','',value));row.append(top);if(pct!==undefined)row.append(bar(pct));if(detail)row.append(el('em','',detail));return row;}
function paintActions(s){
 const connect=orb(s.connected?'断开':'连接',s.connected?ICON.servers:ICON.probe,run(()=>s.connected?disconnect(s):connectTo(s)));
 connect.id='sv-connect';connect.disabled=connecting.has(s.id);
 const edit=orb('编辑',ICON.edit,()=>editServer(s));edit.disabled=!!term||connect.disabled;
 const tools=[connect];
 if(s.connected)tools.push(orb('终端',ICON.terminal,()=>void openTerminal()),orb('刷新',ICON.refresh,()=>void sample(s)));
 tools.push(edit);$('d-actions').replaceChildren(...tools);
}
let revealTimer=0;
function hideAddress(){clearTimeout(revealTimer);$('d-address').textContent='已隐藏';$('d-address').dataset.hidden='true';$('d-reveal').textContent='显示';}
$('d-reveal').onclick=()=>{
 const s=servers.find(x=>x.id===selected);if(!s)return;
 if($('d-address').dataset.hidden!=='true'){hideAddress();return;}
 $('d-address').textContent=s.user+'@'+s.host+(s.port!==22?':'+s.port:'');$('d-address').dataset.hidden='false';$('d-reveal').textContent='隐藏';
 clearTimeout(revealTimer);revealTimer=setTimeout(hideAddress,REVEAL_MS);
};
function paintDetail(){
 const s=servers.find(x=>x.id===selected);if(!s)return;
 paintCover($('d-cover'),s);$('d-name').textContent=s.name;
 $('d-os').textContent=[s.facts?.os,s.facts?.kernel,s.facts?.model].filter(Boolean).join('　');
 $('d-error').textContent=s.error||'';$('d-error').hidden=!s.error;
 const l=s.last,h=histories.get(s.id);if(!l){for(const id of ['d-tiles','d-disks','d-procs','d-boxes'])$(id).replaceChildren();return;}
 const tiles=[
  tile('cpu','CPU',percent(l.cpu),[(l.cores||'—')+' 核','负载 '+String(l.load||'—').split(' ')[0]],paintChart('cpu',h?.cpu,100,h?.seq)),
  tile('mem','内存',percent(l.mem_used_pct),[bytes(l.mem_total_kb-l.mem_avail_kb)+' / '+bytes(l.mem_total_kb),l.swap_total_kb?'Swap '+percent(l.swap_used_pct):'缓存 '+bytes(l.mem_cached_kb)],paintChart('mem',h?.mem,100,h?.seq)),
  tile('net','带宽','↓ '+rate(l.rx_rate),['↑ '+rate(l.tx_rate),(l.conns||0)+' 连接'],paintChart('net',h?.rx,1024,h?.seq)),
  tile('io','读写','读 '+rate(l.read_rate),['写 '+rate(l.write_rate),'↓ '+total(l.net_rx)],paintChart('io',h?.io,1024,h?.seq)),
 ];
 $('d-tiles').replaceChildren(...tiles);
 $('d-disks').replaceChildren(...(l.disks||[]).slice(0,32).map(d=>{const p=d.total_kb?d.used_kb*100/d.total_kb:0;return line(d.mount,percent(p),bytes(d.used_kb)+' / '+bytes(d.total_kb),p);}));
 $('d-procs').replaceChildren(...(l.top||[]).slice(0,16).map(p=>line(p.name,p.cpu+'%','RAM '+p.mem+'% · #'+p.pid)));
 $('d-boxes').replaceChildren(...(l.containers?.length?l.containers.slice(0,64).map(c=>line(c.name,'',c.status)):[el('p','sv-none','无容器')]));
}
// 换图：和头像同一个裁切弹窗，保存后所有位置立刻换上。
const imageChoices=new Map();
let pendingList=null;
function imageChoice({id}){
 const ticket=Symbol();imageChoices.set(id,ticket);
 return ()=>imageChoices.get(id)===ticket&&servers.find(row=>row.id===id);
}
// 列表刷新会替换对象。回执只更新原 ID 的现行记录，也不能被在途的旧列表覆盖。
function applyImage(resolve,image,message){
 const row=resolve();if(!row)return;
 row.image=image;pendingList?.set(row.id,image);
 if(view==='list'){paintRows();return;}
 if(view!=='detail'||selected!==row.id)return;
 paintCover($('d-cover'),row);
 if($('server-manage').open)paintManage();
 if(message&&visible)say(message);
}
async function changeImage(s){
 const current=imageChoice(s);try{
  const picked=await call({action:'image_pick',id:s.id});if(picked.cancelled||!current())return;
  const image=await cropImage(picked.source,{title:'裁切 '+s.name+' 的图',frame:[320,320],round:true,output:[256,256],previews:[{size:72,label:'列表里'},{size:40,label:'小图'}]});
  if(!image||!current())return;
  const saved=await call({action:'image_data',id:s.id,data:image});applyImage(current,saved.image,'已换上新图');
 }catch(e){if(current()&&selected===s.id)say(e.message,true);}
}
async function resetImage(s){const current=imageChoice(s);try{await call({action:'image_clear',id:s.id});applyImage(current,'');}catch(e){if(current()&&selected===s.id)say(e.message,true);}}
async function randomImage(s){const current=imageChoice(s);try{const result=await call({action:'image_random',id:s.id});applyImage(current,result.image,'已随机选择头像');}catch(e){if(current()&&selected===s.id)say(e.message,true);}}
function armed(button,label,run){
 let disarmTimer=0,running=false;
 button.onclick=()=>{
  if(running||button.disabled)return;
  if(button.dataset.armed!=='true'){
   button.dataset.armed='true';button.querySelector('span').textContent='确认'+label;
   clearTimeout(disarmTimer);
   disarmTimer=setTimeout(()=>{if(button.isConnected&&!running){button.dataset.armed='false';button.querySelector('span').textContent=label;}},3000);
   return;
  }
  clearTimeout(disarmTimer);
  running=true;button.disabled=true;button.dataset.armed='false';
  Promise.resolve(run()).finally(()=>{
   running=false;
   if(button.isConnected){button.disabled=false;button.querySelector('span').textContent=label;}
  });
 };
 return button;
}
function paintManage(){
 $('m-rows').replaceChildren(...servers.filter(s=>s.id===selected).map(s=>{
  const row=el('div','sv-manage-row'),cover=el('button','sv-cover sv-cover-edit'),copy=el('span','sv-copy'),actions=el('div','sv-actions');
  cover.type='button';cover.setAttribute('aria-label','更换 '+s.name+' 的图');cover.onclick=()=>void changeImage(s);paintCover(cover,s);
  copy.append(el('strong','',s.name),el('span','sv-sub',({key:'密钥',password:'密码',agent:'SSH Agent'})[s.auth]));
  const remove=armed(orb('移除服务器',ICON.remove),'移除服务器',()=>call({action:'remove',id:s.id}).then(()=>{histories.delete(s.id);if(selected===s.id){closeTerminal();selected='';show('list');}return refresh();}).catch(e=>say(e.message,true)));remove.dataset.danger='true';
  actions.append(orb('上传',ICON.picture,()=>void changeImage(s)),orb('随机',ICON.refresh,()=>void randomImage(s)));
  const clearImage=orb('移除',ICON.remove,()=>void resetImage(s));clearImage.setAttribute('aria-label','移除头像');clearImage.disabled=!s.image;actions.append(clearImage);
  actions.append(remove);
  row.append(cover,copy,actions);return row;
 }));
}

const current=()=>servers.find(s=>s.id===selected),connecting=new Set();
let timer,edited=null,version=0,challenge=null,dirty=false;
function paint(){
 if(view==='list')paintRows();
 if(view!=='detail'||!current())return;
 const s=current();
 paintDetail();
 $('summary').textContent=[s.group,s.connected?'已连接':'未连接',!s.connected&&s.last?'上次采样':'',s.notes].filter(Boolean).join('　');
 root.querySelector('.sv-columns').hidden=!s.last;
}
function cancelTrust(){challenge=null;$('trust').hidden=true;}
function show(next){
 version++;clearTimeout(timer);cancelTrust();hideAddress();$('app-notice').hidden=true;
 if(next!=='form'){$('form').reset();edited=null;}
 if(next!=='detail')closeTerminal();
 view=next;$('v-list').hidden=view!=='list';$('v-detail').hidden=view!=='detail';$('form').hidden=view!=='form';
 $('server-manage').open=false;root.querySelector('.app-main').scrollTop=0;
 paint();if(current()&&view==='detail')paintActions(current());schedule();
}
function openDetail(id){selected=id;charts.clear();show('detail');if(current()?.connected)void sample(current());}
async function refresh(){
 const ticket=version,changed=new Map();pendingList=changed;
 let r;
 try{
  r=await call({action:'list'});
  if(ticket!==version||pendingList!==changed)return;
 }finally{if(pendingList===changed)pendingList=null;}
 servers=r.servers;
 for(const row of servers)if(changed.has(row.id))row.image=changed.get(row.id);
 if(imageChoices.size){
  const ids=new Set(servers.map(row=>row.id));
  for(const id of imageChoices.keys())if(!ids.has(id))imageChoices.delete(id);
 }
 for(const s of servers)if(s.last&&!histories.has(s.id))remember(s.id,s.last);
 if(view==='detail'){
  if(!current())return show('list');
  paintActions(current());if($('server-manage').open)paintManage();
 }
 paint();schedule();return true;
}
function schedule(){
 clearTimeout(timer);
 if(visible&&!term&&view==='detail'&&current()?.connected)timer=setTimeout(()=>sample(current()),SAMPLE_MS);
}
async function sample(s){
 if(!visible||term||!s?.connected||inflight.has(s.id)||view!=='detail'||s!==current())return;
 inflight.add(s.id);
 try{
  const r=await call({action:'status',id:s.id});
  if(!s.connected||!servers.includes(s))return;
  s.error='';s.last=r.sample;s.facts=r.sample;remember(s.id,r.sample);
 }catch(e){
  if(s.connected&&servers.includes(s)){
   s.error=e.message;
   try{s.connected=!!(await call({action:'list'})).servers.find(i=>i.id===s.id)?.connected;}catch{s.connected=false;}
   if(current()===s)paintActions(s);
  }
 }finally{inflight.delete(s.id);if(visible)paint();schedule();}
}
async function disconnect(s){
 closeTerminal();cancelTrust();clearTimeout(timer);
 await call({action:'disconnect',id:s.id});s.connected=false;s.error='';paint();if(current()===s)paintActions(s);
}
async function connectTo(s,trust){
 if(!visible||current()!==s||connecting.has(s.id))return;
 cancelTrust();connecting.add(s.id);paintActions(s);const ticket=version;
 try{
  const r=await call({action:'connect',id:s.id,trust});
  if(ticket!==version||!visible||current()!==s){
   if(r.server?.connected)await disconnectStale(s.id);
   return;
  }
  if(r.challenge){
   challenge={s,key:r.challenge};$('trust').hidden=false;
   const bytes=String.fromCharCode(...r.challenge.match(/../g).map(x=>parseInt(x,16)));
   $('digest').textContent=s.name+'   SHA256:'+btoa(bytes).replace(/=+$/,'');
   $('trust').scrollIntoView({block:'nearest'});$('reject').focus();return;
  }
  Object.assign(s,r.server);paint();void sample(s);
 }finally{connecting.delete(s.id);if(current()===s)paintActions(s);}
}
async function disconnectStale(id){await call({action:'disconnect',id});if(visible)await refresh();}
$('accept').onclick=run(()=>challenge&&connectTo(challenge.s,challenge.key));
$('reject').onclick=cancelTrust;
function authFields(){
 const key=$('auth').value==='key',agent=$('auth').value==='agent';
 $('key-field').hidden=!key;$('key_path').required=key;$('secret-field').hidden=agent;
 $('secret-label').textContent=key?'私钥口令（如有）':'登录密码';
 $('secret').placeholder=edited?'留空保留同一账号的原凭据':'';
 $('clear-field').hidden=!key||edited?.auth!=='key';
 $('secret').required=!key&&!agent&&!edited;
}
function editServer(s){
 edited=s||null;$('form').reset();$('import-field').hidden=true;$('import').hidden=!!s;
 $('form-title').textContent=s?'编辑服务器':'添加服务器';
 if(s)for(const k of ['name','group','host','port','user','auth','key_path','notes'])$(k).value=s[k]??'';
 show('form');$('auth').dispatchEvent(new Event('change'));$('name').focus();
}
$('auth').onchange=()=>{$('secret').value='';$('clear').checked=false;authFields();};
$('pick').onclick=run(async()=>{const ticket=version;const r=await call({action:'chooseKey'});if(ticket===version&&r.path)$('key_path').value=r.path;});
$('import').onclick=run(async()=>{
 const ticket=version,{items}=await call({action:'importable'});if(ticket!==version)return;
 const list=items.filter(i=>!i.added&&!i.proxy);
 if(!list.length)return say('没有可直接导入的 SSH 主机。跳板机配置不会自动展开。');
 const menu=$('alias');$('import-field').hidden=false;menu.replaceChildren(new Option('选择 SSH 主机',''),...list.map((s,i)=>new Option(s.alias,String(i))));
 menu.onchange=()=>{
  const s=list[menu.value];if(!s)return;
  for(const k of ['host','port','user','key_path'])$(k).value=s[k]||'';
  $('name').value=s.alias;$('auth').value=s.key_path?'key':'agent';$('auth').dispatchEvent(new Event('change'));
 };menu.focus();
});
$('form').onsubmit=async e=>{
 e.preventDefault();if($('save').disabled)return;
 const payload={action:'save',id:edited?.id,revision:edited?.revision,clear:$('clear').checked};
 for(const k of ['name','group','host','port','user','auth','key_path','notes','secret'])payload[k]=$(k).value;
 $('secret').value='';$('save').disabled=true;const ticket=version;
 try{
  const r=await call(payload);histories.delete(r.server.id);
  if(ticket===version&&visible){
   show('list');const listVersion=version;
   if(await refresh()&&listVersion===version&&visible&&view==='list'&&servers.some(row=>row.id===r.server.id))openDetail(r.server.id);
  }
  else dirty=true;
 }catch(e){say(e.message,true);}finally{$('save').disabled=false;}
};
$('cancel').onclick=()=>show(edited?'detail':'list');
$('ask-add').onclick=()=>editServer();
$('server-back').onclick=()=>show('list');
$('server-manage').ontoggle=()=>{if($('server-manage').open)paintManage();};
function syncVisibility(){
 const next=!root.hidden&&!document.hidden&&document.body.dataset.visible!=='false';
 if(next===visible)return;
 visible=next;version++;
 if(!visible){clearTimeout(timer);cancelTrust();hideAddress();$('secret').value='';return;}
 if(view!=='form'||dirty){dirty=false;void run(refresh)();}
 if(term)fit?.fit();
}
const watcher=new MutationObserver(syncVisibility);
watcher.observe(root,{attributes:true,attributeFilter:['hidden']});watcher.observe(document.body,{attributes:true,attributeFilter:['data-visible']});
document.addEventListener('visibilitychange',syncVisibility);
// 终端
let term,fit,termKey='',observer,terminalEpoch=0,fitFrame=0;
let pending=[];
function deliver(event){
 if(!event?.key)return;
 if(term&&!termKey&&pending.length<256){pending.push(event);return;}
 if(event.key!==termKey)return;
 if(event.type==='terminal')term?.write(event.data);
 if(event.type==='terminal_closed')closeTerminal(true);
}
const unlisten=api.onServerDesk(deliver);
// Mirror the actual terminal state locally. A descendant wildcard with
// :has() here used to invalidate the entire desktop on each new paragraph.
function showTerminal(open){
 $('terminal').hidden=!open;
 $('v-detail').toggleAttribute('data-terminal-open',open);
}
async function openTerminal(){
 const s=servers.find(x=>x.id===selected);if(!s||term)return;const own=++terminalEpoch;
 clearTimeout(timer);showTerminal(true);$('t-title').textContent=s.name+'　终端';
 term=new Terminal({
  allowTransparency:true,allowProposedApi:true,scrollback:8000,fontSize:13.5,lineHeight:1.42,
  fontFamily:'"Cascadia Code", "JetBrains Mono", "Cascadia Mono", Consolas, monospace',
  cursorBlink:true,cursorStyle:'bar',cursorWidth:2,linkHandler:{activate(){}},
  minimumContrastRatio:4.5,
  theme:{
   background:'#10182700',foreground:'#f1f5ff',cursor:'#7ef7d0',cursorAccent:'#0b111e',
   selectionBackground:'#7eb6ff55',
   black:'#5a6882',red:'#ff8799',green:'#7cebb7',yellow:'#f8d78b',
   blue:'#86b8ff',magenta:'#d8a6ff',cyan:'#72e0f5',white:'#e6eefb',
   brightBlack:'#95a7c2',brightRed:'#ffabb6',brightGreen:'#a6f8d0',brightYellow:'#ffe5a3',
   brightBlue:'#b0d1ff',brightMagenta:'#eac6ff',brightCyan:'#a2f4ff',brightWhite:'#ffffff'
  }
 });
 const current=term;
 for(const oscId of [0,1,2,8,52])current.parser?.registerOscHandler?.(oscId,()=>true);
 try{const u11=new Unicode11Addon();current.loadAddon(u11);current.unicode.activeVersion='11';}catch{}
 fit=new FitAddon();current.loadAddon(fit);const ownFit=fit,host=mountTerminal(current,$('t-screen'));ownFit.fit();paintActions(s);$('terminal').scrollIntoView({block:'nearest'});
 try{
  const r=await call({action:'terminal_open',id:s.id,cols:current.cols,rows:current.rows});
  if(own!==terminalEpoch||term!==current){await call({action:'terminal_close',key:r.key}).catch(e=>say('终端关闭未确认：'+e.message,true));return;}
  termKey=r.key;pending.splice(0).forEach(deliver);if(!term)return;
  current.onData(data=>{if(visible&&own===terminalEpoch)void call({action:'terminal_input',key:r.key,data}).catch(e=>say(e.message,true));});
  current.onResize(({cols,rows:lines})=>{if(own===terminalEpoch)void call({action:'terminal_resize',key:r.key,cols,rows:lines}).catch(e=>say(e.message,true));});
  // xterm 量列时也会改动滚动区域，等本轮布局通知完成再适配。
  observer=new ResizeObserver(()=>{
   if(!fitFrame&&visible&&own===terminalEpoch)fitFrame=requestAnimationFrame(()=>{
    fitFrame=0;if(visible&&own===terminalEpoch&&term===current)ownFit.fit();
   });
  });observer.observe(host);current.focus();
 }catch(e){if(own===terminalEpoch){closeTerminal();say(e.message,true);}}
}
function closeTerminal(remote){
 terminalEpoch++;cancelAnimationFrame(fitFrame);fitFrame=0;
 if(termKey&&!remote)void call({action:'terminal_close',key:termKey}).catch(e=>say(e.message,true));
 pending=[];termKey='';observer?.disconnect();observer=null;term?.dispose();term=null;fit=null;showTerminal(false);if(current()){paintActions(current());schedule();}
}
$('t-close').onclick=()=>closeTerminal();
root.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||term||view==='list')return;
 e.preventDefault();e.stopPropagation();
 if(challenge)cancelTrust();else if(view==='form')$('cancel').click();else show('list');
});
window.addEventListener('pagehide',()=>{watcher.disconnect();document.removeEventListener('visibilitychange',syncVisibility);clearTimeout(timer);clearTimeout(notice);clearTimeout(revealTimer);unlisten?.();closeTerminal();},{once:true});
return {
 root,open:syncVisibility,
 async prepareClose(confirm){
  if(connecting.size||$('save').disabled&&view==='form')throw Error('正在保存或连接，请稍后关闭');
  const live=servers.filter(s=>s.connected);
  if(live.length||term||view==='form'){
   const warning=[view==='form'?'未保存的编辑会丢失。':'',live.length?'将断开 '+live.length+' 个服务器连接。':'',term?'远程终端会关闭。':''].join('');
   if(!await confirm(warning,'确认关闭'))return false;
   if(connecting.size||$('save').disabled&&view==='form')throw Error('正在保存或连接，请稍后关闭');
   for(const server of servers.filter(s=>s.connected))await disconnect(server);
   if(term)closeTerminal();
  }
  return true;
 },
 close(){
  closeTerminal();clearTimeout(revealTimer);
  syncVisibility();show('list');clearTimeout(timer);clearTimeout(notice);
  charts.clear();histories.clear();imageChoices.clear();pendingList=null;selected='';$('secret').value='';
 }
};
}
