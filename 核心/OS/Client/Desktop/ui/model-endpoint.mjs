// The renderer preview and the desktop model client resolve exactly the same URL.
export function normalizeBaseUrl(raw) {
  let base=String(raw||'').trim().replace(/\/+$/,'').replace(/\/(chat\/completions|responses)$/,'');
  if(base==='https://api.deepseek.com/v1')base='https://api.deepseek.com';
  return base.replace(/\/+$/,'');
}

export function endpointPath(protocol,stream=false) {
  return {responses:'responses',chat_completions:'chat/completions',anthropic_messages:'messages',
    google_generate:'models/{model}:'+(stream?'streamGenerateContent?alt=sse':'generateContent')}[protocol];
}

export function modelEndpoint(base,protocol,model,path='',stream=false) {
  const route=path||endpointPath(protocol,stream);
  if(!route)throw Error('请选择支持的接口协议');
  if(path){
    const tokens=path.replaceAll('{model}','').replaceAll('{action}','');
    if(path.length>512||!/^[A-Za-z0-9/_.:{}~-]+$/.test(path)||path.startsWith('//')||path.includes('://')||/(^|\/)\.{1,2}(\/|$)/.test(path)||/[{}]/.test(tokens))
      throw Error('请求路径需为本站路径，可使用 {model} 和 {action}');
  }
  let normalized=normalizeBaseUrl(base);
  let targetModel=String(model||'').trim();
  if(protocol==='google_generate'){
    targetModel=targetModel.replace(/^models\//,'');
    try {
      const u=new URL(normalized);
      if(u.hostname.toLowerCase()==='generativelanguage.googleapis.com'){
        targetModel=targetModel.replace(/^google\//,'');
        if(!path&&(!u.pathname||u.pathname==='/'))normalized=normalized+'/v1beta';
      }
    } catch {}
  }
  if(route.includes('{model}')&&(targetModel==='.'||targetModel==='..'))
    throw Error('模型标识不能为路径段 . 或 ..');
  const target=route.replaceAll('{model}',encodeURIComponent(targetModel)).replaceAll('{action}',stream?'streamGenerateContent':'generateContent');
  if(/(^|\/)\.{1,2}(\/|$)/.test(target.split(/[?#]/,1)[0]))
    throw Error('请求路径不能包含路径穿越段');
  if(!path&&protocol==='anthropic_messages'&&['https://api.deepseek.com','https://api.deepseek.com/anthropic'].includes(normalized))return 'https://api.deepseek.com/anthropic/v1/messages';
  const prefix=target.startsWith('/')?new URL(normalized).origin:normalized+'/';
  return prefix+target+(stream&&path&&protocol==='google_generate'&&target.endsWith(':streamGenerateContent')?'?alt=sse':'');
}
