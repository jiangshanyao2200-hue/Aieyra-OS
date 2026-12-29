// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: Select; proto; protoIndex; roots; resetForms; open; capabilityPaths; capabilityIcons; close; textNode; renderDetails; enhance; setupGlassSelects
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/glass-select.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {menuKey,menuViewportBottom} from './interaction.mjs';
import {motionAllowed,motionDuration} from './motion.mjs';
import {setModelTooltip as hoverCard,showModelTooltip as showModelDetails,hideModelTooltip as hideModelDetails} from './tooltip.mjs';
// 原生 select 承载表单与事件。目录顺序保持原样，资料只在本机展开。
// data-catalog / option.glassDetails 启用模型资料；普通下拉沿用短注和说明。
const Select = globalThis.HTMLSelectElement;
const proto = Select && Object.getOwnPropertyDescriptor(Select.prototype, 'value');
const protoIndex = Select && Object.getOwnPropertyDescriptor(Select.prototype, 'selectedIndex');
const roots = new WeakSet();
const resetForms = new WeakSet(), selectSync = new WeakMap();
let open = null, serial = 0, listening = false;
const capabilityPaths={
 vision:['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z','M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
 image:['M14 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-10','M3 17l5-5 5 5 3-3 5 5','M18 2v6M15 5h6'],
 reasoning:['M9 4a3 3 0 0 0-5 2 4 4 0 0 0-1 7 4 4 0 0 0 3 6 3 3 0 0 0 6 1V4a3 3 0 0 0-3-2','M15 4a3 3 0 0 1 5 2 4 4 0 0 1 1 7 4 4 0 0 1-3 6 3 3 0 0 1-6 1','M7 8l2 2M5 14l3-1M17 8l-2 2M19 14l-3-1'],
 tools:['M14 6a5 5 0 0 0-6 6L3 17a3 3 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-4 2-2-2 2-4Z'],
 search:['M21 11a9 9 0 1 0-9 10','M3 11h18M12 2c-5 5-5 13 0 18 2-2 3-4 3-6','M20 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 20l3 3'],
};
function capabilityIcons(doc,capabilities){
 const group=doc.createElement('span');group.className='glass-select-capabilities';
 for(const capability of capabilities||[]){
  const paths=capabilityPaths[capability.id];if(!paths)continue;
  const icon=doc.createElement('span');icon.className='glass-select-capability';icon.title=capability.label;icon.setAttribute('aria-label',capability.label);
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  for(const value of paths){const path=doc.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',value);svg.append(path);}
  icon.append(svg);group.append(icon);
 }
 return group;
}

function close(focus = false) {
 hideModelDetails(open?.select?.ownerDocument||globalThis.document);
 if (!open) return;
 const { list, button, body, stopTracking } = open; open = null;
 stopTracking();
 const win = list.ownerDocument?.defaultView || globalThis;
 const remove = () => { try { list.hidePopover?.(); } catch {} list.remove(); };
 // 退出动画仍可见，但当帧就不再截住下方点击或键盘焦点。
 list.style.pointerEvents = 'none'; list.inert = true; list.setAttribute('aria-hidden', 'true');
 button.removeAttribute('aria-controls'); button.removeAttribute('aria-activedescendant'); body.removeAttribute('aria-activedescendant');
 list.classList.remove('shown'); button.setAttribute('aria-expanded', 'false');
 if(motionAllowed(list))win.setTimeout(remove, motionDuration(list));else remove();
 if (focus && button.isConnected) button.focus({ preventScroll: true });
}

function textNode(doc, tag, className, value) {
 const node = doc.createElement(tag); node.className = className; node.textContent = value || ''; return node;
}

function renderDetails(target, option) {
 const doc = target.ownerDocument, d = option?.glassDetails;
 target.replaceChildren();
 if (!d) { target.append(textNode(doc, 'p', 'glass-detail-note', '暂无该模型的详细信息')); target.scrollTop=0; return; }
 target.append(textNode(doc, 'h4', 'glass-detail-name', d.name), textNode(doc, 'p', 'glass-detail-id', d.id));
 if (d.note) target.append(textNode(doc, 'p', 'glass-detail-note', d.note));
 if (d.summary) target.append(textNode(doc, 'p', 'glass-detail-summary', d.summary));
 for (const section of d.sections || []) {
  const area = doc.createElement('section'); area.className = 'glass-detail-section';
  area.append(textNode(doc, 'h5', '', section.title));
  if (section.rows?.length) {
   const rows = doc.createElement('dl');
   for (const row of section.rows) rows.append(textNode(doc, 'dt', '', row.label), textNode(doc, 'dd', '', row.value));
   area.append(rows);
  }
  if (section.note) area.append(textNode(doc, 'p', 'glass-detail-note', section.note));
  target.append(area);
 }
 target.scrollTop = 0;
}

// AI-SPEC: controls.select-authority | 选择器沿用原生 select 的值及变更事件，样式变体不另持一套选择 | 知识库/素材库/元件/ctrl.glass-select.md
function enhance(select) {
 if (select.dataset.glass || select.multiple) return;
 select.dataset.glass = 'true';
 const doc = select.ownerDocument, win = doc.defaultView || globalThis;
 const button = doc.createElement('button'), label = doc.createElement('span');
 button.type = 'button'; button.className = 'glass-select'; button.setAttribute('aria-haspopup', 'listbox'); button.setAttribute('aria-expanded', 'false');
 label.className = 'glass-select-value'; button.append(label);
 if([...select.options].some(o=>o.modelHover))hoverCard(label,()=>select.options[select.selectedIndex]?.modelHover);
 const fieldLabel = select.labels?.[0];
 const directLabel = [...(fieldLabel?.childNodes || [])].filter(node => node.nodeType === 3).map(node => node.textContent.trim()).filter(Boolean).join(' ');
 const fallbackName = directLabel || fieldLabel?.querySelector('span')?.textContent.trim() || '';
 const readFieldName = () => select.getAttribute('aria-label')?.trim() || fallbackName;
 const prevTabIndex = select.getAttribute('tabindex');
 select.classList.add('glass-select-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
 select.after(button);
 const blocked = () => select.matches(':disabled') || select.getAttribute('aria-disabled') === 'true' || select.getAttribute('aria-busy') === 'true';
 const sync = () => {
  const option = select.options[select.selectedIndex];
  label.textContent = option ? option.textContent : '';
  // A disabled fieldset already covers both siblings. Do not persist its
  // inherited state on the button when the fieldset is enabled again.
  const busy = select.getAttribute('aria-busy') === 'true';
  button.disabled = select.disabled || busy || select.getAttribute('aria-disabled') === 'true';
  if (busy) button.setAttribute('aria-busy','true'); else button.removeAttribute('aria-busy');
  if (select.getAttribute('aria-invalid') === 'true') button.setAttribute('aria-invalid', 'true');
  else button.removeAttribute('aria-invalid');
  button.title = option?.modelHover?'':label.textContent;
  button.setAttribute('aria-label', [readFieldName(), label.textContent].filter(Boolean).join('：'));
  if (blocked() && open?.select === select) close();
 };
 // 程序直接改 value / selectedIndex 时没有事件，这里截住同步显示。
 Object.defineProperty(select, 'value', { configurable: true, get() { return proto.get.call(this); }, set(v) { proto.set.call(this, v); sync(); } });
 Object.defineProperty(select, 'selectedIndex', { configurable: true, get() { return protoIndex.get.call(this); }, set(v) { protoIndex.set.call(this, v); sync(); } });
 const MO = typeof win?.MutationObserver === 'function' ? win.MutationObserver : (typeof globalThis.MutationObserver === 'function' ? globalThis.MutationObserver : null);
 const observer = MO ? new MO(records => { sync(); if (open?.select === select && records.some(r => r.type === 'childList' || r.target !== select)) close(); }) : null;
 observer?.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'aria-busy', 'aria-invalid', 'aria-label', 'label', 'hidden', 'value', 'selected'] });
 select.addEventListener('change', sync);
 selectSync.set(select, sync);
 const form = select.form;
 if (form && !resetForms.has(form)) {
  resetForms.add(form);
  form.addEventListener('reset', () => {
   if (open?.select.form === form) close();
   // 仅同步仍属于表单的控件，表单不保留已移除的参数下拉框。
   setTimeout(() => { for (const field of form.elements) selectSync.get(field)?.(); }, 0);
  });
 }
 const choose = (index) => {
  const option = select.options[index];
  if (blocked() || !option || option.disabled || option.parentElement?.disabled || option.hidden || option.parentElement?.hidden) return;
  const changed = select.selectedIndex !== index;
  protoIndex.set.call(select, index); sync(); close(true);
  if (changed) { select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true })); }
 };
 function show() {
  if (blocked()) return;
  close();
  const fieldName = readFieldName();
  const id = 'glass-list-' + ++serial, list = doc.createElement('div'); list.className = 'glass-select-list';
  const options = [...select.options], catalog = select.dataset.catalog === 'true', rich = catalog || options.some(o => o.dataset.note || o.dataset.desc), searchable = catalog || options.length > 12;
  const body = doc.createElement('div'); body.className = 'glass-select-body'; body.id = id; body.setAttribute('role', 'listbox'); body.setAttribute('aria-label', fieldName || '选择'); body.tabIndex = 0;
  const desc = doc.createElement(catalog ? 'aside' : 'div'); desc.className = catalog ? 'glass-select-details' : 'glass-select-desc';
  if (catalog) { list.classList.add('catalog'); desc.tabIndex = 0; desc.setAttribute('aria-label', '模型资料'); }
  let search, active, described;
  const groups = [], nodes = [];
  const describe = option => { if (described === option) return; described = option; if (catalog) renderDetails(desc, option); else desc.textContent = option?.dataset.desc || ''; };
  const activate = (node, scroll = false) => {
   active?.classList.remove('active'); active = node;
   for (const control of [button, body, search].filter(Boolean)) control.removeAttribute('aria-activedescendant');
   if (!node) return;
   node.classList.add('active');
   for (const control of [button, body, search].filter(Boolean)) control.setAttribute('aria-activedescendant', node.id);
   const option=options[Number(node.dataset.index)];describe(option); if (scroll) {node.scrollIntoView({ block: 'nearest' });if(option.modelHover)showModelDetails(node,option.modelHover);else hideModelDetails(doc);}
  };
  const item = (option, group) => {
   const index = options.indexOf(option), node = doc.createElement('div');
   node.className = 'glass-select-option'; node.id = id + '-option-' + index; node.setAttribute('role', 'option'); node.dataset.index = String(index);
   node.append(textNode(doc, 'span', 'glass-select-name', option.textContent));
   if (catalog && option.glassCapabilities?.length) node.append(capabilityIcons(doc, option.glassCapabilities));
   if (!catalog && option.dataset.note) node.append(textNode(doc, 'span', 'glass-select-note', option.dataset.note));
   if (!catalog && option.dataset.muted) node.classList.add('muted');
   node.setAttribute('aria-selected', String(index === select.selectedIndex)); if (option.disabled || option.parentElement?.disabled) node.setAttribute('aria-disabled', 'true');
   if(option.modelHover)hoverCard(node,option.modelHover);
   else node.title = catalog ? option.textContent : [option.textContent, option.dataset.note, option.dataset.desc].filter(Boolean).join(' · ');
   node.onclick = () => { if (open?.list === list && option === select.options[index]) choose(index); };
   node.onpointerenter = () => { if(open?.list===list&&node.getAttribute('aria-disabled')!=='true')activate(node); };
   nodes.push(node); group?.items.push(node);
   return node;
  };
  for (const child of select.children) {
   if (child.hidden) continue;
   if (child.tagName === 'OPTGROUP') {
    const shown = [...child.children].filter((o) => !o.hidden); if (!shown.length) continue;
    const collapsible = child.dataset.collapsed === 'true', head = textNode(doc, collapsible ? 'button' : 'div', 'glass-select-group', child.label);
    const group = { head, collapsed: collapsible, collapsible, items: [] }; groups.push(group);
    if (collapsible) { head.type = 'button'; head.setAttribute('aria-expanded', 'false'); head.onclick = () => { group.collapsed = !group.collapsed; filter(); }; }
    body.append(head, ...shown.map(o => item(o, group)));
   } else if (!child.hidden) body.append(item(child));
  }
  function filter() {
   const q = search?.value.trim().toLowerCase() || '';
   for (const node of nodes) { const o = options[Number(node.dataset.index)]; node.hidden = !!q && ![o.textContent, o.value, o.dataset.note, o.dataset.desc].filter(Boolean).join(' ').toLowerCase().includes(q); }
   for (const group of groups) {
    group.head.hidden = !group.items.some(node => !node.hidden);
    if (group.collapsible) group.head.setAttribute('aria-expanded', String(!!q || !group.collapsed));
    if (!q && group.collapsed) for (const node of group.items) node.hidden = true;
   }
   if (!active || active.hidden) activate(null);
   if (!nodes.some(node => !node.hidden)) { empty.hidden = false; describe(null); } else empty.hidden = true;
  }
  const empty = textNode(doc, 'p', 'glass-select-empty', '没有匹配的模型'); empty.hidden = true; body.append(empty);
  if (searchable) {
   search = doc.createElement('input'); search.type = 'search'; search.className = 'glass-select-search'; search.placeholder = catalog ? '搜索模型' : '搜索'; search.setAttribute('aria-label', search.placeholder); search.setAttribute('role', 'combobox'); search.setAttribute('aria-controls', id); search.setAttribute('aria-expanded', 'true');
   search.oninput = filter;
   list.append(search); list.classList.add('searchable');
  }
  if (catalog) { const content = doc.createElement('div'); content.className = 'glass-select-content'; content.append(body, desc); list.append(content); }
  else { list.append(body); if (rich) list.append(desc); }
  if (rich) { list.classList.add('rich'); describe(options[select.selectedIndex]); }
  filter();
  const dialog=button.closest('dialog[open]');
  if(dialog){
   list.popover='manual';
   Object.assign(list.style,{margin:'0',right:'auto',bottom:'auto'});
   dialog.append(list);
   list.showPopover();
  }else doc.body.append(list);
  const dismissClipped = () => close(list.contains(doc.activeElement) && button.checkVisibility({visibilityProperty:true}) && !doc.hidden && doc.body.dataset.visible !== 'false');
  const position = () => {
   const vp = win.visualViewport;
   const vLeft = vp?.offsetLeft || 0, vTop = vp?.offsetTop || 0;
   const vw = vp?.width || win.innerWidth, vh = vp?.height || win.innerHeight;
   const r = button.getBoundingClientRect();
   if (vw < 80 || vh < 60 || !button.isConnected || !button.getClientRects().length || r.right <= vLeft || r.left >= vLeft + vw || r.bottom <= vTop || r.top >= vTop + vh) { dismissClipped(); return; }
   const margin=Math.min(10,Math.max(2,vw/16),Math.max(2,vh/12)), cap=catalog?440:searchable?380:320;
   const natural=catalog?cap:Math.min(cap,Math.max(72,list.scrollHeight+12));
   const measure=side=>{
    const width=Math.max(0,Math.min(vw-margin*2,Math.max(r.width,catalog?(side?920:620):rich?300:180)));
    const left=Math.max(vLeft+margin,Math.min(r.left,vLeft+vw-width-margin)),bottom=Math.min(vTop+vh,menuViewportBottom(doc,left,width))-margin;
    const minTop=vTop+margin;
    const upEdge=Math.min(r.top-6,bottom),above=Math.max(0,upEdge-minTop),below=Math.max(0,bottom-r.bottom-6);
    const needed=Math.min(180,natural);
    const overlay=Math.max(below,above)<needed,up=!overlay&&below<Math.min(catalog?420:320,natural)&&above>below;
    return {width,left,minTop,bottom,overlay,up,upEdge,room:Math.max(0,overlay?bottom-minTop:up?above:below)};
   };
   let sidecar=catalog&&vw>=1000,layout=measure(sidecar);
   if(sidecar&&layout.room<240){sidecar=false;layout=measure(false);}
   const {width,left,minTop,bottom,overlay,up,upEdge,room}=layout;
   const limit=Math.max(0,Math.min(cap,room));
   list.dataset.detail = sidecar ? 'side' : 'dock';
   Object.assign(list.style, { left: left + 'px', width: width + 'px', maxHeight: limit + 'px' });
   if (catalog) list.style.height = limit + 'px';
   const actualH = Math.min(list.offsetHeight, limit || list.offsetHeight);
   const rawTop = overlay ? minTop : up ? upEdge - actualH : r.bottom + 6;
   list.style.top = Math.max(minTop, Math.min(rawTop, Math.max(minTop, bottom - actualH))) + 'px'; list.dataset.side = up ? 'up' : 'down';
  };
  let frame=0;
  const schedule=()=>{if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;if(open?.list===list)position();});};
  const onScroll=event=>{if(!list.contains(event.target))schedule();};
  const IO = typeof win?.IntersectionObserver === 'function' ? win.IntersectionObserver : (typeof globalThis.IntersectionObserver === 'function' ? globalThis.IntersectionObserver : null);
  const intersection=IO?new IO(([entry])=>{if(open?.list===list&&!entry.isIntersecting)dismissClipped();}):null;
  intersection?.observe(button);
  const fields=MO?new MO(()=>{if(open?.list===list&&blocked())close();}):null;
  if(fields)for(let field=select.closest('fieldset');field;field=field.parentElement?.closest('fieldset')){
   fields.observe(field,{attributes:true,attributeFilter:['disabled']});
  }
  const RO = typeof win?.ResizeObserver === 'function' ? win.ResizeObserver : (typeof globalThis.ResizeObserver === 'function' ? globalThis.ResizeObserver : null);
  const size=RO?new RO(schedule):null;size?.observe(list);size?.observe(button);
  doc.addEventListener('scroll',onScroll,{capture:true,passive:true});
  doc.addEventListener('workspace-menu-clearance',schedule);
  win.addEventListener('resize',schedule);
  win.visualViewport?.addEventListener('resize',schedule);
  win.visualViewport?.addEventListener('scroll',schedule);
  const stopTracking=()=>{
   fields?.disconnect();intersection?.disconnect();size?.disconnect();win.cancelAnimationFrame(frame);
   doc.removeEventListener('workspace-menu-clearance',schedule);
   doc.removeEventListener('scroll',onScroll,true);win.removeEventListener('resize',schedule);
   win.visualViewport?.removeEventListener('resize',schedule);
   win.visualViewport?.removeEventListener('scroll',schedule);
  };
  open = { list, body, button, select, choose, activate, stopTracking, visible: () => nodes.filter(n => !n.hidden && n.getAttribute('aria-disabled') !== 'true'), current: () => active };
  position();
  if(open?.list!==list)return;
  button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-controls', id);
  const selected = open.visible().find(n => n.getAttribute('aria-selected') === 'true') || open.visible()[0]; activate(selected);
  win.requestAnimationFrame(() => { if (open?.list !== list) return; list.classList.add('shown'); active?.scrollIntoView({ block: 'nearest' }); (search || body).focus({ preventScroll: true }); });
 }
 button.addEventListener('click', () => { if (open?.button === button) close(true); else show(); });
 button.addEventListener('keydown', event => {
  if (open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault(); show();
  if (open?.button === button && ['Home', 'End'].includes(event.key)) { const items = open.visible(); open.activate(event.key === 'Home' ? items[0] : items.at(-1), true); }
 });
 sync();
 return () => {
  if (open?.select === select) close();
  observer?.disconnect();
  select.removeEventListener('change', sync);
  selectSync.delete(select);
  delete select.value;
  delete select.selectedIndex;
  select.classList.remove('glass-select-native');
  select.removeAttribute('aria-hidden');
  if (prevTabIndex === null) select.removeAttribute('tabindex');
  else select.setAttribute('tabindex', prevTabIndex);
  delete select.dataset.glass;
  button.remove();
 };
}

