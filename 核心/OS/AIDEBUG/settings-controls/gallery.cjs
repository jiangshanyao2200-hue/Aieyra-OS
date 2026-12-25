'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const bundled=require('../../Theme/official/default/library/media.json').items;

module.exports=async function({view,select,waitFor,report,save,pane,folder,form}){
 const record=(control,result)=>{report.actions.push({form,control,result});save();};
 const click=s=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},s);
 const byName=(s,label)=>view(([s,l])=>{const n=[...document.querySelectorAll(s)].find(b=>(b.textContent.trim()===l||b.getAttribute('aria-label')===l)&&b.checkVisibility()&&!b.disabled);if(!n)throw Error('Unavailable '+l);n.click();},[s,label]);
 const wait=(fn,arg)=>waitFor('gallery '+fn.toString().slice(0,100),()=>view(fn,arg),8500);
 const screenshot=async name=>{const img=await pane.capturePage(undefined,{stayAwake:true}),shot=form+'-'+name+'.png';assert(!img.isEmpty());fs.writeFileSync(path.join(folder,shot),img.toPNG());return shot;};
 const search=term=>view(t=>{const n=document.querySelector('.theme-search');n.value=t;n.dispatchEvent(new Event('input',{bubbles:true}));},term);
 const titles=()=>view(()=>[...document.querySelectorAll('.theme-title')].map(n=>n.textContent));
 const page=n=>wait(n=>document.querySelector('.theme-page-numbers [aria-current=page]')?.textContent===String(n),n);
 await select('profile');
 for(const [target,selector] of [['background','#background-choose'],['avatar','#avatar-user-source'],['eyraAvatar','#avatar-eyra-source']]){
  const kind=target==='background'?'background':'avatar',items=bundled.filter(m=>m.category===kind),item=items[1];
  await click(selector);
  if(kind==='avatar')await byName('.media-choice:popover-open button','从主题应用');
  await wait(()=>document.querySelector('.theme-grid')?.getAttribute('aria-busy')==='false'&&!!document.querySelector('.theme-title'));
  if(target==='background'){
   await byName('.theme-sorts button','待审核');await wait(()=>document.querySelector('.theme-content > .theme-status')?.textContent==='这里暂时没有资源');
   await byName('.theme-sorts button','最新');await wait(t=>document.querySelector('.theme-title')?.textContent===t,items.at(-1).title);
   await byName('.theme-sorts button','热门');await wait(()=>document.querySelector('.theme-grid')?.getAttribute('aria-busy')==='false');
   await byName('.theme-sorts button','推荐');await wait(t=>document.querySelector('.theme-title')?.textContent===t,items[0].title);
   await click('[aria-label="刷新主题"]');await wait(()=>document.querySelector('.theme-grid')?.getAttribute('aria-busy')==='false');
   const pages=await view(()=>[...document.querySelectorAll('.theme-page-numbers button')].map(n=>Number(n.textContent)));
   if(pages.length>1){
    await byName('.theme-pages button','下一页');await page(2);await byName('.theme-pages button','上一页');await page(1);
    await byName('.theme-page-numbers button',String(pages.at(-1)));await page(pages.at(-1));
    await view(()=>{document.querySelector('.theme-page-jump').value='1';});await byName('.theme-pages button','跳转');await page(1);
   }else assert.equal(await view(()=>[...document.querySelectorAll('.theme-pages button')].find(n=>n.getAttribute('aria-label')==='下一页').disabled),true);
   record('bundled catalogue sorting, refresh, page buttons, jump',{pages,first:await titles()});
  }
  if(kind==='background'){
  await search('AIDEBUG-no-such-work');await wait(()=>document.querySelector('.theme-content > .theme-status')?.textContent==='没有找到相关作品');
  await search(item.title);await wait(t=>document.querySelectorAll('.theme-title').length===1&&document.querySelector('.theme-title')?.textContent===t,item.title);
  await search('');await wait(()=>document.querySelectorAll('.theme-title').length>1);
  }else{assert.deepEqual(await view(()=>[...document.querySelectorAll('.theme-picker-head [role=tab]')].map(b=>b.textContent)),['推荐','热门','最新']);assert.equal(await view(()=>!!document.querySelector('.theme-picker[open] .theme-search,.theme-picker[open] [aria-label="刷新主题"]')),false);}
  await click('.theme-title');await wait(()=>!!document.querySelector('.theme-viewer[open] .theme-large img'));
  await click('[aria-label="下一张"]');await wait(t=>document.querySelector('.theme-viewer[open] h2').textContent===t&&!!document.querySelector('.theme-large img'),item.title);
  await click('[aria-label="上一张"]');await wait(t=>document.querySelector('.theme-viewer h2').textContent===t,items[0].title);
  await click('[aria-label="下一张"]');await wait(t=>document.querySelector('.theme-viewer h2').textContent===t&&!!document.querySelector('.theme-large img'),item.title);
  await click('[aria-label="放大预览"]');await wait(()=>document.querySelector('.theme-large').dataset.zoomed==='true');
  const geometry=await view(()=>[...document.querySelectorAll('.theme-viewer[open] .ui-round-control')].map(b=>{
   const r=b.getBoundingClientRect(),g=b.querySelector('svg').getBoundingClientRect();
   return [b.getAttribute('aria-label'),r.width-r.height,g.left+g.width/2-r.left-r.width/2,g.top+g.height/2-r.top-r.height/2];
  }));
  assert(geometry.length===6&&geometry.every(row=>row.slice(1).every(d=>Math.abs(d)<=1)),JSON.stringify(geometry));
  const shot=await screenshot(target+'-detail');
  await click('[aria-label="缩小预览"]');await wait(()=>document.querySelector('.theme-large').dataset.zoomed==='false');
  await click('[aria-label="放大预览"]');await click('[aria-label="还原视图"]');await wait(()=>document.querySelector('.theme-large').dataset.zoomed==='false');
  const like='.theme-viewer .theme-like';
  await click(like);await wait(()=>document.querySelector('.theme-viewer .theme-like').getAttribute('aria-pressed')==='true');
  await click(like);await wait(()=>document.querySelector('.theme-viewer .theme-like').getAttribute('aria-pressed')==='false');
  if(kind==='background')await click('.theme-viewer .theme-primary');
  else{
   await byName('.theme-viewer-tools button','关闭');await wait(()=>!document.querySelector('.theme-viewer[open]'));
   await click('[aria-label="选择头像 '+item.title+'"]');
  }
  await wait(()=>!document.querySelector('.theme-picker[open]'));await click('#save-profile');await wait(()=>!document.querySelector('.theme-picker'));
  const saved=await wait(async({target,item})=>{
   const p=(await window.aieyra.profile()).profile,r=p.mediaRotation[target],image=p[target];
   return r?.mode==='theme'&&r.id===item.id&&r.digest===item.sha256&&image?.startsWith('data:image/')&&{id:r.id,digest:r.digest,imageLength:image.length};
  },{target,item});
  if(kind==='background')assert.equal(await view(()=>document.querySelector('#background-preview').dataset.empty),'false');
  record('bundled '+target+' search, detail, zoom, next/previous, like/unlike, apply and persist',{...saved,shot});
 }
};
