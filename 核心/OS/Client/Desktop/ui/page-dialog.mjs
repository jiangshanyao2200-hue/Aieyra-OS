// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: send
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/page-dialog.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 外部页面的 alert / confirm / prompt：内容从地址的 hash 读，当文字显示；结果经标题交回宿主，这一页没有别的能力。
const $=id=>document.getElementById(id);
const send=text=>{document.title=text;};
let parsed=null;
try{parsed=JSON.parse(decodeURIComponent(location.hash.slice(1)));}catch{}
if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){send('aieyra:cancel');throw Error('invalid dialog payload');}
const kind=typeof parsed.kind==='string'?parsed.kind:'alert';
const message=String(parsed.message??'');
const value=String(parsed.value??'');
$('message').textContent=message;
const publishing=kind==='public-feedback';
if(publishing){
 $('message').textContent='以 Eyra 名义将以下说明公开到众创讨论？\n\n'+message;
 $('ok').textContent='确认公开';$('ok').type='button';$('ok').onclick=()=>send('aieyra:publish');
 $('form').setAttribute('aria-label','提交到众创讨论');$('cancel').focus();
}
if(kind==='prompt'){$('value').hidden=false;$('value').value=value;$('value').focus();$('value').select();}
if(kind==='alert')$('cancel').hidden=true;
if(!publishing&&kind!=='prompt')$('ok').focus();
const wellFormed=s=>{const str=String(s??'');return typeof str.toWellFormed==='function'?str.toWellFormed():str.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD');};
$('form').onsubmit=event=>{event.preventDefault();if(!publishing)send('aieyra:ok:'+encodeURIComponent(wellFormed($('value').value)));};
$('cancel').onclick=()=>send('aieyra:cancel');
addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.isComposing&&event.keyCode!==229)send('aieyra:cancel');});
