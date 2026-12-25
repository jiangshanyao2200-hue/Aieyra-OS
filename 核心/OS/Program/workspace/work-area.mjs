// AI-CHAIN: workspace.artist -> lib.domain | Image and container magnification share world units.
// Legacy geometry helpers are pure and serve compatibility tests only.
import {cardSize,domainId,reservations} from './scene.mjs';

// Reopening a copy next to the source should keep both reachable beside the
// chat panel. A distant sibling is not a reason to zoom out to a tiny speck.
export function copyFrame(s,copy,lens,{width,height,scale}){
  if(!copy.from)return null;
  const rect=p=>{
    const f=p.containerId&&s.folders.find(item=>item.containerId===p.containerId);
    const d=f?lens.memberOffset(p,f):{x:0,y:0},k=lens.scale(p),b=cardSize(s,p);
    const x=p.x+d.x,y=p.y+d.y;
    return {x,y,right:x+b.width*k,bottom:y+b.height*k};
  };
  const a=rect(copy);
  let best;
  for(const p of s.placements){
    if(p===copy||p.artifactId!==copy.artifactId||p.domainId!==copy.domainId)continue;
    const b=rect(p),x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
    const w=Math.max(a.right,b.right)-x,h=Math.max(a.bottom,b.bottom)-y;
    const fit=Math.min(width/w,height/h);
    if(best&&fit<=best.fit)continue;
    // The full reader can leave less than two card widths at the side.
    // Keep a nearby pair together while both images are still usable.
    // Never frame a remote sibling or go below the camera's minimum.
    if(fit<.65){
      const shortEdge=Math.min(a.right-a.x,a.bottom-a.y,b.right-b.x,b.bottom-b.y);
      if(fit<.25||shortEdge*fit<40||w>4*Math.max(a.right-a.x,b.right-b.x)||
         h>4*Math.max(a.bottom-a.y,b.bottom-b.y))continue;
    }
    best={x:x+w/2,y:y+h/2,fit,scale:Math.min(fit,Math.min(1.5,Math.max(.65,scale)))};
  }
  return best||null;
}

const defaultSize={width:631,height:457};
// Preserve Chromium's layout precision. Rounding to one world unit makes a
// corner jump by four screen pixels at the highest supported zoom.
const aligned=value=>Math.round(value*64)/64;
const extent=(value,min)=>Number.isFinite(value)?Math.min(64000,Math.max(min,aligned(value))):min;
export function areaSize(width,height,previous){
  const size={width:extent(width,340),height:extent(height,306)};
  // A manual resize anchors the opposite corner. Keep the two orientations
  // separate and accept old scenes whose size only contains width/height.
  for(const key of ['insetX','insetY']){
    const n=previous?.[key];
    if(Number.isFinite(n)&&n>0&&n<=64000)size[key]=Math.round(n);
  }
  return size;
}
const stackedLayout=view=>view.width<580||view.width<870&&view.height>view.width*.78;
const compactWidth=view=>Math.max(364,Math.floor((view.width-32)/.78-64));
export function workBounds(scene,view){
  const {expert:e,placements,folders}=scene;
  const x=e.x+112,y=e.y-38;
  const stacked=view&&stackedLayout(view);
  // The initial projection uses the available desktop. A resize by the
  // user is stored in world units and wins over these preferred dimensions.
  let width=stacked?Math.min(defaultSize.width,compactWidth(view)):defaultSize.width;
  let height=defaultSize.height;
  if(view&&!stacked){
    width+=Math.round(Math.max(0,view.width-1180)*.49);
    height+=Math.round(Math.max(0,view.height-665)*.74);
  }
  const manual=e.size&&areaSize(e.size.width,e.size.height,e.size);
  const baseWidth=manual?.width??width,baseHeight=manual?.height??height;
  let overflow=false,requiredW=0,requiredH=0;
  for(const p of [...placements,...folders,...reservations(scene)]){
    if(p.domainId!==domainId||p.containerId&&p.artifactId)continue;
    const size=cardSize(scene,p);
    const right=p.x-x+size.width,bottom=p.y-y+size.height;
    if(p.x<x||p.y<y)overflow=true;
    requiredW=Math.max(requiredW,right+16);requiredH=Math.max(requiredH,bottom+18);
  }
  // Manual dimensions are the preferred minimum. Images still own their space.
  return {x,y,...manual,width:Math.max(baseWidth,requiredW),height:Math.max(baseHeight,requiredH),
    ...(requiredW>baseWidth?{baseWidth}:{}),...(requiredH>baseHeight?{baseHeight}:{}),overflow};
}

