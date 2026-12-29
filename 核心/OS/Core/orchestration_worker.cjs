// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: module initialization / declarations
// Impact: python -B scripts/code-atlas.py show Core/orchestration_worker.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Go 持有进程、取消与日志；此桥仅运行 JavaScript 并交换有界 JSON 消息。
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
if (isMainThread) {
  const lines = require('node:readline').createInterface({ input: process.stdin });
  let worker;
  const send = value => process.stdout.write(JSON.stringify(value) + '\n');
  lines.on('line', line => {
    try {
      const value = JSON.parse(line);
      if (!worker) {
        worker = new Worker(__filename, {
          workerData: value,
          resourceLimits: { maxOldGenerationSizeMb: 128, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
        });
        worker.on('message', send);
        worker.on('error', err => send({ type: 'done', error: String(err.message) }));
        worker.on('exit', code => { if (code) send({ type: 'done', error: 'JavaScript worker exited: ' + code }); lines.close(); });
      } else worker.postMessage(value);
    } catch (err) { send({ type: 'done', error: String(err.message) }); lines.close(); }
  });
  lines.on('close', () => { if (worker) worker.terminate(); });
} else {
  const vm = require('node:vm');
  const ALLOWED_MSG_TYPES = new Set(['call', 'text', 'image', 'store', 'done']);
  const safeHostError = err => {
    // Never invoke property getters or toString on VM-realm objects from the host realm.
    if (err instanceof Error) {
      const desc = Object.getOwnPropertyDescriptor(err, 'message');
      if (desc && typeof desc.value === 'string') return desc.value;
      if (typeof err.name === 'string') return err.name;
    }
    return 'JavaScript execution failed';
  };
  const bridge = Object.setPrototypeOf(function (line) {
    if (typeof line !== 'string' || line.length > 600000) return false;
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== 'object' || !ALLOWED_MSG_TYPES.has(parsed.type)) return false;
      parentPort.postMessage(parsed);
      return true;
    } catch { return false; }
  }, null);
  const scope = vm.createContext({ __bridge: bridge }, { codeGeneration: { strings: false, wasm: false } });
  // 不把宿主 Promise、对象或 Error 注入上下文；响应通过 JSON 原文重建。
  // 将 __bridge、原生 JSON/Error/Promise 引用与调度状态封闭在引导 IIFE 内并从 globalThis 移除。
  const vmControl = vm.runInContext(`
    'use strict';
    (() => {
      const bridgeFn = globalThis.__bridge;
      delete globalThis.__bridge;
      const jsonStringify = JSON.stringify;
      const jsonParse = JSON.parse;
      const ErrorCtor = Error;
      const StringCtor = String;
      const MapCtor = Map;
      const PromiseCtor = Promise;
      const promiseReject = Promise.reject.bind(Promise);
      const pending = new MapCtor();
      let sequence = 0, finished = false;
      const send = value => { if (!bridgeFn(jsonStringify(value))) throw new ErrorCtor('Tool/output message too large or invalid'); };
      const tools = Object.freeze(Object.fromEntries(${JSON.stringify(workerData.names)}.map(name => [name, args => {
        if (finished) return promiseReject(new ErrorCtor('Execution cell has finished'));
        const id = ++sequence;
        if (id > 128) return promiseReject(new ErrorCtor('Maximum 128 nested tool calls per cell'));
        return new PromiseCtor((resolve, reject) => {
          pending.set(id, { resolve, reject });
          try { send({ type:'call', id, name, args }); } catch (e) { pending.delete(id); reject(e); }
        });
      }])));
      const text = value => send({ type:'text', text: typeof value === 'string' ? value : (jsonStringify(value) ?? 'undefined') });
      const image = value => {
        if (!value || typeof value.image_id !== 'string') throw new ErrorCtor('image() requires the result of tools.view_image');
        send({ type:'image', image_id:value.image_id });
      };
      const saved = new MapCtor(Object.entries(${JSON.stringify(workerData.store || {})}));
      const store = (key, value) => {
        if (typeof key !== 'string' || key.length > 256) throw new ErrorCtor('store key must be a string of at most 256 characters');
        const copy = jsonParse(jsonStringify(value));
        saved.set(key, copy); send({ type:'store', key, value:copy });
      };
      const load = key => saved.get(key);
      const exit = () => { throw new ErrorCtor('__AIEYRA_EXIT__'); };
      const lock = (name, value) => Object.defineProperty(globalThis, name, { value, writable: false, configurable: false, enumerable: false });
      lock('tools', tools);
      lock('text', text);
      lock('image', image);
      lock('store', store);
      lock('load', load);
      lock('exit', exit);
      const accept = raw => {
        const item = jsonParse(raw), p = pending.get(item.id);
        if (!p) return;
        pending.delete(item.id);
        if (item.error) p.reject(new ErrorCtor(item.error)); else p.resolve(item.value);
      };
      const invoke = async fn => {
        let error = '';
        try {
          if (typeof fn !== 'function') throw new ErrorCtor('Invalid execution cell');
          await fn();
        }
        catch (e) {
          let msg = '';
          try { msg = StringCtor(e && typeof e === 'object' && typeof e.message === 'string' ? e.message : e); }
          catch { msg = 'JavaScript execution error'; }
          error = msg === '__AIEYRA_EXIT__' ? '' : msg;
        }
        finished = true;
        send({ type:'done', error });
      };
      const makeError = msg => new ErrorCtor(StringCtor(msg));
      return Object.freeze({ accept, invoke, makeError });
    })();
  `, scope, { timeout: 2000 });
  const denyDynamicImport = () => { throw vmControl.makeError('Dynamic import is disabled in orchestration sandbox'); };
  parentPort.on('message', item => {
    try { vmControl.accept(JSON.stringify(item)); }
    catch (err) { parentPort.postMessage({ type:'done', error: safeHostError(err) }); }
  });
  try {
    const script = new vm.Script(`(async () => {\n${String(workerData.code || '')}\n})`, {
      importModuleDynamically: denyDynamicImport,
    });
    const userFn = script.runInContext(scope, { timeout: 2000 });
    vmControl.invoke(userFn);
  }
  catch (err) { parentPort.postMessage({ type:'done', error: safeHostError(err) }); }
}
