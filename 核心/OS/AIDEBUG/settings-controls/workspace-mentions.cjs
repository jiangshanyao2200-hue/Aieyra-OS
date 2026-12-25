'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {nativeImage}=require('electron');
const {configureModel,evaluate,waitFor}=require('../desktop-wire.cjs');
const {openApp,pointClick}=require('../program-navigation.cjs');
const {editor,projectCall,foldChat,gesture}=require('../coding-canvas-input.cjs');

module.exports=async function({home,extensions,config,folder,report,save}){
 const bodies=[],server=http.createServer(async(req,res)=>{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  bodies.push(JSON.parse(Buffer.concat(chunks)));
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:'canvas-reference',
   model:'wire-fixture',choices:[{index:0,message:{role:'assistant',content:'已看到选中的画布对象。'},finish_reason:'stop'}],usage:{prompt_tokens:12,completion_tokens:9}}));
 });
 const step=(name,value)=>{report.actions.push({name,value});save();};
 try{
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
  configureModel(config,server.address().port);
  await openApp(home,'coding');await extensions.ready('coding');
  const page=extensions.contents('coding');let canvas=await editor(page);await foldChat(page);
  const call=(name,args)=>projectCall(canvas,name,args);
  const box=(await call('nodes.create',{type:'container',title:'春天原稿',x:60,y:120})).node;
  const file=path.join(path.dirname(config),'tree.png');
  fs.writeFileSync(file,nativeImage.createFromBitmap(Buffer.alloc(32*32*4,200),{width:32,height:32}).toPNG());
  const image=(await call('images.import',{paths:[file],title:'树林小画'})).node;
  function hit(id){
   const node=document.querySelector('.flow-node[data-node-id="'+CSS.escape(id)+'"]');
   if(!node)return null;
   const root=node.getBoundingClientRect(),preview=(node.querySelector('.node-image-preview')||node).getBoundingClientRect();
   const point={x:Math.round((Math.max(0,preview.left)+Math.min(innerWidth,preview.right))/2),y:Math.round((Math.max(0,preview.top)+Math.min(innerHeight,preview.bottom))/2)};
   if(document.elementFromPoint(point.x,point.y)?.closest('.flow-node')!==node)return null;
   let handle=null;
   handles:for(const g of [.02,.07,.18,.45,.82])for(const f of [.25,.48,.1,.75,.9,.04]){
    const x=Math.round(root.x+root.width*f),y=Math.round(root.y+root.height*g),target=document.elementFromPoint(x,y);
    if(target?.closest('.flow-node')===node&&!target.closest('button,input,textarea,.node-resize-handle,.node-image-tile,.node-port')){handle={x,y};break handles;}
   }
   return {point,handle,root:[root.x,root.y,root.width,root.height]};
  }
  const src=await evaluate(canvas,hit,image.id),dst=await evaluate(canvas,hit,box.id);
  step('drag geometry',{src,dst});assert(src?.handle&&dst?.point,'drag handles must be visible');
  await gesture(page,src.handle,{to:dst.point,beforeRelease:()=>waitFor('文件夹高亮后松手',()=>evaluate(canvas,id=>document.querySelector('[data-node-id="'+id+'"]')?.classList.contains('asset-drop-target'),box.id),4000)});
  await waitFor('图片已归入文件夹',async()=>{
   const snapshot=await call('projects.inspect',{nodeIds:[box.id,image.id]});
   return snapshot.nodes.find(n=>n.id===box.id)?.children?.includes(image.id);
  });
  await call('projects.flush',{});
  const moved=await call('projects.inspect',{nodeIds:[box.id,image.id]});step('drag result',moved.nodes.map(({id,title,children})=>({id,title,children})));
  assert(moved.nodes.find(n=>n.id===box.id)?.children?.includes(image.id),'drop should merge the image into the folder');
  await foldChat(page,false);
  async function type(value){await evaluate(page,text=>{const input=document.getElementById('message');input.focus();input.value=text;input.setSelectionRange(text.length,text.length);input.dispatchEvent(new InputEvent('input',{bubbles:true,data:text}));},value);}
  const match=(name)=>waitFor('输入 @ 匹配 '+name,()=>evaluate(page,n=>Array.from(document.querySelectorAll('#canvas-mentions button')).some(b=>b.checkVisibility()&&b.textContent.includes(n)),name));
  const value=()=>evaluate(page,()=>document.getElementById('message').value);
  await type('请看 @春天');await match('春天原稿');
  fs.writeFileSync(path.join(folder,'workspace-mentions.png'),(await page.capturePage()).toPNG());
  page.sendInputEvent({type:'keyDown',keyCode:'Return'});page.sendInputEvent({type:'keyUp',keyCode:'Return'});
  const first=await waitFor('回车插入文件夹引用',async()=>{const v=await value();return v.includes('/'+box.id+'〕')&&v;});
  await type(first+'@树林');await match('树林小画');await pointClick(page,'#canvas-mentions button');
  await waitFor('两份引用进入同一条消息',async()=>{const v=await value();return v.includes('/'+box.id+'〕')&&v.includes('/'+image.id+'〕');});
  await pointClick(page,'#send');
  const delivered=await waitFor('model receives the references',()=>{
   for(const body of bodies)for(const m of body.messages||[]){
    const s=typeof m.content==='string'?m.content:(m.content||[]).map(v=>v.text||'').join('');
    const mark='[画布对象引用]\n',index=s.indexOf(mark);
    if(index>=0)return JSON.parse(s.slice(index+mark.length).split('\n',1)[0]);
   }
  },15000);
  const folderRef=delivered.find(ref=>ref.title==='春天原稿'),pic=delivered.find(ref=>ref.title==='树林小画');
  assert.deepEqual(new Set(folderRef.nodes.map(n=>n.id)),new Set([box.id,image.id]));assert.equal(pic.nodes.length,1);
  assert.match(pic.nodes[0].assets[0].contentHash,/^[0-9a-f]{64}$/);
  step('model received',delivered.map(ref=>({title:ref.title,nodes:ref.nodes.map(n=>({id:n.id,title:n.title,images:n.assets?.length||0}))})));
  const loaded=new Promise(resolve=>page.once('did-finish-load',resolve));page.reload();await loaded;canvas=await editor(page);
  const restored=await call('projects.inspect',{nodeIds:[box.id,image.id]});
  assert(restored.nodes.find(n=>n.id===box.id)?.children.includes(image.id));
  assert.equal(restored.nodes.find(n=>n.id===image.id)?.assets?.[0]?.contentHash,pic.nodes[0].assets[0].contentHash);
  step('reopened',restored.nodes.map(({id,title,children})=>({id,title,children})));
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
};
