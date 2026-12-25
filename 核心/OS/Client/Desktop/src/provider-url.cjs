// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/provider-url.cjs
// </AI-CHAIN>

'use strict';
const protocols = ['responses','chat_completions','anthropic_messages','google_generate'];
const routes = [
  ['responses', /\/responses\/?$/],
  ['chat_completions', /\/chat\/completions\/?$/],
  ['anthropic_messages', /\/messages\/?$/],
  ['google_generate', /\/models\/[^/]+:(?:streamGenerateContent|generateContent)\/?$/],
];

function addressProtocol(raw) {
  try {const u=new URL(raw);return routes.find(([,suffix])=>suffix.test(u.pathname))?.[0]||'';}
  catch {return '';}
}

// 设置入口验证地址和回环 HTTP。发送及模型身份沿用兼容的供应商路径归一化规则。
function baseURL(raw) {
  const u = new URL(String(raw || '').trim());
  const route = routes.find(([,suffix])=>suffix.test(u.pathname));
  if (route?.[0]==='google_generate' && u.search==='?alt=sse') u.search='';
  if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.search || u.hash) throw Error('接口地址必须为无凭据、无查询参数的 HTTPS 地址');
  if (u.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)) throw Error('HTTP 仅允许本地回环地址');
  if(route)u.pathname=u.pathname.replace(route[1],'');
  u.pathname=u.pathname.replace(/\/+$/,'');
  return u.toString().replace(/\/+$/, '');
}

function isLoopbackURL(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return ['http:', 'https:'].includes(u.protocol) && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname.toLowerCase());
  } catch { return false; }
}

const {normalizeBaseUrl,endpointPath,modelEndpoint}=require('../ui/model-endpoint.mjs');
module.exports = {baseURL, isLoopbackURL, normalizeBaseUrl, addressProtocol, protocols, endpointPath,modelEndpoint};
