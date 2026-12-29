// This projection has no listeners, timers or persistence. A new implementation
// can render the currently displayed profile without remounting the window.
// A small normalized kernel restores fine detail after interpolation without
// touching the media bytes or reprocessing foreground text, panels and icons.
function detailFilters(doc){
 if(!doc?.createElementNS||!doc.body)return false;
 if(doc.getElementById('space-detail-still'))return true;
 const svg=(name,attributes)=>{
  const el=doc.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attributes))el.setAttribute(k,String(v));
  return el;
 };
 const container=svg('svg',{width:0,height:0,'aria-hidden':'true',focusable:'false'});
 container.style.cssText='position:absolute;pointer-events:none;overflow:hidden';
 for(const [kind,divisor] of [['still',14],['video',10]]){
  const filter=svg('filter',{id:'space-detail-'+kind,x:'0%',y:'0%',width:'100%',height:'100%','color-interpolation-filters':'sRGB'});
  filter.append(svg('feConvolveMatrix',{order:3,kernelMatrix:'0 -1 0 -1 '+(divisor+4)+' -1 0 -1 0',divisor,edgeMode:'duplicate',preserveAlpha:'true'}));
  container.append(filter);
 }
 doc.body.append(container);
 return true;
}

export function cssUrlValue(raw){
 const s=String(raw||'');
 if(/[\x00-\x1f\x7f]/.test(s))return '';
 const value=s.trim();
 if(!value)return '';
 return 'url("'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'")';
}

export function paintBackground(body,profile={}){
 body.style.setProperty('--user-ring-color',profile.userRingColor||'#e6e9f0');
 const bgUrl=cssUrlValue(profile.background);
 body.classList.toggle('has-space-background',!!bgUrl);
 if(bgUrl)body.style.setProperty('--space-background',bgUrl);else body.style.removeProperty('--space-background');
 paintChannels(body,profile.backgroundBlur,profile.backgroundOpacity,!!bgUrl);
 body.style.setProperty('--chat-blur',(profile.chatBlur??12)+'px');body.style.setProperty('--chat-veil',String(profile.chatOpacity??.18));
}

// Slider previews only touch the filter and mask. Never republish a base64
// image, update the chat theme or reconfigure video during a pointer move.
export function paintChannels(body,amount,mask,bg=body.classList.contains('has-space-background')){
 const blur=Math.max(0,Math.min(32,Number(amount)||0));
 // Only expand the crop to hide a real blur radius. At zero blur a 1280 x 720
 // window maps a 720p video 1:1, and the poster and film share the same crop.
 const sharp=bg&&!blur&&detailFilters(body.ownerDocument);
 body.style.setProperty('--space-blur',blur+'px');
 body.style.setProperty('--space-bleed',(-2*blur)+'px');
 const veil=Math.max(0,Math.min(1,Number(mask)||0));
 body.style.setProperty('--space-veil',String(veil));
 body.style.setProperty('--space-still-filter',blur?'blur('+blur+'px)':sharp?'url("#space-detail-still")':'none');
 body.style.setProperty('--space-video-filter',sharp?'url("#space-detail-video")':'none');
 body.style.setProperty('--space-film-blur',blur?'blur('+blur+'px)':'none');
}
