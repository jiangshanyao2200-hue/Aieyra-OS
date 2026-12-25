const {test}=require('node:test');
const assert=require('node:assert/strict');
const layout=import('../../../Program/workspace/work-area.mjs');
const sceneModel=import('../../../Program/workspace/scene.mjs');
const camera=import('../../../../../中枢/UI/infinite-canvas.mjs');

test('Iris frames a nearby copy in either free margin, without following a distant sibling',async()=>{
  const {createScene,addImage,cardSize,domainId}=await sceneModel;
  const {copyFrame,createWorkspaceLens}=await layout;
  const s=createScene('iris-pair'),lens=createWorkspaceLens();
  const original=addImage(s,{file:'sample.webp',name:'样张',width:400,height:300},{x:0,y:0},domainId);
  const {width:w,height:h}=cardSize(s,original);
  const copy={...original,placementId:'copy',from:original.placementId,x:original.x+2.35*w};
  s.placements.push(copy);
  for(const width of [240,320,760]){
    const frame=copyFrame(s,copy,lens,{width,height:510,scale:1});
    assert(frame&&frame.scale>=.25&&frame.scale<=1);
    assert(Math.abs(frame.x-(original.x+copy.x+w)/2)<.01);
    assert((copy.x+w-original.x)*frame.scale<=width+.01&&h*frame.scale>=40);
  }
  const small={width:240,height:510,scale:1};
  assert.equal(copyFrame(s,copy,lens,{...small,height:18}),null);
  original.x-=6000;
  assert.equal(copyFrame(s,copy,lens,small),null);
});

test('Iris fills more canvas on a larger desktop without overriding a stored manual size',async()=>{
  const {createScene}=await sceneModel,{workBounds,studioFrame}=await layout;
  const scene=createScene('mock');
  const measure=view=>studioFrame(workBounds(scene,view),view,scene.expert);
  const standard=measure({width:1180,height:664}),large=measure({width:1920,height:1080});
  assert(large.width>standard.width&&large.height>standard.height);
  assert(large.chatWidth>standard.chatWidth&&large.chatHeight>standard.chatHeight);
  assert.equal(large.chatHeight,large.height);
  assert.equal(scene.expert.size,undefined);
  scene.expert.size={width:780,height:510};
  const a=measure({width:1180,height:664}),b=measure({width:1920,height:1080});
  assert.equal(a.width,b.width);assert.equal(a.height,b.height);
  assert.deepEqual(scene.expert.size,{width:780,height:510});
  const view={width:1920,height:1080},rect=workBounds(scene,view);
  assert.equal(rect.overflow,false);
  const {addImage,domainId}=await sceneModel;
  addImage(scene,{file:'test.webp',name:'测试'},{x:rect.x+rect.width-50,y:rect.y+20},domainId);
  const expanded=workBounds(scene,view);
  assert.equal(expanded.overflow,false);
  assert(expanded.width>=rect.width-50+186);
  assert.equal(measure(view).chatWidth,b.chatWidth);
  assert.deepEqual(scene.expert.size,{width:780,height:510});
});

test('corner motion preserves the split and opposite corner through zoom and portrait reflow',async()=>{
  const {createScene,sceneHistory}=await sceneModel,{workBounds,studioFrame,resizeArea}=await layout;
  const {project}=await camera;
  for(const view of [{width:1180,height:665},{width:640,height:784}]){
    for(const scale of [.25,.8,1,2.5,4]){
      const s=createScene('mock'),history=sceneHistory(s),prefs=s.expert;
      prefs.splitX=.41;prefs.splitY=.36;
      const start=workBounds(s,view),r=studioFrame(start,view,prefs);
      const dx=50,dy=44,cam={x:-84,y:29,scale};
      history.edit(()=>prefs.size=resizeArea(start,r,dx/scale,dy/scale));
      const changed=studioFrame(workBounds(s,view),view,prefs);
      assert.deepEqual(project(r,cam),project(changed,cam));
      assert(Math.abs((changed.width-r.width)*scale-dx)<.04);
      assert(Math.abs((changed.height-r.height)*scale-dy)<.04);
      const fraction=changed.stacked?prefs.splitY:prefs.splitX;
      const extent=changed.stacked?changed.height:changed.width;
      assert(Math.abs(changed.chat-fraction*extent)<=.5);
      assert(changed.chatHeight>r.chatHeight&&changed.chatWidth>r.chatWidth);
      const loaded=JSON.parse(JSON.stringify(s));
      assert.deepEqual(studioFrame(workBounds(loaded,view),view,loaded.expert),changed);
      history.undo();assert.equal(prefs.size,undefined);history.redo();
      assert.deepEqual(studioFrame(workBounds(s,view),view,prefs),changed);
    }
  }
});

