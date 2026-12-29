// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; createChatLayerPreferences
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/chat-layer-preferences.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {atomicWriteJson,inspectJson}=require('./json-storage.cjs');
function materialValues(value){
 const clean={};
 for(const [key,max] of [['blur',32],['veil',1]]){
  if(Number.isFinite(value?.[key])&&value[key]>=0&&value[key]<=max)clean[key]=value[key];
 }
 return clean;
}
function assertOrdinaryAncestors(target){
 if(typeof target!=='string'||!target||/[\x00-\x1f\x7f]/.test(target)||/^[\\/]{2}/.test(target))throw Error('对话显示偏好路径无效');
 const parts=[];
 for(let cur=path.resolve(target);;cur=path.dirname(cur)){
  parts.push(cur);
  if(path.dirname(cur)===cur)break;
 }
 for(let i=parts.length-1;i>=0;i--){
  let st;
  try{st=fs.lstatSync(parts[i]);}catch(e){if(e.code==='ENOENT')break;throw e;}
  if(st.isSymbolicLink())throw Error('对话显示偏好路径不能经过链接');
 }
}
// Chromium profiles are per launch. Keep only UI choices in the stable,
// profile-owned runtime directory, using the shared atomic JSON writer.
function createChatLayerPreferences(file){
 const programChoices=new Map();
 return {call(p={}){
  if(!p||typeof p!=='object'||typeof p.key!=='string')throw Error('对话显示偏好无效');
  const material=/^material:(?:home|program:[a-z][a-z0-9_-]{0,63}|contact:[a-zA-Z0-9_-]{1,128})$/.test(p.key);
  if(material){
   if(Object.keys(p).some(k=>!['key','channel','value','legacy'].includes(k))||
      (p.channel!==undefined||p.value!==undefined)&&(!['blur','veil'].includes(p.channel)||
        p.value!==null&&!Object.hasOwn(materialValues({[p.channel]:p.value}),p.channel)))throw Error('聊天外观设置无效');
  }
  const validWidth=n=>Number.isSafeInteger(n)&&n>=1&&n<=32768;
  if(p.sidebarWidth!==undefined&&(!String(p.key).startsWith('program:')||p.sidebarWidth!==null&&!validWidth(p.sidebarWidth)))throw Error('对话侧栏宽度无效');
  const validPosition=v=>v&&typeof v==='object'&&Object.keys(v).length===2&&['x','y'].every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1);
  if(!material&&(!/^(?:home|coding|program:[a-z][a-z0-9-]*):[a-zA-Z0-9_-]{1,128}$/.test(p.key)||p.open!==undefined&&typeof p.open!=='boolean'||p.position!==undefined&&!validPosition(p.position)))throw Error('对话显示偏好无效');
  // A launch starts every program folded. Within this launch, switching pages
  // or docking the same session retains the user's explicit choice.
  const program=!p.key.startsWith('home:');
  if(program&&p.open!==undefined)programChoices.set(p.key,p.open);
  assertOrdinaryAncestors(file);
  let entries=Object.create(null);
  const inspected=inspectJson(file);
  if(inspected.status!=='missing'){
   if(inspected.status!=='valid'||inspected.value?.version!==1||!inspected.value.entries||Array.isArray(inspected.value.entries)||typeof inspected.value.entries!=='object')throw Error('对话显示偏好暂不可读');
   for(const [k,v] of Object.entries(inspected.value.entries)){
    if(k!=='__proto__'&&k!=='constructor'&&k!=='prototype')entries[k]=v;
   }
  }
  // Agent material is shared across its sessions, independent of the folded
  // position and program wallpaper. Merge just one slider at commit time.
  const legacy=material&&!Object.hasOwn(entries,p.key)&&p.key.startsWith('material:program:')?materialValues(p.legacy):{};
  const saveMaterial=material&&(p.channel!==undefined||Object.keys(legacy).length>0);
  if(saveMaterial||!program&&p.open!==undefined||p.position!==undefined||p.sidebarWidth!==undefined){
   const row=entries[p.key]={...legacy,...entries[p.key],...(!program&&p.open!==undefined?{open:p.open}:{}),...(p.position?{position:{...p.position}}:{}),at:Date.now()};
   if(saveMaterial&&p.channel){
    if(p.value===null)delete row[p.channel];else row[p.channel]=p.value;
   }
   if(p.sidebarWidth===null)delete entries[p.key].sidebarWidth;
   else if(p.sidebarWidth!==undefined)entries[p.key].sidebarWidth=p.sidebarWidth;
   const ordered=Object.entries(entries).sort((a,b)=>(b[1]?.at||0)-(a[1]?.at||0));
   const nextEntries=Object.fromEntries(ordered.slice(0,1024));
   fs.mkdirSync(path.dirname(file),{recursive:true});atomicWriteJson(file,{version:1,entries:nextEntries});
   entries=Object.assign(Object.create(null),nextEntries);
  }
  if(material)return {ok:true,values:materialValues(entries[p.key])};
  const {position,sidebarWidth}=entries[p.key]||{};
  return {ok:true,...(program&&validWidth(sidebarWidth)?{sidebarWidth}:{}),open:program?programChoices.get(p.key)??false:typeof entries[p.key]?.open==='boolean'?entries[p.key].open:null,...(validPosition(position)?{position:{...position}}:{})};
 }};
}
module.exports={createChatLayerPreferences};
