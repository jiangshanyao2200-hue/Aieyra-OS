// AI-CHAIN: workspace.canvas -> desktop.ipc | Local references survive a copy. Cut commits only on successful placement.
import {unproject} from '../../../../中枢/UI/infinite-canvas.mjs';
import {addImage,domainId,getCard,getGroup,makeFolder,moveInto,fitContainer,placeCopy,reference,slot} from './scene.mjs';
import {cardAddress} from './address.mjs';
import {clipboardWriter} from '../../Client/Desktop/ui/copy-gesture.mjs';

// Stage only the persisted scene. The live selection, original folder and
// undo history stay untouched until the desktop has durably replaced the file.
export async function commitCut(scene,history,clip,target,write,valid){
  if(!valid())return [];
  const snapshot=()=>structuredClone({...scene,jobs:[]});
  const move=s=>placeCopy(s,clip.refs,target.at,true,target.domain);
  const staged=snapshot();
  staged.selected=move(staged);
  await write(staged,clip.sequence);
  if(!valid()){
    // Escape may arrive while fsync is pending. Restore by revision, never by
    // undoing an unrelated action which happened to be last in the stack.
    try{await write(snapshot());return [];}
    catch{
      history.edit(()=>move(scene));
      throw Error('移动已保存，撤销写入失败。请按 Ctrl+Z 重试');
    }
  }
  return history.edit(()=>move(scene));
}

// Chromium may synthesize a "(1)" suffix when a single drop contains
// same-name files from different folders. Keep the basename, never the
// private directory. Only File.arrayBuffer supplies the bytes.
export function droppedNames(api,files){
  let hints;
  try{hints=api?.pathsForFiles?.(files);}catch{/* A screenshot may have no backing file. */}
  const leaf=name=>typeof name==='string'?name.split(/[\\/]/).pop():'';
  const local=Array.isArray(hints)&&hints.length===files.length;
  return files.map((f,i)=>(local&&leaf(hints[i]))||leaf(f.name)||'图片');
}

// Read entries during the drop event. Chromium detaches DataTransfer as soon
// as the handler yields. readEntries may deliver more than one page.
const MAX_DROP_DEPTH=8,MAX_DROP_FILES=150,MAX_DROP_VISITED=2000;
export async function imageDrops(transfer){
  const entries=[...transfer.items||[]].filter(i=>i.kind==='file').map(i=>i.webkitGetAsEntry?.());
  const original=[...transfer.files||[]];
  if(!entries.some(e=>e?.isDirectory))return [{files:original.slice(0,MAX_DROP_FILES)}];
  const loose=[],groups=[];
  let totalFiles=0,visitedEntries=0,truncated=false,visitTruncated=false;
  const supported=name=>/\.(png|jpe?g|webp)$/i.test(name);
  const order=new Intl.Collator('zh-Hans',{numeric:true,sensitivity:'base'});
  async function collect(entry,group,depth=0){
    if(totalFiles>=MAX_DROP_FILES){if(!truncated){truncated=true;group.errors.push({error:'单次拖入图片过多，已截断至 '+MAX_DROP_FILES+' 张'});}return;}
    if(++visitedEntries>MAX_DROP_VISITED){if(!visitTruncated){visitTruncated=true;group.errors.push({error:'拖入目录条目过多，已停止继续遍历'});}return;}
    try{
      if(entry.isFile){
        if(supported(entry.name)){
          if(totalFiles>=MAX_DROP_FILES){if(!truncated){truncated=true;group.errors.push({error:'单次拖入图片过多，已截断至 '+MAX_DROP_FILES+' 张'});}return;}
          group.files.push(await new Promise((ok,no)=>entry.file(ok,no)));
          totalFiles++;
        }
        return;
      }
      if(depth>=MAX_DROP_DEPTH){group.errors.push({error:'目录层级超过 '+MAX_DROP_DEPTH+' 层，已跳过深层目录'});return;}
      const reader=entry.createReader(),children=[];
      for(;;){
        const page=await new Promise((ok,no)=>reader.readEntries(ok,no));
        if(!page.length)break;
        children.push(...page);
        if(children.length>MAX_DROP_FILES*2)break;
      }
      for(const child of children.sort((a,b)=>order.compare(a.name,b.name))){
        await collect(child,group,depth+1);
        if(totalFiles>=MAX_DROP_FILES||visitedEntries>MAX_DROP_VISITED)break;
      }
    }catch{group.errors.push({error:'有文件无法读取'});}
  }
  for(const [i,entry] of entries.entries()){
    if(entry?.isDirectory){
      const group={name:entry.name.slice(0,80),files:[],errors:[]};
      await collect(entry,group,0);groups.push(group);
    }else if(original[i]&&totalFiles<MAX_DROP_FILES){loose.push(original[i]);totalFiles++;}
  }
  if(loose.length)groups.push({files:loose});
  return groups;
}