// Only the presentation changes on a narrow viewport. The persisted artboard,
// drop positions and all existing placement coordinates stay in world units.
// Keep the outside edges fixed while the divider moves. Portrait and
// landscape retain independent split positions. Only the explicit split
// displaces artwork on screen, never in saved project/reference coordinates.
export function studioFrame(rect,view,prefs={}){
  const stacked=stackedLayout(view);
  const min=stacked?250:274;
  const stripe=stacked?'insetY':'insetX';
  const limit=Math.max(min,Math.floor((stacked?view.height-98:view.width-48)/.62));
  const fraction=stacked?318/(457+318):364/(631+364);
  // A long collection grows only its drawing plane, without pushing the
  // composer down thousands of pixels or shifting the user's conversation.
  const preferred=(stacked?rect.baseHeight??rect.height:rect.baseWidth??rect.width)*fraction/(1-fraction);
  const base=Math.round(Math.max(min,Math.min(limit,stacked?480:740,preferred)));
  const leading=rect[stripe]||base;
  const width=rect.width+(stacked?0:leading),height=rect.height+(stacked?leading:0);
  const extent=stacked?height:width;
  const max=Math.max(min,Math.min(limit,extent-(stacked?226:320)));
  const raw=stacked?prefs.chatHeight:prefs.chatWidth;
  const ratio=stacked?prefs.splitY:prefs.splitX;
  const proportional=Number.isFinite(ratio)&&ratio>0&&ratio<1;
  const desired=proportional?extent*ratio:Number.isFinite(raw)?raw:rect[stripe]?extent*fraction:base;
  const chat=aligned(Math.min(max,Math.max(min,desired)));
  const chatWidth=stacked?Math.min(width,Math.max(364,Math.floor((view.width-48)/.62))):chat;
  // In landscape the composer follows the bottom edge through every resize.
  // Only the initial camera fit depends on the current viewport height.
  const chatHeight=stacked?chat:Math.min(height,rect.baseHeight??height);
  const x=rect.x-(stacked?0:leading),y=rect.y-(stacked?leading:0);
  const dx=stacked||prefs.chatFolded?0:chat,dy=stacked&&!prefs.chatFolded?chat:0;
  const offset=stacked?{x:0,y:chat-leading}:{x:chat-leading,y:0};
  // The corner crosses the centre of the halo, so only its lower-right
  // quadrant occupies the conversation. Include the 8px hit padding in fit.
  const diameter=Math.round(Math.max(100,Math.min(178,chatWidth*.44,chatHeight*.38)));
  const head=Math.round(diameter*.5)+6;
  const portrait={diameter,head,left:diameter/2+8,top:diameter/2+8};
  return {...rect,x,y,width,height,stacked,chat,chatWidth,chatHeight,leading,min,max,offset,portrait,
    panel:{...rect,x:x+dx,y:y+dy,width:width-dx,height:height-dy}};
}
// A local view never enters the scene, its undo history or a reference.
// Region and artwork are siblings, projected from the same upper-left pivot.
export function artworkPoint(point,frame,scale=1){
  return {x:frame.x+(point.x-frame.x)/scale-frame.offset.x,
    y:frame.y+(point.y-frame.y)/scale-frame.offset.y};
}
export function artworkOffset(point,frame,scale){
  return {x:frame.offset.x+(point.x+frame.offset.x-frame.x)*(scale-1),
    y:frame.offset.y+(point.y+frame.offset.y-frame.y)*(scale-1)};
}
export function createWorkspaceLens(){
  let region=1,images=new WeakMap(),groups=new Map();
  const limit=value=>Math.abs(value-1)<1e-8?1:Math.min(2.3,Math.max(.55,value));
  return {
    get region(){return region;},
    local:p=>p.artifactId?(images.get(p)||1):(groups.get(p.containerId)||1),
    scale:p=>(p.domainId?region:1)*(images.get(p)||1)*(groups.get(p.containerId)||1),
    memberOffset(p,f){
      const k=((groups.get(f.containerId)||1)-1)*(f.domainId?region:1);
      return {x:(p.x-f.x)*k,y:(p.y-f.y)*k};
    },
    zoom(p,factor){
      if(p?.containerId&&!p.artifactId)groups.set(p.containerId,limit((groups.get(p.containerId)||1)*factor));
      else if(p)images.set(p,limit((images.get(p)||1)*factor));
      else region=limit(region*factor);
    },
    reset(){region=1;images=new WeakMap();groups.clear();}
  };
}

