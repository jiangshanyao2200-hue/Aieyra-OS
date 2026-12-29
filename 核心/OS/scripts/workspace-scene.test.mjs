import test from 'node:test';
import assert from 'node:assert/strict';
import {areaSize,workBounds} from '../Program/workspace/work-area.mjs';
import {gridPoint,gridAt,createScene,addImage,reference,placeCopy,makeFolder,dissolve,sceneHistory,acceptResult,resolveReference,updateCoordinates,getCard} from '../Program/workspace/scene.mjs';
const media={name:'封面.png',width:32,height:42,file:'raw.png'};
test('placement wires survive reflow, recycle and restore, and are pruned on permanent removal',async()=>{
 const {connectCards,disconnectCards,detachCards,restoreCard,shelve}=await import('../Program/workspace/scene.mjs');
 const s=createScene('proj-wires'),history=sceneHistory(s);
 const [a,b]=['A1','B2'].map(key=>addImage(s,media,gridPoint(key)).placementId);
 assert.equal(connectCards(s,a,a),false);assert.equal(connectCards(s,a,'missing'),false);
 assert.equal(history.edit(()=>connectCards(s,a,b)),true);
 assert.equal(history.edit(()=>connectCards(s,b,a)),false);
 assert(history.undo());assert.equal(s.links,undefined);
 assert(history.redo());assert.deepEqual(s.links,[{from:a,to:b}]);
 history.edit(()=>makeFolder(s,[a,b]));
 history.edit(()=>shelve(s,[a]));
 assert(!getCard(s,a));assert.equal(s.links.length,1);
 const reopened=JSON.parse(JSON.stringify(s));
 restoreCard(reopened,a);assert(getCard(reopened,a));assert.deepEqual(reopened.links,s.links);
 assert.throws(()=>history.edit(()=>{disconnectCards(s,a,b);throw Error('cancel');}),/cancel/);
 assert.equal(s.links.length,1);
 history.edit(()=>disconnectCards(s,a,b));assert.equal(s.links.length,0);
 history.undo();history.undo();assert(getCard(s,a));assert.equal(s.links.length,1);
 detachCards(s,[b]);assert.deepEqual(s.links,[]);
});
test('wire geometry meets the same side midpoint even across narrow gutters',async()=>{
 const {cable}=await import('../Program/workspace/connections.mjs');
 const a={x:60,y:60,w:100,h:100};
 for(const k of [.25,1,4]){
  const wide=cable(a,{...a,x:340},k);
  assert.equal(wide.x,110);assert.equal(wide.u,290);
  const close=cable(a,{...a,x:168},k*.5);
  assert.deepEqual([close.x,close.y,close.u,close.v],[110,60,118,60]);
  assert(!/NaN|Infinity/.test(close.path));
 }
});
test('numbered copies preserve independent displayed versions',async()=>{
 const {artworkMentions}=await import('../Program/workspace/scene.mjs');
 const s=createScene('proj-serial'),p=addImage(s,media,gridPoint('A-1')),r=reference(s,p);
 const [copy]=placeCopy(s,[r],gridPoint('D3'));
 const search=q=>artworkMentions(s,q).map(row=>row.ref.versionId);
 assert.deepEqual(search('A-'),['v1','v1']);
 assert.deepEqual(search('＠Ａ－００１'),['v1']);
 assert.deepEqual(search('A-1#1'),[]);
 acceptResult(s,{projectId:s.projectId,id:'canvas-next',artifactId:r.artifactId,placementId:r.placementId,reference:r,output:media});
 assert.equal(getCard(s,copy).activeVersionId,'v1');
 assert.deepEqual(search('@a-1'),['v2']);
 assert.deepEqual(search('A-002'),['v1']);
 assert.deepEqual(search('A-11'),[]);
});
test('a pending generation keeps its reserved location through moves, undo, reload and result placement',async()=>{
 const {resultPoint,slot}=await import('../Program/workspace/scene.mjs');
 const {shiftDomain}=await import('../Program/workspace/coordinates.mjs');
 const s=createScene('proj-reservation'),h=sceneHistory(s),r=workBounds(s);
 const origin={x:s.expert.x,y:s.expert.y},p={x:r.x+18,y:r.y+51};
 const job={id:'canvas-pending',projectId:s.projectId,state:'running',position:{...p,origin},
   artifactId:'art-new',placementId:'pl-target',coord:gridAt(p)};
 s.jobs=[job];
 assert.deepEqual(resultPoint(s,job),{...p,domainId:s.expert.id});
 assert.equal(slot(s,p).x,p.x+205);
 const source=addImage(s,media,{x:2120,y:135});
 const [copy]=placeCopy(s,[reference(s,source)],p);
 assert.equal(getCard(s,copy).x,p.x+205);
 h.edit(()=>shiftDomain(s,640,-480));
 const after={x:p.x+640,y:p.y-480,domainId:s.expert.id};
 assert.deepEqual(resultPoint(JSON.parse(JSON.stringify(s)),job),after);
 assert.deepEqual(job.position,{...p,origin});
 job.output=media;job.state='completed';
 const placed=acceptResult(s,job);
 assert.equal(placed.x,after.x);assert.equal(placed.y,after.y);assert(!('origin' in placed));
 h.undo();assert.equal(placed.x,p.x);assert.equal(placed.y,p.y);
 h.redo();assert.equal(placed.x,after.x);assert.equal(placed.y,after.y);
 assert.equal(s.placements.length,3);assert.equal(acceptResult(s,job),null);
 assert.deepEqual(resultPoint(s,{position:p}),{...p,domainId:s.expert.id});
 assert.equal(resultPoint(s,{position:{x:'bad',y:5}}),null);
});
test('an ignored, failed or cancelled generation releases its slot while an unknown request holds it',async()=>{
 const {slot}=await import('../Program/workspace/scene.mjs');
 const s=createScene('proj-hold'),p={x:1200,y:1500},r=workBounds(s);
 const job={id:'canvas-hold',state:'unknown',position:p};s.jobs.push(job);
 assert(workBounds(s).width>r.width);assert.equal(slot(s,p).x,p.x+205);
 s.ignored={[job.id]:true};assert.deepEqual(slot(s,p),p);
 s.ignored={};
 for(const state of ['failed','cancelled']){job.state=state;assert.deepEqual(slot(s,p),p);}
});
test('a new order can use the space beside a two-image folder instead of wrapping below the visible area',async()=>{
 const {slot}=await import('../Program/workspace/scene.mjs');
 const s=createScene('proj-folder'),area=workBounds(s);
 const p={x:area.x+18,y:area.y+51};
 s.folders=[{...p,domainId:s.expert.id,open:true,width:422,height:275,ids:[]}];
 const next=slot(s,p);
 assert.equal(next.y,p.y);assert(next.x>=p.x+430);assert(next.x+186<area.x+area.width+12);
});
test('the expert boundary is persistent in world units and an automatic fit never moves existing work',()=>{
 const s=createScene('proj-size'),h=sceneHistory(s);
 const original=workBounds(s);
 const p=addImage(s,media,{x:1580,y:935},s.expert.id),location=structuredClone(p);
 assert(workBounds(s).width>original.width);
 h.edit(()=>{s.expert.size=areaSize(original.width+120,original.height+30);});
 assert(!workBounds(s).overflow);
 const grown=workBounds(JSON.parse(JSON.stringify(s)));
 assert(grown.width>original.width+120&&grown.height>original.height+30);
 assert.deepEqual(s.expert.size,areaSize(original.width+120,original.height+30));
 h.undo();assert(!workBounds(s).overflow);assert.deepEqual(p,location);
 h.redo();assert.deepEqual(workBounds(s),grown);
});
test('a stale cut cannot move a different visible version, a copy keeps the original revision',()=>{
 const s=createScene('proj-cut');
 const p=addImage(s,media,{x:30,y:20}),ref=reference(s,p);
 acceptResult(s,{projectId:s.projectId,id:'canvas-order',artifactId:p.artifactId,placementId:p.placementId,reference:ref,output:media});
 assert.throws(()=>placeCopy(s,[ref],gridPoint('B2'),true),/版本|变化/);
 assert.equal(p.activeVersionId,'v2');assert.equal(p.x,30);
 const [copy]=placeCopy(s,[ref],gridPoint('B2'));
 assert.equal(getCard(s,copy).activeVersionId,'v1');
});
test('multiple pasted cards avoid previously occupied positions including the second and third slots',()=>{
 const s=createScene('proj-more');
 const refs=[0,1,2].map(i=>reference(s,addImage(s,media,{x:i*210,y:0})));
 const at={x:650,y:490};
 addImage(s,media,{x:851,y:490});addImage(s,media,{x:1052,y:490});
 const ids=placeCopy(s,refs,at);
 for(const id of ids){
   const p=getCard(s,id);
   assert(!s.placements.some(o=>o!==p&&Math.abs(p.x-o.x)<186&&Math.abs(p.y-o.y)<192));
 }
});
test('on rollback all existing card and folder handles stay live and all properties are restored',()=>{
 const s=createScene('proj-rollback');
 const p=addImage(s,media,{x:20,y:20}),art=s.artifacts[p.artifactId];
 const f=makeFolder(s,[p.placementId]);
 const h=sceneHistory(s),snapshot=structuredClone(s);
 assert.throws(()=>h.edit(()=>{dissolve(s,f);p.x=9;p.newProp=1;art.name='temporary';throw Error('test');}));
 assert.deepEqual(s,snapshot);assert.equal(s.placements[0],p);assert.equal(s.folders[0],f);
 assert.equal(s.artifacts[p.artifactId],art);assert.equal(h.undo(),false);
});
test('cell encoding is invertible in all quadrants and at grid lines',()=>{
 for(const label of ['A1','-A1','-A-1','AA1','Z-8','B2','-ZZ338','AAA1'])assert.equal(gridAt(gridPoint(label)),label);
 assert.equal(gridAt({x:640,y:480}),'B2');
 assert.equal(gridAt({x:-640,y:-480}),'-A-1');
 assert.equal(gridAt({x:0,y:-.05}),'A-1');
 for(const bad of ['','2A','A0','AAA...','A-0','Q09'])assert.equal(gridPoint(bad),null);
});
test('same names, undo dissolve, pinned copy, late versions, non-destructive edits',()=>{
 const s=createScene('proj-fixture'),edit=sceneHistory(s);
 const a=addImage(s,media,{x:20,y:20}),b=addImage(s,media,{x:230,y:25});
 const ref=reference(s,a),folder=edit.edit(()=>makeFolder(s,[a.placementId,b.placementId],'封面'));
 assert.equal(folder.ids.length,2);assert.notEqual(b.artifactId,a.artifactId);
 edit.edit(()=>dissolve(s,folder));
 assert.equal(s.folders.length,0);
 edit.undo();assert.equal(s.folders[0].ids.length,2);
 edit.redo();
 const [copy]=edit.edit(()=>placeCopy(s,[ref],gridPoint('B2')));
 edit.edit(()=>{a.x=1360;a.y=570;});
 const job={projectId:s.projectId,id:'canvas-order',artifactId:a.artifactId,placementId:a.placementId,reference:ref,output:media};
 acceptResult(s,job);
 acceptResult(s,job);
 assert.equal(s.artifacts[a.artifactId].versions.length,2);
 assert.equal(gridAt(resolveReference(s,ref)),'C2');
 assert.equal(getCard(s,copy).activeVersionId,'v1');
 assert.equal(a.activeVersionId,'v2');
 edit.undo();assert.equal(a.activeVersionId,'v2');assert.equal(gridAt(a),'A1');
 edit.redo();assert.equal(gridAt(a),'C2');
 a.activeVersionId='v1';acceptResult(s,{...job,id:'canvas-order-2'});
 assert.equal(a.activeVersionId,'v3');
 assert.equal(s.artifacts[a.artifactId].versions[2].parentVersionId,'v1');
 assert.equal(s.artifacts[b.artifactId].versions.length,1);
});
test('deleted target waits for placement, replay never revives folder or replaces a new version',()=>{
 const s=createScene('proj-one'),p=addImage(s,media,{x:40,y:70});
 const job={projectId:s.projectId,id:'canvas-after-close',artifactId:p.artifactId,placementId:p.placementId,reference:reference(s,p),output:media};
 s.placements=[];
 assert.equal(acceptResult(s,job),null);
 assert.equal(acceptResult(s,job,{x:10,y:15}).activeVersionId,'v2');
 const r=structuredClone(s);
 updateCoordinates(r);
 assert.equal(acceptResult(r,job),null);
 assert.equal(r.placements.length,1);
});

