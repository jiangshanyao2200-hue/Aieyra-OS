'use strict';
// Attached conversations, like Home, use the active session in the top bar.
const assert=require('node:assert/strict');
const {webContents}=require('electron');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');

module.exports=async function chooseSessionModel(cmd,target,expected){
  const click=(selector,ms,surface)=>cmd({op:'click',selector,ms,surface});
  await click('#model-display',0);
  const surface=await cmd({op:'wait-surface',surface:'surface-menu',ms:5000});
  const wc=webContents.fromId(surface.id);
  const labels=await wire.waitFor('对话模型选项',()=>wire.evaluate(wc,()=>{
   const list=[...document.querySelectorAll('.surface-model-name')].map(t=>t.textContent.toLowerCase());
   return list.length&&list;
  }),5000);
  // Explicit selections follow enabled profiles. A name or media label is
  // not a capability check. Reject ambiguous targets before clicking.
  if(expected)assert.deepEqual([...labels].sort(),expected.map(s=>s.toLowerCase()).sort());
  const matches=labels.flatMap((s,i)=>s===target.toLowerCase()?[i]:[]);
  assert.equal(matches.length,1,JSON.stringify({target,labels}));
  const [idx]=matches;
  const selector='.surface-model-item:nth-child('+(idx+1)+')';
  await click(selector+' button[role=menuitemradio]',310,surface.id);
  if(await wire.evaluate(wc,s=>!!document.querySelector(s+' .sm-btn-confirm')?.getClientRects().length,selector))await click(selector+' .sm-btn-confirm',310,surface.id);
};
