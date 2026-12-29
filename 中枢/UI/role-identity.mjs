// <AI-CHAIN v1>
// Owner: 中枢/UI
// Impact: node 中枢/AIDEBUG/hub.mjs impact ui.halo
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {mountHaloInstrument,paintHaloState} from '../../核心/OS/Halo/official/instrument.mjs';
import {effect} from '../../核心/OS/Halo/official/effects.mjs';
export {EFFECTS as RING_CHOICES} from '../../核心/OS/Halo/official/effects.mjs';
// project 是 Vaya，execution 是助理 Cota。
// 联系人未选择头像时使用姓名首字。
export const ROLE_DEFAULTS={matrix:{name:'Eyra',ring:'pulse',glyph:''},project:{name:'Vaya',ring:'orbit',glyph:''},execution:{name:'Cota',ring:'wave',glyph:''},subconscious:{name:'潜意识',ring:'pulse',glyph:''}};
// 旧版默认名（莹、Nova）存进过个人资料；它们不是用户起的名字，按新默认显示。
const LEGACY_NAMES={project:'莹',execution:'Nova'};
// Task snapshots reuse the matrix renderer; their identity belongs to the
// selected instance, never to the user's saved Eyra profile.
export function taskViewProfile(profile={},snapshot,{history=false}={}){
 const id=snapshot?.session_id;
 if(!history&&id&&id===snapshot.root_id&&snapshot.identity?.phase==='active'&&snapshot.identity.name)return {...profile,eyraName:snapshot.identity.name+' · Eyra'};
 if(!id||!snapshot.root_id||id===snapshot.root_id)return profile;
 const task=snapshot.tasks?.find(t=>t.id===id);
 if(!task||task.primary||task.independent)return profile;
 return {...profile,eyraName:task.title||'Agent',eyraAvatar:'',roles:{...profile.roles,matrix:{ring:'pulse'}}};
}
export function roleIdentity(profile={},role='matrix'){
 const saved=profile.roles?.[role]||{},base=ROLE_DEFAULTS[role]||{name:role,ring:'pulse',glyph:''};
 const named=saved.name&&saved.name!==LEGACY_NAMES[role]?saved.name:'';
 return {role,name:role==='matrix'?profile.eyraName||base.name:named||base.name,avatar:role==='matrix'?profile.eyraAvatar||'':saved.avatar||'',innerColor:role==='matrix'?profile.eyraRingColor||'':'',ring:effect(saved.ring,base.ring),glyph:base.glyph};
}
export const CONTACT_EFFECT_FIELDS=Object.freeze([
 {key:'status_animation',attr:'statusAnimation',label:'状态',options:[['','跟随外观'],['fade','微光淡换'],['slide','垂落换轨'],['settle','弹性回弹'],['reveal','快门扫切'],['pivot','立体翻转'],['none','即时显示']]},
 {key:'thinking_animation',attr:'thoughtAnimation',label:'思考',options:[['','跟随外观'],['flow','光雾涌现'],['fade','逐字解码'],['register','弹道落位'],['unfold','折光展幕'],['reveal','激光扫绘'],['none','即时显示']]},
 {key:'spread_animation',attr:'spreadAnimation',label:'扩散',options:[['','跟随外观'],['ripple','澄澈涟漪'],['echo','双重回声'],['tide','静谧潮汐'],['step','阶跃光环'],['ellipse','星轨椭圆'],['none','静止']]},
 {key:'work_animation',attr:'workAnimation',label:'工作',options:[['','跟随外观'],['signal','脉冲律动'],['scan','雷达扫描'],['index','机械步进'],['pivot','双轴摆律'],['press','高能敲击'],['still','定格']]},
 {key:'name_animation',attr:'nameAnimation',label:'名字特效',options:[['','跟随外观'],['trace','赛博故障'],['relay','乱码解码'],['hinge','扫描切线'],['stride','棱镜色散'],['press','金属蚀刻'],['none','纯静无特效']]},
 {key:'inner_animation',attr:'innerAnimation',label:'内圈',options:[['','跟随外观'],['pulse','静谧脉冲'],['orbit','星轨流转'],['wave','呼吸波澜'],['spark','星点闪烁'],['vernier','精密游标'],['still','静默定环']]},
]);
const ALLOWED_EFFECT_VALUES=Object.fromEntries(CONTACT_EFFECT_FIELDS.map(f=>[f.key,new Set(f.options.map(([id])=>id).filter(Boolean))]));
export function normalizeContactEffects(raw,ring=''){
 const out={},src=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 for(const {key} of CONTACT_EFFECT_FIELDS){
  const v=typeof src[key]==='string'?src[key].trim():'';
  if(v&&ALLOWED_EFFECT_VALUES[key].has(v))out[key]=v;
 }
 if(!out.inner_animation&&typeof ring==='string'&&ALLOWED_EFFECT_VALUES.inner_animation.has(ring))out.inner_animation=ring;
 return out;
}
export function applyContactEffects(node,effects){
 if(!node?.dataset)return;
 const normalized=normalizeContactEffects(effects);
 for(const {key,attr} of CONTACT_EFFECT_FIELDS){
  const next=normalized[key];
  if(next){if(node.dataset[attr]!==next)node.dataset[attr]=next;}
  else if(attr in node.dataset)delete node.dataset[attr];
 }
}
export function contactIdentity(contact,avatar='',profile={}){
 const effects=contact?.builtin?{}:normalizeContactEffects(contact?.effects,contact?.ring);
 const inner=effects.inner_animation||null;
 return {role:contact?.role||'conversation',name:contact?.name||'智能体',ring:inner||roleIdentity(profile).ring,inner,effects,avatar,glyph:''};
}
// AI-NODE: ui.halo | 共用头像光圈 | .role-ring | appearance.halo, appearance.reduced, reading.portrait
// AI-CHAIN: ui.halo -> halo.instrument | mountHaloInstrument | appearance | appearance.halo, appearance.reduced
export function createRoleRing(identity,{doc=document,state='idle',toolEffect='generic',recent=null,live=false,interactive=false,history=false}={}){
 const node=doc.createElement(interactive?'button':'span');node.className='role-ring';if(interactive)node.type='button';
 paintRoleRing(node,identity,state,doc,{toolEffect,recent,live,history});return node;
}
export function createEmptyChatIdentity(doc=document){
 const node=doc.createElement('div'),name=doc.createElement('strong');
 const ring=createRoleRing({role:'conversation',name:'',ring:'orbit'},{doc});
 node.className='program-empty-identity';name.className='chat-name';node.hidden=true;node.append(ring,name);
 return {node,update(identity,state='idle',options){
  const hide=!identity;if(node.hidden!==hide)node.hidden=hide;
  if(identity){if(name.textContent!==identity.name)name.textContent=identity.name;paintRoleRing(ring,identity,state,doc,options);}
 }};
}
// An avatar may be an inline image. Never duplicate its URL in public
// comparison attributes on thousands of history rows.
const portraits=new WeakMap();
const MAX_AVATAR_SOURCE_LENGTH=4*1024*1024;
export function safeAvatarSource(raw){
 if(typeof raw!=='string')return '';
 const value=raw.trim();
 if(!value||value.length>MAX_AVATAR_SOURCE_LENGTH||/[\x00-\x1f\x7f]/.test(value))return '';
 if(/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(value))return value;
 // Disallow file://, blob:, network schemes, UNC/backslash, protocol-relative,
 // query/hash smuggling, absolute paths, and parent-directory traversal.
 if(/^[a-z][a-z0-9+.-]*:/i.test(value)||value.startsWith('/')||value.startsWith('//')||/[\\?#]/.test(value))return '';
 const rel=value.startsWith('./')?value.slice(2):value;
 if(/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(rel)&&!rel.split('/').some(seg=>seg==='.'||seg==='..'))return value;
 return '';
}
const setData=(node,key,value)=>{if(value){if(node.dataset[key]!==value)node.dataset[key]=value;}else if(key in node.dataset)delete node.dataset[key];};
export function paintRoleRing(node,identity={},state='idle',doc=document,{toolEffect='generic',live=false,recent=null,history=false,now}={}){
 identity=identity||{};
 mountHaloInstrument(node,history&&!live&&state==='idle');
 const innerColor=identity.innerColor||'';
 if(node.style.getPropertyValue('--eyra-inner-color')!==innerColor)node.style.setProperty('--eyra-inner-color',innerColor);
 setData(node,'role',identity.role||'conversation');
 setData(node,'ringEffect',identity.ring||'pulse');
 setData(node,'haloLive',String(live||state!=='idle'));
 // 未设置自定义动效时不写属性，沿用外观层传到当前窗口的主题变量。
 const effects=normalizeContactEffects(identity.effects,identity.inner||'');
 for(const [key,attr] of [['inner_animation','innerAnimation'],['spread_animation','spreadAnimation'],['work_animation','workAnimation']]){
  setData(node,attr,effects[key]||'');
 }
 const reduced=!!(doc?.hidden||doc?.body?.dataset?.visible==='false'||doc?.body?.classList?.contains?.('reduce-motion')||doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
 const visual=paintHaloState(node,state,toolEffect,{recent,reduced,...(now!==undefined?{now}:{})});
 const label=[identity.name,visual.title].filter(Boolean).join('，');
 if(node.getAttribute('aria-label')!==label)node.setAttribute('aria-label',label);
 const glyph=identity.glyph||Array.from(identity.name||'')[0]||'·';
 const source=safeAvatarSource(identity.avatar||''),previous=portraits.get(node);
 if(!previous||previous.source!==source||previous.glyph!==glyph||previous.face.parentNode!==node){
  node.querySelector(':scope > .role-face')?.remove();
  const face=doc.createElement(source?'img':'span');face.className='role-face';
  if(source){
   face.src=source;face.alt='';
   face.onerror=()=>{
    if(portraits.get(node)?.face!==face)return;
    const fallback=doc.createElement('span');fallback.className='role-face';fallback.textContent=glyph;
    face.replaceWith(fallback);portraits.set(node,{source,glyph,face:fallback});
   };
  }else face.textContent=glyph;
  node.append(face);portraits.set(node,{source,glyph,face});
 }
}
