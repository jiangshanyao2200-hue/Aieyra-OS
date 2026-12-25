'use strict';
// Run the office's temporary tests only in an isolated Link replay. No access
// to the operator's station store or credentials is required.
const {promisify}=require('node:util');
const {execFile}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');
const os=require('node:os');
const assert=require('node:assert/strict');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const root=path.resolve(__dirname,'../../核心/OS');
module.exports=async function link(ctx){
 const {check,home}=ctx;
 // AI-CHECK: link.retirement | function | high
 await check('link.retirement',async()=>{
  const {stderr}=await promisify(execFile)(path.join(root,'Program/official/link/product/runtime/python/python.exe'),['-B','-X','utf8',path.join(root,'AIDEBUG/ui-probe/link-archive-test.py')],
   {windowsHide:true,timeout:35000,maxBuffer:65536});
  const n=Number(stderr.match(/Ran (\d+) tests?/)?.[1]);
  assert(n>0&&/\bOK\b/.test(stderr),'临时工位回收测试未完成');
  return {passed:n};
 });
 // AI-CHECK: link.lino | motion | medium
 await check('link.lino',async()=>{
  const url=pathToFileURL(path.join(root,'Program/official/link/product/office/web/lino-steps.mjs')).href;
  const result=await wire.evaluate(home,async url=>{
   const {createLinoSteps}=await import(url);
   const body=document.createElement('div');
   const steps=createLinoSteps({body,hidden:false,querySelector:q=>body.querySelector(q),createElementNS:document.createElementNS.bind(document)});
   try{
    const step={at:Date.now(),phase:'start',id:'000000000001',action:'roster',detail:'private-test'};
    const send=events=>steps.update({office_id:'fixture',lino_steps:events});
    send([{...step,at:0}]);const stale=body.childElementCount;
    send([step]);const layer=body.firstElementChild;
    send([step]);const once=!!layer&&layer===body.firstElementChild;
    send([{...step,phase:'done'}]);
    const final=body.textContent.includes('✓')&&!body.textContent.includes(step.detail);
    steps.stop();return {stale,once,final,left:body.childElementCount};
   }finally{steps.stop();}
  },url);
  assert.deepEqual(result,{stale:0,once:true,final:true,left:0});return result;
 });
 // AI-CHECK: link.search | ui | high
 await check('link.search',async phase=>{
  phase('历史搜索样件 · 360 × 440 键盘与末项，仅演练临时副本');
  const scratch=await fs.mkdtemp(path.join(os.tmpdir(),'lino-search-'));
  try{
   const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;delete env.NODE_OPTIONS;
   await promisify(execFile)(path.join(root,'Client/Desktop/node_modules/electron/dist/electron.exe'),[path.join(root,'AIDEBUG/ui-probe/lino-search.cjs'),scratch],
    {windowsHide:true,env,timeout:25000,maxBuffer:65536});
   const result=JSON.parse(await fs.readFile(path.join(scratch,'search.json'),'utf8'));
   assert.equal(result.current.visible,true);assert.equal(result.injected.visible,false);
   for(const name of ['current','injected'])await fs.copyFile(path.join(scratch,name+'.png'),path.join(ctx.folder,'lino-search-'+name+'.png'));
   return {...result,shot:'lino-search-current.png'};
  }finally{await fs.rm(scratch,{recursive:true,force:true,maxRetries:3});}
 });
 await require('../../核心/OS/AIDEBUG/ui-probe/link.cjs')(ctx);
 // AI-CHECK: link.development | chain | high
 await check('link.development',async phase=>{
  const report={actions:[]};
  await require('./lino.cjs')({...ctx,embedded:true,report,save:()=>phase(report.phase)});
  return {...report,shot:'lino-project-feed.png'};
 },'link');
};