export function resizeArea(start,frame,dx,dy){
  const key=frame.stacked?'insetY':'insetX';
  return areaSize(start.width+dx,start.height+dy,{...start,[key]:frame.leading});
}
// Compensate the origin by the actual, clamped size change. The frozen
// leading inset belongs to the region, independent of the current divider.
export function resizeFromEdge(start,frame,edge,dx,dy){
  const west=edge.includes('w'),north=edge.includes('n');
  const size=resizeArea(start,frame,west?-dx:edge.includes('e')?dx:0,north?-dy:edge.includes('s')?dy:0);
  const x=west?start.width-size.width:0,y=north?start.height-size.height:0;
  return {size,x,y};
}
// A project from before the ratio splitter may store an absolute size.
// Convert it only when that orientation is explicitly resized.
export function resizePreference(frame,prefs){
  const axis=frame.stacked?'splitY':'splitX';
  const previous=frame.stacked?prefs.chatHeight:prefs.chatWidth;
  if(!Number.isFinite(previous)||prefs[axis]>0&&prefs[axis]<1)return {};
  return {[axis]:frame.chat/(frame.stacked?frame.height:frame.width)};
}
export function studioView(frame,view){
  const width=Math.max(1,view.width-32),height=Math.max(1,view.height-66);
  const {left:gutter,top:rise}=frame.portrait;
  const centerX=k=>16+gutter*k+Math.max(0,(width-(frame.width+gutter)*k)/2);
  // At high artwork counts, prioritise a readable conversation. Fit all is
  // available separately and never changes the artist's saved size.
  const minimum=frame.stacked ? .78 : .66;
  const scale=Math.max(.25,Math.min(1,Math.max(minimum,Math.min(width/(frame.width+gutter),height/(frame.height+rise))),
    width/(frame.chatWidth+gutter),height/(frame.chatHeight+rise)));
  let left=centerX(scale),top=10+rise*scale+Math.max(0,(height-(frame.height+rise)*scale)/2);
  // Even at minimum zoom a very tall project can exceed the viewport.
  // Home prioritises the input row. Panning still reaches the top.
  top=Math.min(top,view.height-56-frame.chatHeight*scale);
  // Native portrait hit boxes include the transparent padding. Keep the
  // composer, split and corner controls reachable at the initial framing.
  const a=view.portrait;
  if(a&&left<a.x+a.width&&left+frame.width*scale>a.x&&top<a.y+a.height&&top+frame.height*scale>a.y){
    const bottom=a.y-9,right=a.x+a.width+9;
    if(bottom>=(frame.height+rise)*scale+8)top=bottom-frame.height*scale;
    else if(view.width-right>=frame.width*scale+8)left=right;
    else if(a.y>=view.height/2&&!frame.stacked&&bottom>0){
      const fit=Math.min(scale,(bottom-8)/(frame.chatHeight+rise));
      if(fit>=.65)return {x:centerX(fit)-frame.x*fit,y:8+(rise-frame.y)*fit,scale:fit};
      top=8+rise*scale;
    }
  }
  return {x:left-frame.x*scale,y:top-frame.y*scale,scale};
}

// Only the title strip and leading gutter are reserved. Autosizing,
// divider motion and chat visibility never rewrite image coordinates.
export function artworkOrigin(scene,point){
  const {x,y}=scene.expert;
  return {x:Math.max(point.x,x+112+18),y:Math.max(point.y,y-38+51)};
}
