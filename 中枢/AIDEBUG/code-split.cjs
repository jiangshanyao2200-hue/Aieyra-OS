'use strict';
// AI-CHAIN: code.canvas -> workspace.canvas | The two programs share project identity only | studio | studio.entry
const assert=require('node:assert/strict');
module.exports=async function checkCode({click,expect,view,picture,wire,phase,home,delay}){
  phase('Code 与 Workspace 相邻，原项目标识相同，视口与绘图分离');
  const geometry=await view(()=>{
    const dock=['dock-home','dock-code','dock-workspace'].map(id=>document.getElementById(id));
    return dock.map(b=>{
      const r=b.getBoundingClientRect();
      return {title:b.title,x:r.x,end:r.right,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
  });
  assert(geometry.every(b=>b.hit)&&geometry[1].x>=geometry[0].end&&geometry[2].x>=geometry[1].end,JSON.stringify(geometry));
  await click('#dock-code');await expect('#code-module-view .code-viewport');
  const project=await wire.waitFor('Code 加载项目元数据',()=>view(()=>document.querySelector('#code-module-view').dataset.projectId),4500);
  assert(await view(()=>document.body.dataset.view==='code-module-view'&&document.getElementById('workspace-module-view').hidden&&!document.querySelector('#code-module-view .ws-artist')));
  // The current Code surface owns a real collaboration graph. The boundary
  // is project identity without borrowing Workspace's drawing surface.
  const camera=()=>view(()=>document.querySelector('#code-module-view .code-world .map-network')?.style.transform);
  await wire.waitFor('Code 协作地图就绪',camera,4500);
  const before=await camera();
  await view(()=>document.querySelector('.code-viewport').focus());
  home.sendInputEvent({type:'keyDown',keyCode:'Right'});
  home.sendInputEvent({type:'keyUp',keyCode:'Right'});
  await delay(200);
  assert.equal(await camera(),before);
  const split=await view(()=>{
    const root=document.getElementById('code-module-view'),map=root.querySelector('.code-world .map-network');
    const visible=key=>{
      const node=map?.querySelector('[data-node="'+key+'"]');
      if(!node?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
      const r=node.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
    };
    return {project:visible('project'),reviewer:visible('role:workspace'),executor:visible('role:executor'),
      drawing:!!root.querySelector('.workspace-world,.ws-card,.ws-artist,.ws-studio')};
  });
  assert.deepEqual(split,{project:true,reviewer:true,executor:true,drawing:false});
  const shot=await picture();
  return {geometry,project,shot,split};
};
