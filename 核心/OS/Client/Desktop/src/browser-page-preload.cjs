// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: loginFields
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/browser-page-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Electron没有原生prompt输入框。页面只获得这个标准同步对话框能力，不能访问壳IPC。
const {contextBridge,ipcRenderer,webUtils}=require('electron');
if (process.isMainFrame) {
 contextBridge.executeInMainWorld({func:()=>{delete window.prompt;}});
 contextBridge.exposeInMainWorld('prompt',(message='',value='')=>ipcRenderer.sendSync('agent-browser:page-prompt',{message:String(message).slice(0,8000),defaultPrompt:String(value).slice(0,4000)}));
}

const eventTargetProto = typeof EventTarget === 'function' ? EventTarget.prototype : null;
const addEventTargetListener = eventTargetProto?.addEventListener;
const removeEventTargetListener = eventTargetProto?.removeEventListener;
const nativeRequestSubmit = typeof HTMLFormElement === 'function' ? HTMLFormElement.prototype?.requestSubmit : null;
const safeAddListener = (target, type, fn, opts) => (addEventTargetListener ? addEventTargetListener.call(target, type, fn, opts) : target.addEventListener(type, fn, opts));
const safeRemoveListener = (target, type, fn, opts) => (removeEventTargetListener ? removeEventTargetListener.call(target, type, fn, opts) : target.removeEventListener(type, fn, opts));

function formAttr(form, name) {
 const proto = typeof HTMLFormElement === 'function' ? HTMLFormElement.prototype : null;
 const getter = proto ? Object.getOwnPropertyDescriptor(proto, name)?.get : null;
 if (getter) return String(getter.call(form) ?? '');
 const value = form?.[name];
 return typeof value === 'string' ? value : '';
}

function formElementsOf(form) {
 const proto = typeof HTMLFormElement === 'function' ? HTMLFormElement.prototype : null;
 const getter = proto ? Object.getOwnPropertyDescriptor(proto, 'elements')?.get : null;
 const list = getter ? getter.call(form) : form?.elements;
 return list && typeof list[Symbol.iterator] === 'function' ? [...list] : [];
}

function loginFields(form) {
 if (!(form instanceof HTMLFormElement)) return null;
 const method = formAttr(form, 'method').toLowerCase();
 const target = formAttr(form, 'target');
 const action = formAttr(form, 'action');
 if (method !== 'post' || (target && target !== '_self') ||
     (!target && document.querySelector('base[target]:not([target="_self"])'))) return null;
 let parsed;
 try { parsed = new URL(action, document.baseURI); } catch { return null; }
 if (parsed.origin !== location.origin) return null;
 const inputs = formElementsOf(form).filter(field => field instanceof HTMLInputElement && !field.disabled);
 const passwords = inputs.filter(field => field.type === 'password');
 if (passwords.length !== 1 || passwords[0].autocomplete === 'new-password' ||
     !passwords[0].name || !passwords[0].getClientRects().length) return null;
 const password = passwords[0];
 const identifiers = inputs.slice(0, inputs.indexOf(password)).filter(field =>
  ['email','text','tel'].includes(field.type) && field.name && field.getClientRects().length);
 const username = identifiers.find(field => field.autocomplete === 'username') || identifiers.at(-1);
 return {username,password,action:parsed.href};
}

