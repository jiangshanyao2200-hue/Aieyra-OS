// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: state; profileMedia; fillRange; avatarPreviews; setupProfileMedia
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/profile-media.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 个人页的头像与背景：选择 → 裁切 → 预览。保存由 companion 统一提交（profileMedia() 合并进个人资料）。
import {cropImage} from '../../../../../中枢/UI/image-crop.mjs';
import {bindTidyRange} from './tidy-range.mjs';
import {pickTheme} from './theme-library.mjs';
import {mediaMenu,rotationControl} from './media-options.mjs';
import {cssUrlValue} from './background.mjs';

const state={avatar:'',eyraAvatar:'',userRingColor:'#e6e9f0',eyraRingColor:'#e6e9f0',background:'',backgroundBlur:0,backgroundOpacity:0,chatBlur:12,chatOpacity:.18,mediaRotation:{}};
export function profileMedia(){return structuredClone(state);}

// 滑动条已走过的部分用 --fill 着色（settings.css）。
export function fillRange(input){
 const min=Number(input.min||0),max=Number(input.max||100),value=Number(input.value);
 input.style.setProperty('--fill',(max>min?(value-min)/(max-min)*100:0).toFixed(1)+'%');
}

// AI-NODE: settings.profile | 设置个人资料及头像 | #profile-tab | appearance.crop
export function setupProfileMedia(api,check,{notice,changed=()=>{}}){
 const $=id=>document.getElementById(id);
 const cards=[['avatar','avatar-user','display-name','你'],['eyraAvatar','avatar-eyra','eyra-display-name','Eyra']];
 const palettes=[['user-ring-colors','userRingColor'],['eyra-ring-colors','eyraRingColor']];
 const rotations=[],menus=[],ranges=new Map();
 const generations={avatar:0,eyraAvatar:0,background:0},pending={avatar:0,eyraAvatar:0,background:0};
 const begin=key=>{pending[key]++;const stamp=++generations[key];paint();return stamp;};
 const finish=key=>{pending[key]--;paint();};
 function paint(){
  for(const [key,id,nameId,fallback] of cards){
   const src=state[key],img=$(id+'-img'),card=$(id).closest('.profile-card');
   if(src){if(img.getAttribute('src')!==src)img.src=src;}else if(img.hasAttribute('src'))img.removeAttribute('src');
   img.hidden=!src;card.dataset.empty=String(!src);
   $(id+'-initial').textContent=key==='eyraAvatar'?'':[...(($(nameId).value||'').trim()||fallback)][0].toUpperCase();
   if(key==='avatar')$(id).style.setProperty('--identity-color',state.userRingColor);
   else $(id).style.setProperty('--eyra-inner-color',state.eyraRingColor);
  }
  for(const [id,field] of palettes){
   for(const button of $(id)?.children||[])button.setAttribute('aria-pressed',String(button.dataset.color===state[field]));
  }
  const preview=$('background-preview');
  const bgUrl=cssUrlValue(state.background);
  preview.dataset.empty=String(!bgUrl);
  preview.style.setProperty('--bg-image',bgUrl||'none');
  // 预览约为窗口的三分之一大小，模糊按比例缩小，观感与首页一致。
  preview.style.setProperty('--bg-blur',(state.backgroundBlur/3).toFixed(1)+'px');
  preview.style.setProperty('--bg-veil',String(state.backgroundOpacity));
  preview.style.setProperty('--bg-chat-blur',(state.chatBlur/3)+'px');preview.style.setProperty('--bg-chat-veil',String(state.chatOpacity));
  for(const [id,key,scale]of [['background-blur','backgroundBlur',1],['background-opacity','backgroundOpacity',100],['chat-blur','chatBlur',1],['chat-opacity','chatOpacity',100]]){if(!$(id))continue;$(id).value=String(Number((state[key]*scale).toFixed(2)));ranges.get(id)?.paint?.();fillRange($(id));}
  const source=state.mediaRotation.background?.mode||(state.background?'custom':'off');
  for(const [action,mode] of [['choose','theme'],['custom','custom'],['random','random']]){
   $('background-'+action).setAttribute('aria-pressed',String(mode===source));
  }
  $('background-random-time').hidden=source!=='random';
  $('background-clear').disabled=!state.background&&source!=='random'&&!pending.background;
  $('background-random').setAttribute('aria-busy',String(pending.background>0));
  for(const [key,id]of cards)$(id+'-source')?.setAttribute('aria-busy',String(pending[key]>0));
  for(const control of [...rotations,...menus])control.paint?.();
 }
 const update=patch=>{Object.assign(state,patch);paint();changed();};
 const setMedia=(key,value,rotation)=>update({[key]:value,mediaRotation:{...state.mediaRotation,[key]:rotation}});
 const resetMedia=(key,mode='off',value='')=>{generations[key]++;setMedia(key,value,{mode,intervalSeconds:state.mediaRotation[key]?.intervalSeconds||900,nextAt:0,id:'',digest:''});};
 const fromTheme=async key=>{const stamp=begin(key);try{const chosen=await pickTheme(api,{target:key});if(stamp===generations[key]&&chosen)setMedia(key,chosen.value,chosen.rotation);}finally{finish(key);}};
 const randomize=async (key,seconds)=>{const stamp=begin(key);try{const chosen=check(await api.themeLibrary({action:'prepare',target:key,mode:'random',intervalSeconds:seconds||state.mediaRotation[key]?.intervalSeconds||900,exclude_id:state.mediaRotation[key]?.id}));if(stamp===generations[key])setMedia(key,chosen.value,chosen.rotation);}catch(error){if(stamp===generations[key])throw error;}finally{finish(key);}};
 const addRotation=(key,host)=>rotations.push(rotationControl(host,{value:()=>state.mediaRotation[key],change:seconds=>{
  const pref=state.mediaRotation[key]||{mode:state[key]?'custom':'off'};
  update({mediaRotation:{...state.mediaRotation,[key]:{...pref,intervalSeconds:seconds,nextAt:pref.mode==='random'?Date.now()+seconds*1000:0}}});
 }}));
 async function pick(key){
  const stamp=begin(key);
  try{
   const background=key==='background',result=check(await (background?api.chooseBackground():api.chooseAvatar()));
   if(result.cancelled||stamp!==generations[key])return;
   // AI-CHAIN: settings.profile -> ui.crop | cropImage | appearance | appearance.crop
   const stillCurrent=()=>stamp===generations[key];
   const cropped=background
    ?await cropImage(result.background,{title:'裁切背景',frame:[480,300],output:[1920,1200],type:'image/jpeg',quality:.89,current:stillCurrent})
    :await cropImage(result.avatar,{title:'调整你的选择',frame:[320,320],round:true,output:[160,160],current:stillCurrent});
   if(cropped&&stamp===generations[key])resetMedia(key,'custom',cropped);
  }catch(error){if(stamp===generations[key])notice(error.message,true);}finally{finish(key);}
 }
 for(const [key,id,nameId] of cards){
  if($(id+'-source'))menus.push(mediaMenu($(id+'-source'),{value:()=>state.mediaRotation[key]||{mode:state[key]?'custom':'off'},theme:()=>fromTheme(key),random:seconds=>randomize(key,seconds),custom:()=>pick(key),remove:()=>resetMedia(key),error:text=>notice(text,true)}));
  $(nameId).addEventListener('input',paint);
  // 名字回车保存。
  $(nameId).addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();$(nameId).blur();$('save-profile').click();}});
 }
 $('background-choose').onclick=()=>fromTheme('background').catch(e=>notice(e.message,true));
 $('background-random').onclick=()=>randomize('background').catch(e=>notice(e.message,true));
 $('background-custom').onclick=()=>pick('background');
 $('background-clear').onclick=()=>resetMedia('background');
 addRotation('background',$('background-random-time'));
 for(const [id,key,scale,recommended]of [['background-blur','backgroundBlur',1,0],['background-opacity','backgroundOpacity',100,0],['chat-blur','chatBlur',1,12],['chat-opacity','chatOpacity',100,18]]){
  const input=$(id);if(!input)continue;
  // AI-CHAIN: settings.profile -> lib.range | 绑定媒体参数滑条
  ranges.set(id,bindTidyRange(input,{value:recommended,unit:scale===100?'%':'px'}));
  input.oninput=()=>update({[key]:Number((Number(input.value)/scale).toFixed(scale===100?4:2))});
 }
 return {setPalette(palette){
  for(const [id,field] of palettes){
   const host=$(id);if(!host)continue;
   host.replaceChildren();
   for(const {name,color} of (palette||[]).slice(0,5)){
    const button=document.createElement('button');
    button.type='button';button.dataset.color=color;button.title=name;
    button.style.setProperty('--swatch',color);
    button.setAttribute('aria-label',name);
    button.onclick=()=>update({[field]:color});
    host.append(button);
   }
  }
  paint();
 },load(profile){
  for(const key of Object.keys(generations))generations[key]++;
  Object.assign(state,{avatar:profile.avatar||'',eyraAvatar:profile.eyraAvatar||'',userRingColor:profile.userRingColor||'#e6e9f0',eyraRingColor:profile.eyraRingColor||'#e6e9f0',background:profile.background||'',backgroundBlur:profile.backgroundBlur??0,backgroundOpacity:profile.backgroundOpacity??0,chatBlur:profile.chatBlur??12,chatOpacity:profile.chatOpacity??.18,mediaRotation:structuredClone(profile.mediaRotation||{})});
  paint();
 },rebase(previous,next){for(const [,field]of palettes)if(state[field]===(previous[field]||'#e6e9f0'))state[field]=next[field]||'#e6e9f0';for(const key of ['avatar','eyraAvatar','background'])if(state[key]===(previous[key]||'')&&JSON.stringify(state.mediaRotation[key])===JSON.stringify(previous.mediaRotation?.[key])){state[key]=next[key]||'';if(next.mediaRotation?.[key])state.mediaRotation[key]=structuredClone(next.mediaRotation[key]);else delete state.mediaRotation[key];}for(const [key,fallback]of [['backgroundBlur',0],['backgroundOpacity',0],['chatBlur',12],['chatOpacity',.18]])if(state[key]===(previous[key]??fallback))state[key]=next[key]??fallback;paint();},close(){for(const key of Object.keys(generations))generations[key]++;for(const menu of menus)menu.close();for(const control of rotations)control.close();for(const range of ranges.values())range?.close?.();}};
}
