// AI-CHAIN: workspace.canvas -> desktop.ipc | One local library window for all Workspace projects.
import {floatingWindow} from '../../../../中枢/UI/os-window-shell.mjs';
import {unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {el,button,position} from './elements.mjs';
import {gesture} from './gesture.mjs';
import {addImage,domainId,makeFolder,pictureSize,slot,containerGrid,reference} from './scene.mjs';
import {glyph} from './workspace-icons.mjs';
import {characterEditor,iconButton,textField} from './character-editor.mjs';

export function placeCharacter(scene,{name,grouped,media},point){
  const group=grouped||media.length>1;
  const {width,height}=group?containerGrid(media):pictureSize(media[0]);
  const at={x:point.x-width/2+(group?16:0),y:point.y-height/2+(group?32:0)};
  const cards=media.map(image=>addImage(scene,image,group?at:slot(scene,at,'',image),domainId,
    {source:'character',prompt:image.prompt}));
  scene.selected=cards.map(c=>c.placementId);
  return group?makeFolder(scene,scene.selected,name):cards[0];
}

export function createCharacters(ctx){
  const {overlay,run,viewport,win}=ctx;
  const launch=iconButton('角色库',run(toggle),'角色档案库');
  launch.classList.add('ws-cast-launch');launch.dataset.canvasInput='';
  launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-expanded','false');
  const plane=el('div','os-window-plane ws-cast-plane'),body=el('div','ws-cast');
  plane.dataset.canvasInput='';overlay.append(launch,plane);
  let shell,geometry,epoch=0,data,editing,busy=false,filter='*',query='';
  const visible=()=>shell&&!shell.layer.hidden;
  const call=(op,fields={})=>ctx.request('characters',{op,revision:data?.revision,...fields});
  const seen=new WeakMap(),queue=new Set();
  let loading=0;
  function pump(){
    while(visible()&&queue.size&&loading<3){
      const img=queue.values().next().value;queue.delete(img);
      if(!img.isConnected)continue;
      loading++;
      seen.get(img)().then(({url})=>{if(img.isConnected)img.src=url;})
        .catch(()=>{img.alt='暂时无法预览';}).finally(()=>{loading--;pump();});
    }
  }
  const watch=new IntersectionObserver(entries=>{
    for(const row of entries){
      if(row.isIntersecting){queue.add(row.target);watch.unobserve(row.target);}
    }
    pump();
  },{root:body,rootMargin:'90px'});
  function preview(item,sample,large=false){
    const img=el('img');img.alt=sample.name;img.draggable=false;img.decoding='async';
    seen.set(img,()=>item.id?call('preview',{id:item.id,sampleId:sample.id,large}):ctx.request('preview',{file:sample.file,edge:large?1024:512}));
    watch.observe(img);return img;
  }
  function reset(){watch.disconnect();queue.clear();body.replaceChildren();}
  function hide(){
    shell.suspend();shell.layer.hidden=true;launch.setAttribute('aria-expanded','false');launch.focus({preventScroll:true});
  }
  function close(focus=false){
    ++epoch;reset();shell?.destroy();shell=editing=data=null;busy=false;
    launch.setAttribute('aria-expanded','false');
    if(focus)launch.focus({preventScroll:true});
  }
  function show(){
    if(!shell){
      const icon=el('span','ws-cast-symbol');icon.innerHTML=glyph('角色档案库');
      shell=floatingWindow({parent:plane,label:'角色库',content:body,icon,activate:()=>{},minimize:hide,
        close:()=>close(true),minimum:{width:360,height:310},previous:geometry,save:v=>geometry=v,
        animate:(node,frames)=>{if(!win.matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate(frames,{duration:190,easing:'ease-out'});}});
      shell.frame.dataset.active='';
    }
    shell.layer.hidden=false;shell.resume();shell.place();launch.setAttribute('aria-expanded','true');
    if(win.matchMedia('(prefers-reduced-motion: reduce)').matches)shell.frame.focus({preventScroll:true});
    else shell.show(launch);
    pump();
  }
  async function toggle(){
    if(visible())return hide();
    if(shell)return show();
    if(ctx.busy||!ctx.scene)return;
    const id=++epoch,next=await call('list');
    if(epoch!==id||ctx.suspended)return;
    data=next;show();browse();
  }
  function ask(title,fn,initial){
    const pane=el('dialog','ws-library ws-glass ws-cast-ask');
    pane.dataset.canvasModal='';pane.setAttribute('aria-label',title);
    const foot=el('div','ws-cast-foot'),error=el('small','ws-library-error');
    const input=initial!==undefined?textField('文件夹名称',initial,48):null;
    const ok=button(input?'保存':'确认删除',run(async()=>{
      if(input&&!input.value.trim()){input.focus();return;}
      ok.disabled=true;
      try{await fn(input?.value);pane.close();}catch(e){error.textContent=e.message;}finally{ok.disabled=false;}
    }),input?'ws-primary':'ws-danger');
    foot.append(button('取消',()=>pane.close()),ok);
    pane.append(el('strong','',title));if(input)pane.append(input);
    pane.append(error,foot);plane.append(pane);
    pane.onclose=()=>pane.remove();
    pane.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&e.target===input)ok.click();};
    pane.showModal();input?.select();
  }
  async function save(op,fields){
    if(busy)return;
    const id=epoch;
    busy=true;
    try{
      if(op==='archive'){
        await ctx.flush();
        if(epoch!==id||ctx.suspended)return;
      }
      const next=await call(op,fields);
      if(epoch!==id)return;
      data=next;
      if(data.warning)ctx.tell(data.warning);
      if(op==='folder-create')filter=data.folders.at(-1).id;
      if(op==='archive'||op==='edit'){filter=fields.folderId||'*';query='';}
      browse();
      if(op==='archive')ctx.tell('已存入角色库 · '+data.items[0].samples.length+' 张参考图');
    }finally{if(id===epoch)busy=false;}
  }
  function editor(item,source={}){
    reset();editing=item;
    characterEditor({ctx,body,item,data,folderId:filter,back:browse,preview,confirm:ask,
      apply:(op,fields)=>save(op,{...source,...fields})});
  }
  async function archive(subject){
    if(ctx.busy||busy)return;
    const source=subject.placementId?{placementId:subject.placementId}:{containerId:subject.containerId};
    const scene=ctx.scene,id=++epoch;
    await ctx.flush();
    if(ctx.scene!==scene||ctx.suspended||epoch!==id)return;
    const next=await call('prepare',source);
    if(epoch!==id||ctx.suspended||scene!==ctx.scene)return;
    data=next.data;show();editor(next.draft,source);
  }
  async function place(item,point){
    if(ctx.busy||busy)return;
    const scene=ctx.scene,id=epoch;
    busy=true;
    try{
      const payload=await call('place',{id:item.id});
      if(id!==epoch||ctx.suspended||ctx.busy||scene!==ctx.scene)return;
      const target=ctx.change(()=>placeCharacter(scene,payload,point||ctx.middle()));
      if(!target)return;
      hide();viewport.focus({preventScroll:true});
      if(target.artifactId)ctx.locate(reference(scene,target));
      else ctx.gallery.frameContainer(target);
    }finally{if(id===epoch)busy=false;}
  }
  function tile(item){
    const wrap=el('article','ws-cast-tile');
    const sample=item.samples.find(s=>s.id===item.coverId)||item.samples[0];
    const pic=preview(item,sample),face=button('',()=>editor(item),'ws-cast-face');
    face.title='点击编辑 · 拖到画布';face.setAttribute('aria-label','编辑角色 '+item.name);
    face.append(pic,el('span','ws-cast-count',item.samples.length+' 张'));
    face.onpointerdown=e=>{
      if(e.button||busy)return;
      e.preventDefault();
      let ghost;
      const cleanup=()=>{plane.removeAttribute('data-drag');ghost?.remove();};
      gesture(e,{
        start(){
          plane.dataset.drag='';ghost=el('div','ws-cast-ghost');ghost.append(pic.cloneNode(),el('span','',item.name));
          overlay.append(ghost);
        },
        move(_,ev){const {x,y}=ctx.eventPoint(ev);position(ghost,x+12,y+12);},
        cancel:cleanup,end(_,ev){
          cleanup();const p=ctx.eventPoint(ev);
          if(p.x>=0&&p.y>=0&&p.x<viewport.clientWidth&&p.y<viewport.clientHeight)
            run(place)(item,unproject(p,ctx.camera.state));
        }
      });
    };
    const row=el('div','ws-cast-bar'),label=button(item.name,()=>editor(item),'ws-cast-name');
    label.title=item.name;row.append(label,iconButton('放入画布',run(()=>place(item)),'新建文件夹'));
    wrap.append(face,row);return wrap;
  }
  function browse(){
    reset();editing=null;
    const wrap=el('div','ws-cast-home'),rail=el('aside','ws-cast-side'),main=el('div','ws-cast-main');
    const folder=data.folders.find(f=>f.id===filter);
    if(filter&& !folder)filter='*';
    const title=folder?.name??(filter?'全部角色':'未分组');
    const search=textField('搜索角色或提示词',query,120),bar=el('div','ws-cast-bar');
    search.type='search';
    const files=el('div','ws-cast-grid'),counts=new Map();
    for(const item of data.items)counts.set(item.folderId,(counts.get(item.folderId)||0)+1);
    function category(id,name,icon){
      const b=button('',()=>{filter=id;query='';browse();},'ws-cast-folder');
      b.innerHTML=glyph(icon);b.title=name;
      b.append(el('span','',name),el('small','',id==='*'?data.items.length:counts.get(id)||0));
      b.setAttribute('aria-pressed',String(filter===id));rail.append(b);
    }
    category('*','全部角色','全部角色');category('','未分组','存档');
    const row=el('div','ws-cast-bar');
    row.append(el('small','ws-muted','文件夹'),iconButton('新建文件夹',()=>ask('新建文件夹',name=>save('folder-create',{name}),'')));
    rail.append(row);
    for(const f of data.folders)category(f.id,f.name,'移动到图片容器');
    const heading=el('strong','',title);heading.title=title;bar.append(heading);
    if(folder)bar.append(
      iconButton('重命名文件夹',()=>ask('重命名文件夹',name=>save('folder-rename',{name,id:folder.id}),folder.name),'编辑提示词'),
      iconButton('删除文件夹',()=>ask('删除「'+folder.name+'」？其中的角色会移至未分组。',()=>save('folder-remove',{id:folder.id})),'删除')
    );
    const field=el('label','ws-cast-search');field.innerHTML=glyph('搜索');field.append(search);
    bar.append(field);
    function filterItems(){
      watch.disconnect();queue.clear();files.replaceChildren();query=search.value;
      const text=query.toLocaleLowerCase().trim();
      for(const item of data.items){
        if(filter!=='*'&&filter!==item.folderId)continue;
        if(text&&![item.name,item.prompt,...item.samples.flatMap(s=>[s.name,s.prompt,s.promptDraft])].some(t=>t?.toLocaleLowerCase().includes(text)))continue;
        files.append(tile(item));
      }
      if(!files.childElementCount){
        const empty=el('div','ws-cast-empty');empty.innerHTML=glyph('角色档案库');
        empty.append(el('strong','',text?'没有匹配的角色':'这里还没有角色'),
          el('span','',text?'试试其他名称或提示词':'右键画布图片或容器顶栏，选择「存档 → 角色档案库」。'));
        files.append(empty);
      }
    }
    search.oninput=filterItems;
    main.append(bar,files);wrap.append(rail,main);body.append(wrap);filterItems();
    shell.frame.focus({preventScroll:true});
  }
  return {archive,close,place:()=>shell?.place(),escape(){
    if(!visible()||plane.hasAttribute('data-drag'))return false;
    if(editing)browse();else close(true);
    return true;
  }};
}