if (process.isMainFrame && isSecureContext && /^https?:$/.test(location.protocol) &&
    !location.hostname.endsWith('.artifact.aieyra.invalid')) {
 const edited = new WeakMap();
 let applying = false;
 document.addEventListener('input', event => {
  if(event.isTrusted && event.target instanceof HTMLInputElement &&
     event.target.type === 'password' && event.target.value.length <= 4096) {
   edited.set(event.target, event.target.value);
  }
 }, true);
 document.addEventListener('submit', event => {
  if (applying || !event.isTrusted) return;
  const fields = loginFields(event.target);
  if (!fields || !fields.password.value || edited.get(fields.password) !== fields.password.value) return;
  const submitter = event.submitter;
  if (submitter && ['formaction','formtarget','formmethod'].some(name => submitter.hasAttribute(name))) return;
  const username = fields.username?.value || '';
  if (username.length > 320) return;
  ipcRenderer.sendSync('agent-browser:password-candidate',{username,password:fields.password.value,action:fields.action});
 }, true);
 document.addEventListener('DOMContentLoaded', () => {
  if(!document.querySelector('input[type=password]'))ipcRenderer.send('agent-browser:password-page');
 }, {once:true});
 ipcRenderer.on('agent-browser:password-fill', (_event, value) => {
  const done = submitted => ipcRenderer.send('agent-browser:password-fill-complete',{id:value.id,submitted});
  if (value.origin !== location.origin) {done(false);return;}
  let forms, form, fields;
  try {
   forms = Array.from(document.forms).filter(candidate => loginFields(candidate));
   if (forms.length !== 1) {done(false);return;}
   form = forms[0];
   fields = loginFields(form);
  } catch {
   done(false);
   return;
  }
  if (!fields || fields.password.value || (value.username && !fields.username)) {done(false);return;}
  const previous = fields.username?.value;
  applying = true;
  let timer, finished = false, submitPrevented = false;
  const clear = submitted => {
   clearTimeout(timer);
   try { safeRemoveListener(form, 'formdata', serialized); } catch {}
   try { safeRemoveListener(form, 'submit', onSubmitCapture, true); } catch {}
   try { safeRemoveListener(form, 'submit', onSubmitBubble, false); } catch {}
   try { if (typeof window !== 'undefined' && window) { safeRemoveListener(window, 'submit', onSubmitCapture, true); safeRemoveListener(window, 'submit', onSubmitBubble, false); } } catch {}
   try { fields.password.value = ''; } catch {}
   try { if (fields.username) fields.username.value = previous; } catch {}
   applying = false;
   if (!finished) { finished = true; done(submitted); }
  };
  const onSubmitCapture = event => {
   if (event?.target && event.target !== form) return;
   let current = null;
   try { current = loginFields(form); } catch {}
   if (!current || current.password !== fields.password || current.action !== fields.action) {
    try { event?.preventDefault?.(); event?.stopImmediatePropagation?.(); } catch {}
    submitPrevented = true;
    clear(false);
   }
  };
  const onSubmitBubble = event => {
   if (event?.target && event.target !== form) return;
   if (event?.defaultPrevented) {
    submitPrevented = true;
    clear(false);
   }
  };
  const serialized = event => {
   let current = null;
   try { current = loginFields(form); } catch {}
   if (!current || current.password !== fields.password || current.action !== fields.action) {
    try {
     if (event?.formData) {
      event.formData.delete(fields.password.name);
      if (fields.username?.name) event.formData.delete(fields.username.name);
     }
    } catch {}
    clear(false);
    return;
   }
   queueMicrotask(()=>clear(true));
  };
  try {
   if (fields.username) fields.username.value = value.username;
   fields.password.value = value.password;
   safeAddListener(form, 'formdata', serialized, {once:true});
   try { safeAddListener(form, 'submit', onSubmitCapture, true); } catch {}
   try { safeAddListener(form, 'submit', onSubmitBubble, false); } catch {}
   try { if (typeof window !== 'undefined' && window) { safeAddListener(window, 'submit', onSubmitCapture, true); safeAddListener(window, 'submit', onSubmitBubble, false); } } catch {}
   timer = setTimeout(()=>clear(false), 500);
   (nativeRequestSubmit || form.requestSubmit).call(form);
   if (submitPrevented && !finished) clear(false);
  } catch {
   clear(false);
  }
 });
}

// Only Core-authorized local artifact main frames are registered by the host. A
// dropped file is handed to the shared composer; reject synthetic drops.
if(process.isMainFrame&&/^https:\/\/[a-f0-9]{36}\.artifact\.aieyra\.invalid$/.test(location.origin)){
 window.addEventListener('dragover',event=>{if(!event.isTrusted)return;if(Array.from(event.dataTransfer?.types||[]).includes('Files')){event.preventDefault();event.dataTransfer.dropEffect='copy';}});
 window.addEventListener('drop',async event=>{
  if(!event.isTrusted)return;
  const items=Array.from(event.dataTransfer?.files||[]);if(!items.length)return;event.preventDefault();event.stopImmediatePropagation();
  if(items.length>10)return;
  const paths=items.map(file=>webUtils.getPathForFile(file));if(paths.some(p=>!p))return;
  await ipcRenderer.invoke('workspace:dropFiles',{paths,files:[]}).catch(()=>{});
 },true);
}
