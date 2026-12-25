// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: STEPS; COMPACT_MIN; compactPosition; compactValue; compactLabel; parseCompact; compactStep; compactHint; formatTokens; windowHint; officialWindow
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/model-context.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Compression settings shared by the model pool and the session menu.
// Model details and capabilities live in the active model editor and model card.
const STEPS=1000;

export const COMPACT_MIN=10000,COMPACT_MAX=1000000;
// A declared capacity can be followed independently of the manual range.
export const compactPosition=value=>{const n=Number(value);return Math.log(Math.min(COMPACT_MAX,Math.max(COMPACT_MIN,Number.isFinite(n)?n:200000))/COMPACT_MIN)/Math.log(COMPACT_MAX/COMPACT_MIN)*STEPS;};
export const compactValue=position=>Math.min(COMPACT_MAX,Math.max(COMPACT_MIN,Math.round(COMPACT_MIN*(COMPACT_MAX/COMPACT_MIN)**(Math.min(STEPS,Math.max(0,position))/STEPS)/1000)*1000));


// The working target is independent of a provider's declared window. The
// model pool accepts 0 (off), or a manual 10K–1M target in decimal tokens.
// Preserve any previous larger value until the user changes it explicitly.
export const compactLabel=(value,follow=false)=>follow?'随窗口':value===0?'关闭':
 value>=1000000?Number((value/1000000).toFixed(3))+'M':Number((value/1000).toFixed(3))+'K';
export function parseCompact(raw){
 const input=String(raw??'').trim().toUpperCase();
 const match=input.match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(K|M)?$/);
 if(!match)return null;
 let n=Number(match[1].replaceAll(',',''));
 if(match[2]==='M')n*=1000000;
 else if(match[2]==='K'||n<1000)n*=1000;
 if(!Number.isFinite(n))return null;
 if(n===0)return 0;
 return Math.min(COMPACT_MAX,Math.max(COMPACT_MIN,Math.round(n/1000)*1000));
}
export function compactStep(value,key){
 if(key==='Home')return COMPACT_MIN;
 if(key==='End')return COMPACT_MAX;
 const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10}[key];
 if(!Number.isFinite(delta))return null;
 return Math.max(COMPACT_MIN,Math.min(COMPACT_MAX,(Math.round(value/1000)+delta)*1000));
}
export function compactHint(value,follow,threshold){
 const intro=follow?'跟随上下文窗口':value===0?'自动压缩已关闭':'压缩目标 '+compactLabel(value);
 const detail=(follow||value>0)&&Number.isSafeInteger(threshold)&&threshold>0?
  '\n预计触发 '+threshold.toLocaleString('zh-CN')+' tokens':'';
 return intro+detail+'\n输入 10K 至 1M，输入 0 关闭';
}


// 8192→8K、131072→128K、1048576→1M、600000→600K；不整的数取整到 K（868576→869K），M 最多两位小数。
export function formatTokens(v){
 if(!(v>0))return '0';
 if(v>=1048576&&v%1048576===0)return v/1048576+'M';
 if(v>=1e6)return String(Number((v/1e6).toFixed(2)))+'M';
 if(v%1024===0)return v/1024+'K';
 return Math.max(1,Math.round(v/1000))+'K';
}

// The Max badge uses provider shorthand. Keep the exact token count
// discoverable even when the display string is rounded.
export function windowHint(value){
 return Number.isSafeInteger(value)&&value>0?'模型上下文上限 '+value.toLocaleString('zh-CN')+' tokens':'';
}

// 已确认的上下文上限：目录资料，或供应商自己声明的值；“未识别型号的保守值”不算。
export function officialWindow(row){
 if(!row)return null;
 if(Object.hasOwn(row,'context_limit'))return row.context_limit>0?row.context_limit:null;
 if(row.catalog_context_window>0)return row.catalog_context_window;
 if(row.context_window>0&&row.context_window_source!=='conservative_client_budget')return row.context_window;
 return null;
}
