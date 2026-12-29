// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; cfg; identityPalette; createProfileStore
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/profile.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const cfg=require('../../../Core/platform/config-file.cjs'),{default:layoutFields,SIDEBAR_CHAT_LAYOUT:sidebarFields}=require('../ui/chat-layout-schema.mjs');
const {mergeWalls,checkPins}=require('./program-wallpaper.cjs');
const identityPalette=()=>require('../src/resources.cjs').read('运行参数.json').identity_palette;
const recommendedKeys=new Set([...layoutFields.filter(f=>!f.legacy).map(f=>f.key),'first_line_indent','weight','letter_spacing','paragraph_spacing','stroke_width','shadow_blur','status_size','status_weight','status_letter_spacing','status_shadow_blur']);
const forbiddenLayoutKeys=new Set(['__proto__','constructor','prototype','toString','valueOf']);
const isUnsafePath=p=>typeof p!=='string'||!p||/[\x00-\x1f\x7f]/.test(p)||/^[\\/]{2}/.test(p);
function assertOrdinaryAncestors(target){
  if(isUnsafePath(target))throw Error('profile path invalid');
  const parts=[];
  for(let cur=path.resolve(target);;cur=path.dirname(cur)){
    parts.push(cur);
    if(path.dirname(cur)===cur)break;
  }
  for(let i=parts.length-1;i>=0;i--){
    let st;
    try{st=fs.lstatSync(parts[i]);}catch(e){if(e.code==='ENOENT')break;throw e;}
    if(st.isSymbolicLink())throw Error('profile link');
  }
}

