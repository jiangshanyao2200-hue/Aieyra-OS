'use strict';
// This synthetic grid recycles the same twenty DOM rows on every scroll.
const fixture=`<!doctype html><html lang="zh"><meta charset=utf-8><title>Navi · 读表验证</title>
<style>body{font:16px system-ui;background:#f7f9fc;color:#143455;margin:60px auto;max-width:680px}
[role=grid]{height:400px;overflow:auto;position:relative;background:white}#range{height:2000px}
#visible{position:absolute;inset:0 0 auto} [role=row],header{display:grid;grid-template-columns:2fr 1fr 1fr;line-height:20px;padding:0 12px}
[role=row]:nth-child(odd){background:#edf3fc}header{line-height:36px;background:#dee9fa}
[role=columnheader]{position:absolute;left:-2000px}</style>
<h1>月度账目</h1><p>本地合成数据 · 金额单位为分</p>
<header><span>事项</span><span>月份</span><span>金额</span></header>
<div role="grid" aria-label="账目" aria-rowcount="100"><div role="columnheader">事项</div>
<div role="columnheader">月份</div><div role="columnheader">金额</div>
<div id="range"><div id="visible"></div></div></div><p id="receipt">原任务待继续</p>
<script>
const grid=document.querySelector('[role=grid]'),list=document.getElementById('visible');
if(location.search==='?unknown')grid.removeAttribute('aria-rowcount');
for(let i=0;i<20;i++){
 const row=document.createElement('div');row.setAttribute('role','row');
 for(let j=0;j<3;j++){let cell=document.createElement('span');cell.setAttribute('role','gridcell');row.append(cell);}
 list.append(row);
}
function paint(){
 const first=Math.floor(grid.scrollTop/20);
 list.style.top=first*20+'px';
 [...list.children].forEach((r,i)=>{
  const n=first+i+1;
  if(location.search!=='?no-id')r.setAttribute('aria-rowindex',n);
  r.children[0].textContent='重复事项';r.children[1].textContent=n<=50?'一月':'二月';r.children[2].textContent=String(n);
 });
}
grid.addEventListener('scroll',paint);paint();
</script></html>`;
function program(origin,version='1.0.0'){
 const tools=[{op:'sum_minor',column:'金额',groupBy:null},{op:'sum_minor',column:'金额',groupBy:'月份'}];
 if(version==='1.1.0')tools.push({op:'count',column:null,groupBy:'月份'});
 return JSON.stringify({schema:'aieyra.browser.plugin/1',id:'navi.monthly',version,origin,table:'账目',columns:['月份','金额'],maxRows:100,tools});
}
module.exports={fixture,program};