// Cell addresses and display ordinals are exact. Names still support partial matches.
test('stable references ignore positions and distinguish names from copies',async()=>{
 const {findReferences}=await import('../Program/workspace/scene.mjs');
 const scene=createScene('proj-sample');
 for(const c of ['A10','AA1','-A1','AA10','A-1','-AAA-42'])addImage(scene,{...media,name:'A1封面.png'},gridPoint(c));
 const numbered=Array.from({length:12},(_,i)=>addImage(scene,{...media,name:'封面 '+(i+1)+'.png'},gridPoint('A1')));
 const search=q=>findReferences(scene,q).map(({p})=>p.placementId);
 assert.deepEqual(search('@a-007'),[numbered[0].placementId]);
 assert.deepEqual(search('＠Ａ－０１６'),[numbered[9].placementId]);
 assert.deepEqual(search('A1#1'),[]);
 assert.deepEqual(search('C-001'),[]);
 assert.equal(search('封面').length,18);
 assert.equal(search('A1封面').length,6);
 const ref=reference(scene,numbered[0]);
 const job={projectId:scene.projectId,id:'canvas-diff',artifactId:ref.artifactId,placementId:ref.placementId,reference:ref,output:media};
 acceptResult(scene,job);
 scene.artifacts[ref.artifactId].adoptedVersionId='v1';
 assert.equal(findReferences(scene,'A-007')[0].ref.versionId,'v2');
 assert.equal(findReferences(scene,'A-007·V1')[0].ref.versionId,'v1');
 assert.deepEqual(search('A-007.v3'),[]);
});
test('a rejected multi-cut cannot move the remaining originals or dissolve the source folder',()=>{
 const s=createScene('proj-safe');
 const a=addImage(s,media,{x:24,y:50}),b=addImage(s,media,{x:250,y:50});
 const refs=[reference(s,a),reference(s,b)];
 makeFolder(s,[a.placementId,b.placementId],'原件');
 placeCopy(s,[refs[1]],gridPoint('B1'));
 const stale={...refs[1],placementId:'pl-removed'};
 const before=structuredClone(s);
 assert.throws(()=>placeCopy(s,[refs[0],stale],gridPoint('D3'),true),/剪切|原引用/);
 assert.deepEqual(s,before);
});
test('undo/redo preserves ordinal positions of restored cards in the same cell',()=>{
 const s=createScene('proj-position');
 for(let i=0;i<4;i++)addImage(s,media,{x:18+i*61,y:60});
 const orig=s.placements.map(p=>p.placementId),h=sceneHistory(s);
 h.edit(()=>{s.placements=s.placements.filter((_,i)=>i===1||i===3);});
 assert(h.undo());assert.deepEqual(s.placements.map(p=>p.placementId),orig);
 assert(h.redo());assert.deepEqual(s.placements.map(p=>p.placementId),[orig[1],orig[3]]);
 assert(h.undo());assert.deepEqual(s.placements.map(p=>p.placementId),orig);
});
test('dissolve clears a newly covered socket locally in one undo step',async()=>{
 const {connectCards,cardSize,moveInto,removeFromGroup,slot,getVersion}=await import('../Program/workspace/scene.mjs');
 const {cable}=await import('../Program/workspace/wire-routing.mjs');
 let s=createScene('proj-unpack');
 const points=[[510,420],[1000,150],[90,290],[970,695],[415,144],[850,432]];
 points.forEach(([x,y],i)=>addImage(s,{width:320+i*20,height:240},{x,y},'',{placementId:'ABCDEF'[i]}));
 for(const [from,to] of ['AB','CA','AD'])assert(connectCards(s,from,to,'right','left'));
 const f=makeFolder(s,['E']),g=makeFolder(s,['F']);
 moveInto(s,f,['A','B']);moveInto(s,g,['A']);
 s=JSON.parse(JSON.stringify(s));
 const a=getCard(s,'A'),b=getCard(s,'B'),e=getCard(s,'E');
 removeFromGroup(s,a);Object.assign(a,slot(s,a,'A',getVersion(s,a)));updateCoordinates(s);
 const history=sceneHistory(s),before=structuredClone(s);
 history.edit(()=>dissolve(s,s.folders[0]));
 const final=structuredClone(s);
 assert.deepEqual(s.links,before.links);
 assert.deepEqual(s.folders,[before.folders[1]]);
 for(const p of s.placements)if(p!==e){
  const old=getCard(before,p.placementId);
  assert.deepEqual([p.x,p.y],[old.x,old.y]);
 }
 const orig=getCard(before,'E');
 assert.equal(e.y,orig.y);assert(orig.x-e.x>0&&orig.x-e.x<24);
 assert(Math.abs(b.x-e.x-cardSize(s,e).width-12)<.001);
 const box=p=>{
  const {width:w,height:h}=cardSize(s,p);
  return {x:p.x+w/2,y:p.y+h/2,w,h};
 };
 for(const scale of [.5,.7741420269,1,1.25,2]){
  const line=cable(box(a),box(b),scale,'right','left',[box(e)]);
  assert.equal(line.toSide,'left');assert(Math.abs(line.u-b.x)<.001);
 }
 assert(history.undo());assert.deepEqual(s,before);assert(!history.undo());
 assert(history.redo());assert.deepEqual(s,final);assert(!history.redo());
});
test('dissolve respects neighboring artwork, original scaling and deliberate overlaps',async()=>{
 const {connectCards,cardSize,pictureSize}=await import('../Program/workspace/scene.mjs');
 for(const room of [18,8]){
  const s=createScene('unpack-gutter');
  const add=(id,width,x)=>addImage(s,{width,height:240},{x,y:100},'',{placementId:id});
  const b=add('B',340,800),e=add('E',400,200),a=add('A',320,1200);
  const f=makeFolder(s,['E','B']);
  assert(connectCards(s,'A','B','right','left'));
  const cover=add('X',300,0),bx=b.x,ex=e.x;
  cover.x=ex-room-cardSize(s,cover).width;
  const cx=cover.x,ax=a.x;
  dissolve(s,f);
  assert.deepEqual([a.x,cover.x],[ax,cx]);
  assert(e.x>=cx+cardSize(s,cover).width);
  assert(e.x+cardSize(s,e).width<b.x);
  // Prefer the smaller gap in a tight slot. Only move the connected
  // member if keeping it anchored would cover an unrelated picture.
  if(room===18){assert.equal(b.x,bx);assert(e.x<ex);}
  else{assert.equal(e.x,ex);assert(b.x>bx&&b.x-bx<24);}
 }
 const s=createScene('prior-overlap');
 const p=addImage(s,media,{x:50,y:80});p.imageScale=1.4;
 const f=makeFolder(s,[p.placementId]);
 const other=addImage(s,media,{x:p.x+1,y:p.y});
 const at=[p.x,p.y,other.x,other.y];
 dissolve(s,f);
 assert.deepEqual([p.x,p.y,other.x,other.y],at);
 assert.deepEqual(cardSize(s,p),pictureSize(media,1.4));
});
test('frame lanes preserve original pins, reverse branches and owner changes without mutating saved links',async()=>{
 const {connectCards,moveInto,shelve,restoreCard}=await import('../Program/workspace/scene.mjs');
 const {projectWires,sameWires,wireKey}=await import('../Program/workspace/wire-projection.mjs');
 const s=createScene('wire-fold');
 const [a,b,c,x]=['A1','B1','C1','D1'].map(key=>addImage(s,media,gridPoint(key)).placementId);
 for(const [from,to] of [[a,b],[a,x],[b,x],[x,c]])assert(connectCards(s,from,to,'right','left'));
 const links=s.links,original=structuredClone(links),f=makeFolder(s,[a,b,c]),id=f.containerId;
 const view=projectWires(s),out=view.lanes.get(wireKey(id,x));
 assert.equal(view.lanes.size,2);
 assert.deepEqual(out.members,[links[1],links[2]]);
 assert.equal(out.fromSide,undefined);assert.equal(out.toSide,'left');
 assert.deepEqual(view.lanes.get(wireKey(x,id)).members,[links[3]]);
 assert(sameWires(view,s,out.members));
 // A change in membership alone invalidates an open menu.
 makeFolder(s,[b]);
 assert.equal(s.links,links);assert(!sameWires(view,s,out.members));
 assert.equal(projectWires(s).lanes.size,4);
 moveInto(s,f,[b]);assert(sameWires(view,s,out.members));
 shelve(s,[a]);assert.equal(projectWires(s).lanes.get(wireKey(id,x)).members.length,1);
 assert(!sameWires(view,s,out.members));
 restoreCard(s,a);
 if(getCard(s,a).containerId!==id)moveInto(s,f,[a]);
 assert.deepEqual(s.links,original);
 assert(connectCards(s,id,x,'left','right'));
 const explicit=projectWires(s).lanes.get(wireKey(id,x));
 assert.deepEqual([explicit.members.length,explicit.fromSide,explicit.toSide],[3,'left','right']);
 dissolve(s,f);
 assert.deepEqual(s.links,original);assert.equal(projectWires(s).lanes.size,4);
});
test('reconnect replaces exactly one end, undo restores the old record, invalid drops leave history intact',async()=>{
 const {connectCards,reconnectCard}=await import('../Program/workspace/scene.mjs');
 const s=createScene('wire-replace');
 const [a,b,c,d]=['A1','B1','C1','D1'].map(key=>addImage(s,media,gridPoint(key)).placementId);
 assert(connectCards(s,a,b,'left','right'));assert(connectCards(s,c,a));
 const before=s.links,first=before[0],h=sceneHistory(s);
 for(const id of [a,b,c,'missing']){
  assert.equal(h.edit(()=>reconnectCard(s,first,'to',id)),false);assert.equal(s.links,before);
 }
 assert(h.edit(()=>reconnectCard(s,first,'to',d,'left')));
 assert.deepEqual(s.links,[{from:a,to:d,fromSide:'left',toSide:'left'},before[1]]);
 assert.equal(reconnectCard(s,first,'to',b),false);
 assert(h.undo());assert.deepEqual(s.links,before);assert(!h.undo());assert(h.redo());
 assert(h.edit(()=>reconnectCard(s,s.links[0],'from',b)));
 assert.deepEqual(s.links,[{from:b,to:d,toSide:'left'},before[1]]);
 makeFolder(s,[d,a]);const old=s.links;
 assert.equal(reconnectCard(s,s.links[0],'from',a),false);assert.equal(s.links,old);
});