test('world artwork stays addressable through a split, fold, pan and zoom',async()=>{
  const {createScene,addImage,reference,domainId}=await sceneModel;
  const {artworkOrigin,artworkPoint,workBounds,studioFrame}=await layout;
  const {project,unproject}=await camera;
  const scene=createScene('mock');
  const first=artworkOrigin(scene,scene.expert);
  const p=addImage(scene,{file:'test.webp',name:'测试'},first,domainId);
  const ref=reference(scene,p);
  for(const view of [{width:1180,height:665},{width:640,height:784}]){
    const rect=workBounds(scene,view);
    for(const split of [.25,.45,.65]){
      const prefs={splitX:split,splitY:split};
      const frame=studioFrame(rect,view,prefs);
      const folded=studioFrame(rect,view,{...prefs,chatFolded:true});
      assert.deepEqual(frame.offset,folded.offset);
      const visible={x:p.x+frame.offset.x,y:p.y+frame.offset.y};
      assert.equal(visible.x-frame.panel.x,18);
      assert.equal(visible.y-frame.panel.y,51);
      for(const scale of [.25,.81,1,1.5,4]){
        const cam={x:-49,y:116,scale};
        const point=artworkPoint(unproject(project(visible,cam),cam),frame);
        assert(Math.hypot(point.x-p.x,point.y-p.y)<1e-6);
      }
    }
    assert.deepEqual(reference(scene,p),ref);
  }
});

test('a tall project prioritises reachable chat controls while keeping the artwork extent',async()=>{
  const {createScene}=await sceneModel;
  const {workBounds,studioFrame,studioView}=await layout;
  const {project}=await camera;
  for(const view of [{width:390,height:710},{width:640,height:680},{width:1150,height:610}]){
    const s=createScene('mock');s.expert.size={width:3200,height:2200};
    const frame=studioFrame(workBounds(s,view),view,s.expert);
    const cam=studioView(frame,view),p=project(frame,cam);
    assert(p.x+frame.chatWidth*cam.scale<=view.width);
    assert(p.y+frame.chatHeight*cam.scale<=view.height-44);
    assert(frame.width>=3200&&frame.height>=2200);
  }
});

test('legacy divider lengths stay readable and become proportional only on resize',async()=>{
  const {createScene}=await sceneModel;
  const {workBounds,studioFrame,resizeArea,resizePreference}=await layout;
  for(const view of [{width:640,height:720},{width:1180,height:664}]){
    const s=createScene('legacy'),legacy={chatWidth:431,chatHeight:298};
    const rect=workBounds(s,view),before=studioFrame(rect,view,legacy);
    const patch=resizePreference(before,legacy);
    assert.equal(before.chat,before.stacked?298:431);
    assert.deepEqual(Object.keys(patch),[before.stacked?'splitY':'splitX']);
    const next=studioFrame({...rect,...resizeArea(rect,before,125,75)},view,{...legacy,...patch});
    assert(next.chat>before.chat);
    assert.deepEqual(legacy,{chatWidth:431,chatHeight:298});
  }
});

test('eight-way edge resize anchors the opposite side and undo/redo preserves Iris artwork coordinates',async()=>{
  const {createScene,sceneHistory,addImage,domainId}=await sceneModel;
  const {workBounds,studioFrame,resizeFromEdge,artworkOrigin}=await layout;
  const {project}=await camera;
  for(const view of [{width:1280,height:720},{width:620,height:780}]){
    for(const edge of ['n','s','e','w','nw','ne','sw','se']){
      const s=createScene('eight-way'),history=sceneHistory(s);
      const origin=artworkOrigin(s,s.expert);
      const card=addImage(s,{file:'iris.webp',name:'画稿'},origin,domainId);
      const savedCardPos={x:card.x,y:card.y};
      const start=workBounds(s,view),before=studioFrame(start,view,s.expert);
      const cam={x:-35,y:48,scale:1.25};
      const dx=edge.includes('w')?-64:edge.includes('e')?64:0;
      const dy=edge.includes('n')?-52:edge.includes('s')?52:0;
      history.edit(()=>{
        const res=resizeFromEdge(start,before,edge,dx,dy);
        s.expert.x+=res.x;s.expert.y+=res.y;s.expert.size=res.size;
      });
      const after=studioFrame(workBounds(s,view),view,s.expert);
      if(edge.includes('w'))assert(Math.abs(project({x:after.x+after.width,y:0},cam).x-project({x:before.x+before.width,y:0},cam).x)<1e-6);
      if(edge.includes('e'))assert(Math.abs(project(after,cam).x-project(before,cam).x)<1e-6);
      if(edge.includes('n'))assert(Math.abs(project({x:0,y:after.y+after.height},cam).y-project({x:0,y:before.y+before.height},cam).y)<1e-6);
      if(edge.includes('s'))assert(Math.abs(project(after,cam).y-project(before,cam).y)<1e-6);
      assert.deepEqual({x:card.x,y:card.y},savedCardPos);
      history.undo();
      assert.deepEqual({x:card.x,y:card.y},savedCardPos,'undoing west/north edge resize must not shift placed artwork');
      assert.deepEqual(studioFrame(workBounds(s,view),view,s.expert),before);
      history.redo();
      assert.deepEqual({x:card.x,y:card.y},savedCardPos,'redoing west/north edge resize must not shift placed artwork');
      assert.deepEqual(studioFrame(workBounds(s,view),view,s.expert),after);
    }
  }
});