// AI-NODE: lib.select | 选框装配 | export function setupGlassSelects | appearance.halo, eyra.model, foundation.select
export function setupGlassSelects(root) {
 if (!root || roots.has(root)) return () => {};
 roots.add(root);
 const win = root.ownerDocument?.defaultView || globalThis;
 const perSelect = new Map();
 const addSelect = select => {
  if (perSelect.has(select)) return;
  const dispose = enhance(select);
  if (typeof dispose === 'function') perSelect.set(select, dispose);
 };
 const removeSelect = select => {
  const dispose = perSelect.get(select);
  if (!dispose) return;
  if (select.isConnected && root.contains(select)) return;
  perSelect.delete(select);
  try { dispose(); } catch {}
 };
 for (const select of root.querySelectorAll('select')) addSelect(select);
 const MO = typeof win?.MutationObserver === 'function' ? win.MutationObserver : (typeof globalThis.MutationObserver === 'function' ? globalThis.MutationObserver : null);
 const rootObserver = MO ? new MO(records => {
  if (open && !open.select.isConnected) close();
  let removed = null;
  let pending = null;
  for (const r of records) {
   for (const node of r.removedNodes || []) {
    if (node.nodeType !== 1) continue;
    if (node.tagName === 'SELECT') (removed ||= []).push(node);
    else if (node.getElementsByTagName) {
     const list = node.getElementsByTagName('select');
     for (let i = 0; i < list.length; i++) (removed ||= []).push(list[i]);
    }
   }
   for (const node of r.addedNodes || []) {
    if (node.nodeType !== 1) continue;
    if (node.tagName === 'SELECT' && !node.dataset.glass) (pending ||= []).push(node);
    else if (node.childElementCount && node.getElementsByTagName) {
     const list = node.getElementsByTagName('select');
     for (let i = 0; i < list.length; i++) if (!list[i].dataset.glass) (pending ||= []).push(list[i]);
    }
   }
  }
  if (removed) for (const select of removed) removeSelect(select);
  if (pending) for (const select of pending) addSelect(select);
 }) : null;
 rootObserver?.observe(root, { childList: true, subtree: true });
 const onClose = () => { if (open && root.contains(open.select)) close(); };
 root.addEventListener('close', onClose, true);
 const disposeRoot = () => {
  rootObserver?.disconnect();
  root.removeEventListener('close', onClose, true);
  for (const dispose of [...perSelect.values()]) { try { dispose(); } catch {} }
  perSelect.clear();
  roots.delete(root);
 };
 if (listening) return disposeRoot;
 listening = true;
 document.addEventListener('pointerdown', event => { if (open && !open.list.contains(event.target) && !open.button.contains(event.target)) close(); }, true);
 document.addEventListener('focusin', event => { if (open && !open.list.contains(event.target) && !open.button.contains(event.target)) close(); });
 document.addEventListener('keydown', event => {
  if (!open) return;
  if(event.key==='Tab'&&!event.defaultPrevented&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
   const stops=[...open.list.querySelectorAll('input,button,a[href],[tabindex]')].filter(node=>node.tabIndex>=0&&!node.disabled&&node.checkVisibility({checkVisibilityCSS:true}));
   // The list lives at the end of the document. Resume native tab order at
   // the trigger only when leaving its last (or first) internal focus stop.
   if(!open.list.contains(event.target)||event.target===(event.shiftKey?stops[0]:stops.at(-1)))close(true);
   return;
  }
  if(event.key!=='Escape'&&event.target.closest('.glass-select-group,.glass-select-details'))return;
  menuKey(event,{items:()=>open.visible(),current:()=>open.current(),activate:node=>open.activate(node,true),wrap:false,onEscape:()=>close(true),onEnter:node=>open.choose(Number(node.dataset.index))});
 }, true);
 const hide=()=>close();
 window.addEventListener('blur',hide);
 document.addEventListener('visibilitychange',hide);document.addEventListener('workspace-view-before-change',hide);
 if (MO && typeof document !== 'undefined' && document.body) {
  new MO(()=>{if(open&&(document.hidden||document.body.dataset.visible==='false'||!open.button.checkVisibility({checkVisibilityCSS:true})))close();}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','data-visible']});
 }
 return disposeRoot;
}
