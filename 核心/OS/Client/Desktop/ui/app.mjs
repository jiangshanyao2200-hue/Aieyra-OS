// Only the home renderer reaches this entry. Start the shell and the selected
// program graphs together, then let the shell mount them in dependency order.
const imports={
  shell:()=>import('../../../Program/os/app.mjs'),
  code:()=>import('../../../Program/code/code.mjs'),
  workspace:()=>import('../../../Program/workspace/workspace.mjs'),
  contacts:()=>import('../../../Program/contacts/contacts.mjs'),
  apps:()=>import('./app-pages.mjs'),
  conversation:()=>import('./conversation-surface.mjs'),
  browser:()=>import('./browser.mjs'),
  operations:()=>import('../../../Program/operations/operations.mjs'),
};

export async function mountWorkspace(api,initialRead,{doc=document,load=imports}={}){
  const raw=(doc.body.dataset.modules||'').trim();
  const enabled=new Set(raw?raw.split(/[\s,]+/).filter(Boolean):[
    'core','shell','home','hub-dev','contacts','link','code','workspace','operations','executor','development','official-programs','settings'
  ]);
  const hasModule=id=>enabled.has(id);
  const [shell,codeMod,workspaceMod,contactsMod,appsMod,conversationMod,browserMod,operationsMod]=await Promise.all([
    load.shell(),
    hasModule('code')?load.code():null,
    hasModule('workspace')?load.workspace():null,
    hasModule('contacts')?load.contacts():null,
    hasModule('link')||hasModule('official-programs')?load.apps():null,
    hasModule('contacts')?load.conversation():null,
    hasModule('official-programs')?load.browser():null,
    hasModule('operations')&&doc.getElementById('dock-operations')?load.operations():null,
  ]);
  return shell.mountWorkspace(api,initialRead,{hasModule,codeMod,workspaceMod,contactsMod,appsMod,conversationMod,browserMod,operationsMod});
}
