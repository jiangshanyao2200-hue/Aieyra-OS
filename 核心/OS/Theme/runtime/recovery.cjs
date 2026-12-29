// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: installThemeRecovery
// Impact: python -B scripts/code-atlas.py show Theme/runtime/recovery.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// A native shortcut remains reachable even if an author made controls invisible.
function defaultTrustedContents(contents){
 if(!contents||contents.isOffscreen?.()===true)return false;
 if(typeof contents.getURL==='function'){
  const url=String(contents.getURL()||'');
  if(!/^file:\/\//i.test(url))return false;
 }
 return true;
}
function installThemeRecovery(app,store,allow=defaultTrustedContents){
 const created=(_event,contents)=>{
  if(!contents||typeof contents.on!=='function')return;
  contents.on('before-input-event',(event,input)=>{
   if(input?.type!=='keyDown'||input.key!=='F12'||!input.control||!input.shift||input.alt||input.meta)return;
   if(typeof allow==='function'&&!allow(contents))return;
   event.preventDefault();
   try{
    const current=store.read();
    if(!current?.ok)return;
    const settings=current.settings;
    if(settings&&settings.layout_theme==null&&!settings.theme_css)return;
    store.update({layout_theme:null,theme_css:''},current.version);
   }catch{}
  });
 };
 app.on('web-contents-created',created);return ()=>app.removeListener('web-contents-created',created);
}
module.exports={installThemeRecovery};
