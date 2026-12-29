// AI-CHAIN: workspace.artist -> workspace.canvas | One turn's public image choices and local binding check.
'use strict';

// A model can only propose a one-based slot from the current turn. Asking
// about alternatives, quoting text for an illustration, or switching the chat
// model gives it no authority to change a drawing connection.
const normalize=s=>typeof s==='string'?s.normalize('NFKC').trim().toLowerCase():'';
const imageTopic=/(?:生图|绘图|画图|绘画|出图|作图|图像生成|图片生成|重绘|图片|图像)(?:用的|的|用)?(?:模型|引擎|连接)|(?:能|支持)(?:画图|生图|改图|重绘|参考图)的模型|\bimage[- ](?:generation )?models?\b/;
const namedChange=/(?:切换到|切到|改用|换成|选用|\bswitch to\b)\s*(?:gpt[- ]image\b|nano[- ]banana\b)/;
const change=/(?:切换|切到|更换|换用|换[一另]?个|换一款|换一下|换别的|改用|选用|挑一个|选一个|换(?:生图|画图|绘图|出图)模型)|(?:模型|引擎|连接)\s*(?:请|帮我|给我)?(?:换成|换为|换到|改成|改为|设为|设置为)|\b(?:switch|change|select|choose|pick|set)\b/;
function imageModelIntent(prompt){
  const text=normalize(prompt).replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"|`[^`]*`/g,' ');
  if(!text||/(?:对话|聊天|文本|语言|角色|人物|3d)模型|\b(?:chat|language|3d) models?\b/.test(text))return '';
  const named=namedChange.test(text);
  if(!named&&!imageTopic.test(text))return /有哪些(?:可用的?)?模型|(?:可用|所有)模型(?:列表)?|模型列表|\blist (?:available )?models?\b/.test(text)?'list':'';
  const inquiry=/(?:怎么|如何|能否|能不能|是否|如果|假如|只看|只问|有哪些|哪几个|哪一个|有多少|有几个|能换哪些|可切换的)|[吗么呢?？]\s*[?？。!！]*$|\b(?:do not|don't|never|how to|can i|what if|if|which|what|list)\b/.test(text);
  if(inquiry||/不(?:切换|换|更换)|(?:不要|不想|不用|不需要|不许|禁止|别|无需|暂不|不必)[^，。！？,!?]{0,16}(?:换|选|改|设|切到)/.test(text))return 'list';
  if(/(?:用|使用|通过|让)(?:当前|现有|这个|原来的)?(?:生图|画图|绘图|图片生成)模型.{0,15}(?:换|改|画|生成)/.test(text))return '';
  if(!named&&!change.test(text)){
    // Model names and the phrase "用当前生图模型" are also valid drawing instructions.
    if(/画一|生成一|出一|做一|重画|重绘一|画出|换成|改成|\b(?:draw|generate|paint)\b/.test(text))return '';
    return 'list';
  }
  return 'switch';
}

const valid=s=>typeof s==='string'&&!!s.trim();
const binding=m=>({profile_id:m.profile_id,model_id:m.model_id,config_revision:m.config_revision});
const same=(a,b)=>a.profile_id===b?.profile_id&&a.model_id===b.model_id&&a.config_revision===b.config_revision;
const label=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
function candidates(models,{current,reference,failed}){
  const bad=Array.isArray(failed)?failed:[failed];
  const rows=[];
  for(const m of Array.isArray(models)?models:[]){
    if(!m||m.enabled===false||m.ready!==true||!valid(m.profile_id)||!valid(m.model_id)||!valid(m.config_revision))continue;
    // As in the canvas picker, unknown custom deployments are usable only
    // after the user has explicitly selected one. Never promote a chat row.
    if(!(m.image_model===true||m.managed===true||m.default===true||same(m,current)))continue;
    if(reference&&m.edit!==true)continue;
    if(bad.some(b=>same(m,b))||rows.some(row=>same(m,row)))continue;
    rows.push(m);
    if(rows.length===64)break;
  }
  return rows;
}

function imageModelOptions(models,options={}){
  return candidates(models,options).map((m,i)=>{
    const model=label(m.model_id,96);
    // Local aliases, connection labels, profile IDs and revision hashes stay
    // on the desktop. Only a managed offer has a public group and rate.
    const row={slot:i+1,model,name:m.managed?'Eyra Workbench · '+model:model,edit:m.edit===true,selected:same(m,options.current)};
    if(m.managed&&valid(m.group))row.group=label(m.group,64);
    if(m.managed&&Number.isFinite(m.multiplier))row.multiplier=m.multiplier;
    return row;
  });
}

// Respect a specific target in the user's instruction even if the model
// proposes another ready slot. An open-ended "换一个" delegates this choice.
function checkTarget(prompt,slot,m){
  const text=normalize(prompt);
  const ordinal=text.match(/(?:第|#|序号|编号|slot)\s*(\d{1,3}|[一二两三四五六七八九十]{1,3})(?!\d)/);
  if(ordinal){
    const digits='〇一二三四五六七八九',parts=ordinal[1].replace('两','二').split('十');
    const number=parts.length===2?10*digits.indexOf(parts[0]||'一')+digits.indexOf(parts[1]||'〇'):Number(ordinal[1])||digits.indexOf(parts[0]);
    if(slot!==number)throw Error('所选生图模型与指定序号不符，未切换');
    return;
  }
  const target=text.match(/(?:切换(?:到|至|成|为)|更换(?:到|成|为)|模型(?:到|至)|切到|换成|换为|换到|换用|改成|改用|改为|设为|设置为|选用|\b(?:switch|change|set)\b[^,。]{0,36}?\bto\b|\bselect\b)\s*([^,，。!?！？;；\n]+)/)?.[1];
  if(!target)return;
  const value=target.replace(/[“”「」『』"`]/g,'').trim().replace(/(?:生图模型|绘图模型|画图模型|模型|吧|即可|就行|please|\.)+$/g,'').trim();
  if(!value||/^(?:其他|其它|另[一外]|别的|一个|能|支持|可以|可用|更好|合适|默认|新的|下一个|another\b|a different\b|any\b)/.test(value))return;
  if(![m.model_id,m.name,m.managed&&'Eyra Workbench · '+m.model_id].some(s=>valid(s)&&normalize(s)===value))throw Error('所选生图模型与指定型号不符，未切换');
}

function resolveImageModel(models,options={}){
  const {prompt,slot,current}=options;
  if(imageModelIntent(prompt)!=='switch')throw Error('请明确要切换生图模型');
  if(!Number.isSafeInteger(slot)||slot<1||slot>64)throw Error('请选择列表中的生图模型');
  const m=candidates(models,options)[slot-1];
  if(!m)throw Error('所选生图模型不可用，未切换');
  checkTarget(prompt,slot,m);
  if(same(m,current))throw Error('当前已使用这个生图模型');
  if(!m.edit&&/(?:支持|能|可以)(?:使用|用)?(?:参考图|改图|重绘|图生图)/.test(prompt))throw Error('所选模型不支持参考图，未切换');
  if(/(?:-upscale|-超分)$/i.test(m.model_id)&&!/(?:超分|放大|upscale)/i.test(prompt))throw Error('该模型仅用于超分放大，未切换');
  return binding(m);
}

module.exports={imageModelIntent,imageModelOptions,resolveImageModel};