// 用户主动保存的独立资料，不修改模型配置。头像仅接受已重编码的小PNG。
function createProfileStore(config) {
  const file = path.join(path.dirname(config), 'companion-profile.json');
  let cachedStamp = '', cachedProfile = null;
  function read() {
    try {
      assertOrdinaryAncestors(file);
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink() || !stat.isFile()) throw Error('profile link');
      if (stat.size > 4000000) throw Error('profile size');
      const stamp = `${stat.mtimeMs}:${stat.size}:${stat.ino}`;
      if (cachedProfile && cachedStamp === stamp) return structuredClone(cachedProfile);
      const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
      let raw;
      try {
        const fst = fs.fstatSync(fd);
        if (!fst.isFile() || fst.size > 4000000 || (stat.ino && fst.ino && (fst.dev !== stat.dev || fst.ino !== stat.ino))) throw Error('profile changed');
        const chunks = [];
        let total = 0;
        const buf = Buffer.allocUnsafe(65536);
        for (;;) {
          const n = fs.readSync(fd, buf, 0, Math.min(buf.length, 4000001 - total), null);
          if (n <= 0) break;
          total += n;
          if (total > 4000000) throw Error('profile size');
          chunks.push(Buffer.from(buf.subarray(0, n)));
        }
        raw = Buffer.concat(chunks, total);
      } finally {
        fs.closeSync(fd);
      }
      const hash = crypto.createHash('sha256').update(raw).digest('hex');
      const parsed = {...validate(JSON.parse(raw.toString('utf8'))), version: hash};
      cachedStamp = stamp;
      cachedProfile = parsed;
      return structuredClone(parsed);
    } catch (e) {
      cachedStamp = '';
      cachedProfile = null;
      // 新安装用推荐资料（用户名 User、排版与随机轮换）；图片由轮换从内置或官方图库填充。
      if (e.code === 'ENOENT') return {...validate({ ...require('../../../Theme/official/default/profile.json').profile, initialized: false }),version:'missing'};
      // 可选资料损坏不能阻断连接；不自动补写，也不弹出首次设置覆盖原文件。
      let ver = 'invalid';
      try { ver = cfg.version(file); } catch { /* 路径为链接或非普通文件时保留告警，不阻断读取 */ }
      return { ...validate({ initialized: true }),version:ver, warning: '个人资料暂时无法读取，原文件已保留。可在设置中重新保存。' };
    }
  }
  function readLayout(value,fields){
    const result={};
    if(value==null)return result;
    if(typeof value!=='object'||Array.isArray(value))throw Error('聊天排版格式不正确');
    for(const [key,n] of Object.entries(value)){
      if(forbiddenLayoutKeys.has(key)||!/^[A-Za-z]{1,24}$/.test(key)||!Number.isFinite(n)||n<0||n>4000)continue;
      if(fields&&!fields.some(f=>f.key===key))continue;
      result[key]=n;
    }
    if(!fields&&value.recommended&&typeof value.recommended==='object'&&!Array.isArray(value.recommended)){
      result.recommended=Object.fromEntries(Object.entries(value.recommended).filter(([key,v])=>recommendedKeys.has(key)&&typeof v==='boolean'));
    }
    return result;
  }
  function validate(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error('个人资料格式不正确');
    const name = String(p.name || '').trim(), avatar = String(p.avatar || ''), eyraName=String(p.eyraName||'').trim(), eyraAvatar=String(p.eyraAvatar||''), background=String(p.background||'');
    const userRingColor=p.userRingColor||identityPalette()[0].color;
    const eyraRingColor=p.eyraRingColor||identityPalette()[0].color;
    for(const color of [userRingColor,eyraRingColor]){
      if(!identityPalette().some(row=>row.color===color))throw Error('请选择预设光圈颜色');
    }
    for(const value of [name,eyraName])if ([...value].length > 40 || /[\x00-\x1f\x7f]/.test(value)) throw Error('名字最多40个字符，不能包含控制字符');
    for(const value of [avatar,eyraAvatar])if (value && (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value) || value.length > 180000 || Buffer.from(value.split(',')[1], 'base64').subarray(0,8).toString('hex') !== '89504e470d0a1a0a')) throw Error('请选择有效的小尺寸头像');
    if(background){
      if(background.length>2800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(background))throw Error('请选择有效的背景图片');
      const bytes=Buffer.from(background.split(',')[1],'base64');
      if(bytes.subarray(0,3).toString('hex')!=='ffd8ff'||bytes.subarray(-2).toString('hex')!=='ffd9')throw Error('背景图片格式不正确');
    }
    const backgroundBlur = p.backgroundBlur ?? 0, backgroundOpacity = p.backgroundOpacity ?? 0,chatBlur=p.chatBlur??12,chatOpacity=p.chatOpacity??.18;
    if (!Number.isFinite(backgroundBlur) || backgroundBlur < 0 || backgroundBlur > 32) throw Error('背景模糊请设为 0 到 32');
    if (!Number.isFinite(backgroundOpacity) || backgroundOpacity < 0 || backgroundOpacity > 1) throw Error('背景遮罩请设为 0% 到 100%');
    if(!Number.isFinite(chatBlur)||chatBlur<0||chatBlur>32)throw Error('聊天模糊请设为 0 到 32');
    if(!Number.isFinite(chatOpacity)||chatOpacity<0||chatOpacity>1)throw Error('聊天遮罩请设为 0% 到 100%');
    const chatLayout=readLayout(p.chatLayout);
    const sidebarChatLayout=readLayout(p.sidebarChatLayout,sidebarFields);
    const roles={};
    if(p.roles!=null){
      if(typeof p.roles!=='object'||Array.isArray(p.roles))throw Error('角色资料格式不正确');
      for(const role of ['matrix','project','execution','subconscious']){
        const row=p.roles[role];if(row==null)continue;
        if(typeof row!=='object'||Array.isArray(row))throw Error('角色资料格式不正确');
        const roleName=String(row.name||'').trim(),roleAvatar=String(row.avatar||''),ring=String(row.ring||'pulse');
        if([...roleName].length>40||/[\x00-\x1f\x7f]/.test(roleName))throw Error('角色名字最多40个字符');
        if(roleAvatar&&(!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(roleAvatar)||roleAvatar.length>180000||Buffer.from(roleAvatar.split(',')[1],'base64').subarray(0,8).toString('hex')!=='89504e470d0a1a0a'))throw Error('请选择有效的角色头像');
        if(!require('../../../Halo/official/effects.mjs').effectIDs.includes(ring))throw Error('角色光圈样式无效');
        const description=String(row.description||'').trim();
        if([...description].length>1000||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(description))throw Error('角色简介最多1000个字符');
        roles[role]={name:roleName,avatar:roleAvatar,ring,...(description?{description}:{})};
      }
    }
    const mediaRotation=p.mediaRotation===undefined?{}:{mediaRotation:require('../../../Theme/runtime/media-preferences.cjs').preferences(p.mediaRotation)};
    const programBackgrounds=mergeWalls({},p.programBackgrounds===undefined?{}:p.programBackgrounds);
    const settingsCanvas=checkPins(p.settingsCanvas===undefined?[]:p.settingsCanvas);
    return { programBackgrounds,settingsCanvas,name, avatar, eyraName, eyraAvatar, userRingColor, eyraRingColor, roles,background, backgroundBlur, backgroundOpacity,chatBlur,chatOpacity, chatLayout,sidebarChatLayout,...mediaRotation, initialized: p.initialized === true };
  }
  function validatePatch(p){
    if(!p||typeof p!=='object'||Array.isArray(p))throw Error('个人资料修改须为对象');
    const allowed=[...Object.keys(validate({})),'mediaRotation'];
    for(const key of Object.keys(p))if(!allowed.includes(key))throw Error('未知个人资料字段：'+key);
    for(const key of ['chatLayout','sidebarChatLayout','roles'])if(Object.hasOwn(p,key)&&(!p[key]||typeof p[key]!=='object'||Array.isArray(p[key])))throw Error(key+' 必须为对象');
    for(const [layout,fields] of [[p.chatLayout,layoutFields],[p.sidebarChatLayout,sidebarFields]])for(const [key,value]of Object.entries(layout||{})){
      if(fields===layoutFields&&key==='recommended'){
        if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([name,v])=>!recommendedKeys.has(name)||typeof v!=='boolean'))throw Error('推荐档位开关无效');
        continue;
      }
      const field=fields.find(f=>f.key===key&&!f.legacy);
      if(!field)throw Error('不可修改的排版字段：'+key);
      if(!Number.isFinite(value)||value<field.min||value>field.max)throw Error(key+' 必须在 '+field.min+'–'+field.max+' 之间');
      if(field.step&&field.step<1&&Math.abs(value/field.step-Math.round(value/field.step))>1e-7)throw Error(key+' 的步长为 '+field.step);
    }
    for(const key of ['name','eyraName','avatar','eyraAvatar','background','userRingColor','eyraRingColor'])if(Object.hasOwn(p,key)&&typeof p[key]!=='string')throw Error(key+' 必须为文本');
    if(Object.hasOwn(p,'initialized')&&typeof p.initialized!=='boolean')throw Error('initialized 必须为开关');
    if(p.roles)for(const [role,row]of Object.entries(p.roles)){
      if(!['matrix','project','execution','subconscious'].includes(role)||!row||typeof row!=='object'||Array.isArray(row))throw Error('角色资料无效');
      for(const [key,value]of Object.entries(row))if(!['name','avatar','ring','description'].includes(key)||typeof value!=='string')throw Error('角色字段无效：'+key);
    }
    return p;
  }
  function save(p,expected=p.version,{initialize=true}={}) {
    assertOrdinaryAncestors(file);
    const value = validate({ ...p, initialized: initialize || p.initialized === true });
    return cfg.withWriteLock(file,expected,()=>{
      const temp = file + '.' + crypto.randomUUID() + '.tmp';
      try {
        const before=read(),fields=Object.keys(value).filter(key=>!require('node:util').isDeepStrictEqual(before[key],value[key]));
        const fd=fs.openSync(temp,'wx',0o600);
        try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
        require('./center-revisions.cjs').recordChange(config,'companion-profile',{
          before:before.version,after:cfg.version(temp),fields,reason:'保存个人设置'
        },()=>cfg.replaceConfigFile(temp,file,before.version));
      }
      finally { try { fs.unlinkSync(temp); } catch {} }
      cachedStamp = '';
      cachedProfile = null;
      return {...value,version:cfg.version(file)};
    });
  }
  function merge(p){
    validatePatch(p);const current=read();if(current.warning)throw Error(current.warning);
    const roles=structuredClone(current.roles);
    for(const [role,row]of Object.entries(p.roles||{}))roles[role]={...roles[role],...row};
    const aliases={};
    for(const [key,target]of [['name','eyraName'],['avatar','eyraAvatar']])if(Object.hasOwn(p.roles?.matrix||{},key)){
      if(Object.hasOwn(p,target)&&p[target]!==p.roles.matrix[key])throw Error('Eyra 身份字段不一致：'+target);
      aliases[target]=p.roles.matrix[key];
    }
    const media=require('../../../Theme/runtime/media-preferences.cjs'),mediaRotation={...current.mediaRotation,...p.mediaRotation};
    for(const target of media.TARGETS){
      const role=media.ROLE_TARGETS[target],edited=role?Object.hasOwn(p.roles?.[role]||{},'avatar'):Object.hasOwn(p,target)||Object.hasOwn(aliases,target);
      if(edited&&!Object.hasOwn(p.mediaRotation||{},target)&&current.mediaRotation?.[target]?.mode==='random')mediaRotation[target]={...mediaRotation[target],mode:'custom',nextAt:0,id:'',digest:''};
    }
    const chatLayout={...current.chatLayout,...p.chatLayout};
    const sidebarChatLayout={...current.sidebarChatLayout,...p.sidebarChatLayout};
    if(p.chatLayout?.recommended)chatLayout.recommended={...current.chatLayout?.recommended,...p.chatLayout.recommended};
    const programBackgrounds=Object.hasOwn(p,'programBackgrounds')?mergeWalls(current.programBackgrounds,p.programBackgrounds):current.programBackgrounds;
    return validate({...current,...p,...aliases,programBackgrounds,...(Object.keys(mediaRotation).length?{mediaRotation}:{}),chatLayout,sidebarChatLayout,roles});
  }
  return {file,read,save,validate,validatePatch,merge,initializeMedia(p,expected){if(expected!=='missing'||read().version!=='missing')throw Error('初始资料已变化');return save(merge(p),expected,{initialize:false});},update(p,expected){if(typeof expected!=='string'||!expected)throw Error('请先读取个人资料版本');return save(merge(p),expected);}};
}
module.exports = { createProfileStore,identityPalette };
