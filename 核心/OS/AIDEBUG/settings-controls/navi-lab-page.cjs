'use strict';
// Synthetic content only. No account, downloads or external services.
const html='<!doctype html>'+String.raw`<html lang="zh"><meta charset="utf-8"><title>舟记 · 运营台</title>
<style>
*{box-sizing:border-box} body{margin:0;background:#f0f3f8;color:#162b49;font:15px/1.5 system-ui}
main{max-width:840px;padding:30px;margin:auto}h1{font-size:28px;margin:7px 0 0;letter-spacing:1px}
small{color:#407563;font-weight:600;letter-spacing:2px}header{margin-bottom:20px}
form,article{padding:18px 22px;background:white;border:1px solid #dce4ed;border-radius:14px}
article{margin-top:16px}button,input{border-radius:8px;padding:9px 13px;font:inherit;border:1px solid #cad5e2;background:white;color:#18385b}
button{cursor:pointer}button:hover,button:focus{border-color:#206b59;color:#206b59;background:#e2f3ed}
#load{color:white;background:#176451}button:focus,input:focus{outline:2px solid #338975;outline-offset:2px}
label{display:block;margin-bottom:10px}output{display:block;min-height:24px;color:#176451;font-weight:550;margin-top:12px}
.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}input{flex:1;min-width:130px}
#track{width:220px;height:30px;border-radius:15px;background:#e2eaf0;position:relative}
#knob{position:absolute;left:3px;top:3px;width:24px;height:24px;border:5px solid white;border-radius:50%;background:#176451;box-shadow:0 1px 5px #2e3f5040;cursor:grab}
canvas{border-radius:6px;cursor:crosshair}table{width:100%;border-collapse:collapse;text-align:left}
th,td{padding:6px 0;border-bottom:1px solid #f0f3f8}caption{text-align:left;margin-bottom:8px;font-weight:600}
</style>
<main><header><img width="12" height="12" alt="舟记图标" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27%3E%3Ccircle cx=%276%27 cy=%276%27 r=%275%27 fill=%27teal%27/%3E%3C/svg%3E"> <small>舟记　/　本地样本</small><h1>配送进度</h1></header>
<form aria-label="查找货单" onsubmit="return false">
<label for="name">目的地</label>
<div class="row"><input id="name" autocomplete="off" value="北港"><button type="button" id="load">查询货单</button>
<button type="button" id="open">打开展板</button><button id="broken" type="button">缺货样本</button></div>
<output role="status" id="receipt">等待查询</output></form>
<article aria-label="调度"><div class="row"><span>调整进度</span>
<div id="track" role="slider" tabindex="0" aria-label="配送进度"><div id="knob"></div></div>
<span id="progress">0%</span><canvas width="150" height="40" aria-label="路径图"></canvas>
<div id="more"></div></div></article>
<article><table><caption>货单</caption><thead><tr><th>单号</th><th>分区</th><th>数量</th></tr></thead>
<tbody id="orders"></tbody></table></article></main>
<script>
const $=id=>document.getElementById(id),out=s=>$('receipt').textContent=s;
window.log=[];window.count=0;
for(const kind of ['input','pointermove','pointerdown','pointerup','dblclick','keydown','click'])
 document.addEventListener(kind,e=>log.push({kind,trusted:e.isTrusted,id:e.target.id,x:e.clientX,y:e.clientY,buttons:e.buttons}),true);
$('open').onmouseenter=()=>out('展板就绪');$('open').ondblclick=()=>out('已打开详情');
$('load').onclick=async()=>{
 count++;out('查询中');
 const rows=await (await fetch('/stock?local=fixture-only')).json();
 $('orders').replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');
  for(const v of row){const cell=document.createElement('td');cell.textContent=v;tr.append(cell);}return tr;}));
 out('查到 '+rows.length+' 条 · '+$('name').value);
};
$('broken').onclick=async()=>{const r=await fetch('/absent');out('未找到 · '+r.status);};
const t=$('track');t.onpointerdown=e=>t.setPointerCapture(e.pointerId);
t.onpointermove=e=>{
 if(!t.hasPointerCapture(e.pointerId)||!e.buttons)return;
 const x=Math.min(193,Math.max(3,e.clientX-t.getBoundingClientRect().left-12));
 $('knob').style.left=x+'px';$('progress').textContent=Math.round((x-3)*100/190)+'%';
};t.onpointerup=()=>out('调整完成');
const map=document.querySelector('canvas'),c=map.getContext('2d');
c.fillStyle='#c7e6da';c.fillRect(0,0,150,40);c.fillStyle='#146555';c.fillRect(74,0,3,40);
map.onclick=e=>{out('路径 '+e.offsetX+' / '+e.offsetY);c.fillStyle='#052941';c.fillRect(e.offsetX-3,e.offsetY-3,6,6);};
const shadow=$('more').attachShadow({mode:'open'});
shadow.innerHTML='<button>更多明细</button>';shadow.firstChild.onclick=()=>out('明细已打开');
</script></html>`;
module.exports={html};
