const defaults = require('./defaults.cjs');

class UserError extends Error {}

function endpointFor(value) {
  let url;
  try { url = new URL(value); } catch { throw new UserError('请输入有效的模型地址。'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash) {
    throw new UserError('模型地址须使用 HTTPS 或本机 HTTP，不能包含凭据、查询参数或片段。');
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  if (!url.pathname.endsWith('/chat/completions')) {
    url.pathname = (url.pathname === '/' ? '/v1' : url.pathname) + '/chat/completions';
  }
  return url;
}

function buildMessages(prompt, limit, turns, current) {
  const system = prompt ? [{ role: 'system', content: prompt }] : [];
  const context = [];
  let remaining = limit - prompt.length - current.length;
  for (let i = turns.length - 1; i >= 0; i--) {
    const turn = turns[i];
    if (turn.status !== 'complete') continue;
    const size = turn.text.length + turn.reply.length;
    if (size > remaining) break;
    remaining -= size;
    context.unshift({ role: 'user', content: turn.text }, { role: 'assistant', content: turn.reply });
  }
  return [...system, ...context, { role: 'user', content: current }];
}

async function requestText({ endpoint, model, key, messages, signal }) {
  let response;
  const budget = AbortSignal.timeout(120000);
  try {
    response = await fetch(endpointFor(endpoint), {
      method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, budget]),
      headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) },
      body: JSON.stringify({ model, messages, stream: false }),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if ([401, 403].includes(response.status)) throw new UserError('模型服务拒绝了凭据。请检查模型连接。');
      if (response.status === 429) throw new UserError('模型服务暂时限制请求，请稍后重试。');
      throw new UserError('模型服务返回 HTTP ' + response.status + '。');
    }
    const data = await response.json().catch(error => {
      if (signal.aborted || budget.aborted) throw error;
      throw new UserError('模型服务未返回有效的 JSON。');
    });
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    const text = typeof content === 'string' ? content :
      Array.isArray(content) ? content.filter(part => part?.type === 'text' && typeof part.text === 'string').map(part => part.text).join('') : '';
    if (!text.trim()) {
      if (choice?.message?.tool_calls?.length || choice?.message?.function_call || choice?.finish_reason === 'tool_calls') {
        throw new UserError('模型只返回了工具调用。研发版不执行工具，请切换模型或调整提示词。');
      }
      throw new UserError('模型没有返回文本。');
    }
    return text;
  } catch (error) {
    if (signal.aborted) throw error;
    if (budget.aborted) throw new UserError('等待模型回复超时，可以重试。');
    if (error instanceof UserError) throw error;
    throw new UserError('连不上模型服务。请检查地址和服务状态。');
  }
}

module.exports = { UserError, defaults, endpointFor, buildMessages, requestText };
