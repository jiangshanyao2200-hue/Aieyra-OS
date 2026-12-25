import {subscribeWindowTheme} from './window-theme.mjs';
import {bindCanvasHandoff} from './canvas-handoff.mjs';
import {createContactStore} from './contacts.mjs';

// AI-CHAIN: desktop.extensions -> code.canvas | Code 独立窗口复用项目地图和导航 | workspace | workspace.guard
// AI-CHAIN: desktop.extensions -> workspace.canvas | Workspace 独立窗口复用画布和项目会话 | workspace, studio | workspace.entry, studio.persist
export async function mountCanvasWindow(kind,api,canvas,doc=document){
 const win=doc.defaultView,body=doc.body,root=doc.getElementById(kind+'-module-view');
 const entry=doc.getElementById('dock-'+kind),content=doc.getElementById('view-content');
 if(!root||!entry||!canvas)throw Error('当前版本未提供此程序');
 // Keep the original program markup. The native shell owns the title bar.
 entry.hidden=true;
 content.replaceChildren(root);body.replaceChildren(entry,content);
 body.classList.add('canvas-window','awakened');
 Object.assign(body.dataset,{module:kind,desktopPage:kind,view:root.id});
 const notice=text=>void api.systemMessage({text});
 let profile={},current='',store,closed=false;
 const theme=subscribeWindowTheme(api,body,{chat:true,onProfile:value=>{
  profile=value;doc.dispatchEvent(new win.Event('os-theme-change'));
 }});
 const navigation={
  get current(){return current;},is:id=>current===id,
  register(){root.classList.add('workspace-view');},
  open(){return current===root.id;}
 };
 const bridge={...canvas,pathsForFiles:api.pathsForFiles};
 const program=kind==='code'?
  (await import('../../../Program/code/code.mjs')).setupCodeProgram(navigation,doc,bridge):
  (await import('../../../Program/workspace/workspace.mjs')).setupWorkspaceProgram(navigation,doc,bridge,()=>profile.name);
 const stopHandoff=bindCanvasHandoff(canvas,{workspace:program,onError:notice});
 if(kind==='workspace'){
  store=createContactStore(api,{doc,onError:notice});
  program.connectContacts({store,openEditor:()=>canvas.editIris()},()=>profile);
 }
 const stopCommand=canvas.onCommand(({type,detail})=>{
  if(closed||!current)return;
  if(kind==='workspace'&&type==='toggle')entry.click();
  if(kind==='workspace'&&type==='models'){
   doc.dispatchEvent(new win.Event('iris-chat-open'));
   root.querySelector('.ws-agent-model:not(:disabled)')?.click();
  }
  if(kind==='code'&&['code-map-refresh','code-activity','code-overlay-bounds'].includes(type))
   doc.dispatchEvent(new win.CustomEvent(type,{detail}));
 });
 function show(visible){
  if(closed)return;
  body.dataset.visible=String(visible);
  const next=visible?root.id:'';
  if(!next)store?.suspend();else store?.resume();
  if(next===current)return;
  current=next;root.hidden=!visible;
  doc.dispatchEvent(new win.Event('workspace-view-change'));
 }
 let revision=0;
 const stop=api.onVisibility(({visible})=>{revision++;show(visible===true);});
 win.addEventListener('beforeunload',()=>{
  closed=true;stop();stopCommand();stopHandoff?.();program.close();store?.close();theme.close();
 },{once:true});
 const state=await api.describe();
 if(!revision)show(state.placement==='detached'&&state.visible);
 await theme.refresh();
}
