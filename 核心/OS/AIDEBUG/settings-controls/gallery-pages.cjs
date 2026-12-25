'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createCommunityClient}=require('../../Client/Desktop/host/community.cjs');
const official=require('../../Contracts/official-services.json');

async function connect(community){
 const fixture=await require('../fixtures/official-themes.cjs').start();
 const transport=(origin,scope)=>async(address,options)=>{
  const url=new URL(address);
  assert.equal(url.origin,origin);
  return fetch(fixture.origin+'/'+scope+url.pathname+url.search,options);
 };
 const client=createCommunityClient({fetchImpl:transport(official.updates,'cloud')});
 const methods=['status','themeRequest','themeMedia'],original=Object.fromEntries(methods.map(k=>[k,community[k]]));
 try{
  fixture.signIn();assert((await client.connect({id:'9001'},{fetch:transport(official.account,'account')})).signedIn);
  for(const k of methods)community[k]=client[k];
 }catch(error){client.close();await fixture.close();throw error;}
 return {async close(){Object.assign(community,original);client.close();await fixture.close();}};
}

async function run({view,select,waitFor,report,save,pane,folder,form}){
 const click=s=>view(s=>{const n=document.querySelector(s);if(!n?.checkVisibility()||n.disabled)throw Error('Unavailable '+s);n.click();},s);
 const wait=(fn,arg)=>waitFor('gallery pages '+fn.toString().slice(0,80),()=>view(fn,arg),8500);
 const paged=n=>wait(n=>document.querySelector('.theme-page-numbers [aria-current=page]')?.textContent===String(n)&&document.querySelector('.theme-grid').getAttribute('aria-busy')==='false',n);
 const byName=(s,label)=>view(([s,l])=>{const n=[...document.querySelectorAll(s)].find(b=>(b.textContent.trim()===l||b.getAttribute('aria-label')===l)&&b.checkVisibility()&&!b.disabled);if(!n)throw Error('Unavailable '+l);n.click();},[s,label]);
 await select('profile');await click('#background-choose');
 await wait(()=>document.querySelector('.theme-page-numbers [aria-label="第 2 页"]')&&!document.querySelector('.theme-pages').hidden);
 await paged(1);
 const titles=()=>view(()=>[...document.querySelectorAll('.theme-title')].map(n=>n.textContent));
 const first=await titles();assert.equal(first.length,24);
 await byName('.theme-pages button','下一页');await paged(2);
 const last=await titles();assert.deepEqual(last,['背景 25','背景 26']);
 await byName('.theme-pages button','上一页');await paged(1);
 await click('[aria-label="第 2 页"]');await paged(2);
 await view(()=>{document.querySelector('.theme-page-jump').value='1';});await byName('.theme-pages button','跳转');await paged(1);
 await click('.theme-card:last-child .theme-title');
 await wait(()=>document.querySelector('.theme-viewer[open] h2')?.textContent==='背景 24');
 await click('[aria-label="下一张"]');await wait(()=>document.querySelector('.theme-viewer h2')?.textContent==='背景 25'&&!!document.querySelector('.theme-large img'));
 await click('[aria-label="上一张"]');await wait(()=>document.querySelector('.theme-viewer h2')?.textContent==='背景 24'&&!!document.querySelector('.theme-large img'));
 const like='.theme-viewer .theme-like';
 await click(like);await wait(()=>document.querySelector('.theme-viewer .theme-like').getAttribute('aria-pressed')==='true');
 await click(like);await wait(()=>document.querySelector('.theme-viewer .theme-like').getAttribute('aria-pressed')==='false');
 const shot=form+'-gallery-page-boundary.png',image=await pane.capturePage(undefined,{stayAwake:true});
 assert(!image.isEmpty());fs.writeFileSync(path.join(folder,shot),image.toPNG());
 await byName('.theme-viewer-tools button','关闭');await byName('.theme-sorts button','待审核');
 await wait(()=>document.querySelectorAll('.theme-review').length===2);
 await click('.theme-card .theme-title');await wait(()=>!!document.querySelector('.theme-viewer[open] .theme-large img'));
 const id=await view(()=>document.querySelector('.theme-viewer').dataset.id);
 assert(id==='official.bg-27'||id==='official.bg-28');assert.equal(await view(()=>!!document.querySelector('.theme-viewer .theme-primary')),false);
 await byName('.theme-viewer-tools button','关闭');await byName('.theme-picker-head button','关闭');
 report.actions.push({form,control:'signed fixture, page buttons/jump, cross-page detail, signed local votes, pending artwork',result:{first,second:last,pending:id,shot}});save();
}
module.exports=Object.assign(run,{connect});