export function createTransfer(ctx){
  const {viewport,signal,camera,request,eventPoint,tell,run,active,mark,redraw}=ctx;
  let ticket=0,clip,pasting=false,tip,monitor,copying;
  function reset(){
    ++ticket;clip=copying=null;clearTimeout(monitor);tip=null;delete viewport.dataset.drop;
  }
  function clearCut(){
    if(!clip?.cut&&!copying?.cut)return false;
    reset();ctx.gallery.selection();return true;
  }
  function pending(id){return !!clip?.cut&&clip.refs.some(r=>r.placementId===id);}
  async function check(){
    const current=clip;
    if(!current||!active())return false;
    clearTimeout(monitor);
    try{
      const {sequence}=await request('clipboard',{sequenceOnly:true});
      if(clip!==current)return false;
      if(sequence!==current.sequence){reset();ctx.gallery.selection();return {changed:true,sequence,ticket};}
      return true;
    }catch(e){
      if(clip===current){reset();ctx.gallery.selection();}
      throw e;
    }finally{
      if(current===clip&&current.cut&&active()&&!ctx.suspended){
        clearTimeout(monitor);monitor=setTimeout(run(check),1100);
      }
    }
  }
  async function copy(cut=false){
    const s=ctx.scene;
    if(!s.selected.length||ctx.busy||pasting||copying)return;
    const refs=s.selected.map(id=>reference(s,getCard(s,id)));
    reset();const stamp=ticket,view=camera?{...camera.state}:null;copying={cut};
    ctx.gallery.selection();
    try{
      const {sequence}=await (copying.done=request('copy',{refs}));
      if(ticket!==stamp||ctx.scene!==s)return;
      if(!Number.isSafeInteger(sequence))throw Error('剪贴板未确认复制，原件已保留');
      clip={refs,sequence,cut,view};ctx.gallery.selection();
      if(cut&&active()&&!ctx.suspended)monitor=setTimeout(run(check),1100);
      tell(cut?'已剪切，粘贴后移动。Esc 可取消':'已复制 '+refs.length+' 件作品');
    }finally{if(ticket===stamp)copying=null;}
  }
  async function copyNumber(p){
    const label=cardAddress(ctx.scene,p);
    if(!label)throw Error('作品已移动，请重新选择');
    await clipboardWriter(ctx.api)(label);reset();ctx.gallery.selection();tell('已复制编号 '+label);
  }
  function target(point,element){
    const part=element?.closest?.('[data-surface]')?.dataset.surface;
    const container=element?.closest?.('[data-folder]')?.dataset.folder||
      getCard(ctx.scene,element?.closest?.('[data-placement]')?.dataset.placement)?.containerId;
    const aim=point?unproject(point,camera.state):ctx.middle();
    const group=container&&getGroup(ctx.scene,container);
    if(group)return {container,domain:group.domainId,at:{x:group.x,y:group.y}};
    if(part==='artist'||part==='artist-chat')return {domain:domainId,chat:part==='artist-chat',at:ctx.artist.firstSlot()};
    return {domain:domainId,at:{x:aim.x-86,y:aim.y-78}};
  }
  function finish(s,ids,t){
    if(!ids.length)return;
    s.selected=ids;mark();redraw();
    if(t.chat&&ids.length>1&&ids.length<=8)ctx.artist.attachImages(ids);
    else if(t.chat&&ids.length===1)ctx.artist.bind(reference(s,getCard(s,ids[0])),false);
    else if(active())viewport.focus({preventScroll:true});
  }
  function insert(s,items,errors,t){
    if(s!==ctx.scene||ctx.busy)return;
    // A drop on the artwork must preserve a folded conversation. A drop
    // explicitly targeting the chat still reveals it via bind() in finish().
    const ids=[],point=t.at;
    if(items.length)ctx.change(()=>{
      const existing=!t.directory&&items.length===1&&t.container&&getGroup(s,t.container);
      const group=existing||items.length>1||t.directory;
      for(const media of items){
        const p=addImage(s,media,group?point:slot(s,point,'',media),t.domain);
        ids.push(p.placementId);
      }
      if(existing){moveInto(s,existing,ids);fitContainer(s,existing);}
      else if(group)makeFolder(s,ids,t.directory||'图片容器 '+(s.folders.length+1));
    });
    finish(s,ids,t);
    if(errors?.length)tell('已导入 '+ids.length+' 张，'+errors.length+' 张未导入。'+errors[0].error);
    else if(!ids.length)tell('可拖入或粘贴 PNG、JPEG、WebP 图片');
  }
  async function paste(t){
    if(pasting||ctx.busy||!ctx.scene)return;
    pasting=true;
    const s=ctx.scene;
    let stamp=ticket,expectedSequence;
    try{
      // A rapid Ctrl+C, Ctrl+V can beat the native clipboard write. Wait for
      // that exact copy, without falling through to older clipboard contents.
      if(copying){
        try{await copying.done;}catch{return;}
        if(!clip||s!==ctx.scene||ctx.busy||ticket!==stamp||!active())return;
      }
      const current=clip;
      if(current){
        const result=await check();
        if(!result)return;
        if(result.changed){stamp=result.ticket;expectedSequence=result.sequence;}
      }
      if(s!==ctx.scene||ctx.busy||ticket!==stamp||!active())return;
      if(clip){
        const {cut,refs}=clip;
        const first=getCard(s,refs[0].placementId);
        const view=clip.view;
        if(!t&&!tip&&first&&s.selected.includes(first.placementId)&&view&&
            view.x===camera.state.x&&view.y===camera.state.y&&view.scale===camera.state.scale){
          t={at:{x:first.x,y:first.y},domain:first.domainId};
        }
        t??=target(tip?.point,tip?.node);
        if(refs.some(r=>!getCard(s,r.placementId)))throw Error('来源已变化，复制未生效');
        const ids=cut?await ctx.moveCut(clip,t,()=>clip===current&&ticket===stamp):
          ctx.change(()=>placeCopy(s,refs,t.at,false,t.domain));
        if(cut&&clip===current)reset();
        if(!ids?.length||ctx.scene!==s)return;
        finish(s,ids,t);
        if(!cut)await ctx.flush();
      }else{
        t??=target(tip?.point,tip?.node);
        const {items,errors}=await request('clipboard',{expectedSequence});
        if(ticket!==stamp||!active()||ctx.suspended)return;
        insert(s,items,errors,t);
      }
    }catch(e){clearCut();throw e;}finally{pasting=false;}
  }
  async function ingest(files,t){
    const s=ctx.scene;
    if(!s||ctx.busy)return;
    const items=[],errors=t.errors||[],names=droppedNames(ctx.api,files);
    for(const [i,f] of files.entries()){
      if(ctx.scene!==s||ctx.busy)return;
      try{
        if(f.size>64*1024*1024)throw Error('图片大于 64 MiB');
        const bytes=new Uint8Array(await f.arrayBuffer());
        if(ctx.scene!==s||ctx.busy)return;
        items.push(await request('import',{name:names[i],bytes,point:t.at,surfaceTarget:t.chat?'expert-input':t.domain?'expert-domain':'workspace-canvas'}));
      }catch(e){errors.push({error:e.message});}
    }
    insert(s,items,errors,t);
  }
  viewport.addEventListener('pointerdown',e=>{
    if(e.target.closest('.ws-artist'))tip={node:e.target,point:eventPoint(e)};
    else if(e.target.closest('[data-canvas-object],button,[data-canvas-input]'))tip=null;
    else tip={point:eventPoint(e),node:e.target};
  },{signal});
  viewport.addEventListener('dragover',e=>{
    if(!active()||ctx.viewer.visible)return;
    e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';
    viewport.dataset.drop=e.target.closest('[data-surface]')?.dataset.surface||'workspace';
  },{signal});
  viewport.addEventListener('dragleave',e=>{if(!viewport.contains(e.relatedTarget))delete viewport.dataset.drop;},{signal});
  viewport.addEventListener('drop',e=>{
    if(!active())return;
    e.preventDefault();e.stopPropagation();delete viewport.dataset.drop;
    if(ctx.viewer.visible||!ctx.scene)return;
    const s=ctx.scene,t=target(eventPoint(e),e.target);
    const incoming=imageDrops(e.dataTransfer);
    run(async()=>{
      for(const group of await incoming){
        if(ctx.scene!==s||ctx.busy||!active())return;
        await ingest(group.files,{...t,directory:group.name,errors:group.errors});
      }
    })();
  },{signal});
  // Editing text keeps native paste. An image pasted into the artist input becomes a single reference.
  viewport.addEventListener('paste',e=>{
    if(!active()||!e.target.closest('.ws-artist-text')||!e.clipboardData?.files.length)return;
    e.preventDefault();run(ingest)([...e.clipboardData.files],target(eventPoint(e),e.target));
  },{signal});
  async function drop(p){
    if(!active()||!ctx.scene||ctx.viewer.visible||p.projectId!==ctx.scene.projectId)return;
    if(!['workspace-canvas','expert-domain','expert-input'].includes(p.surfaceTarget))return;
    const domain=domainId;
    const files=Array.from(p.files||[]).map(f=>f?.bytes instanceof Uint8Array?new File([f.bytes],f.name):f).filter(f=>typeof f?.arrayBuffer==='function');
    const at=Number.isFinite(p.point?.x)&&Number.isFinite(p.point?.y)?p.point:domain?ctx.artist.firstSlot():ctx.middle();
    return ingest(files,{at,domain,chat:p.surfaceTarget==='expert-input'});
  }
  return {copy,copyNumber,check,clearCut,pending,paste,reset,drop,suspend(){clearTimeout(monitor);},cameraMoved(){tip=null;}};
}
