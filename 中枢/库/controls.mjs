import { icons } from './icons.mjs';

export function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const svgNS = 'http://www.w3.org/2000/svg';
export function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, values] of icons[name]) {
    const node = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(values)) node.setAttribute(key, value);
    svg.append(node);
  }
  return svg;
}

export function iconButton(glyph, label, { id, tip = true, className = '' } = {}) {
  const node = el('button', ('station-round ' + className).trim());
  node.type = 'button';
  if (id) node.id = id;
  node.append(icon(glyph));
  setIconLabel(node, label, tip);
  return node;
}

export function setIconLabel(node, label, tip = 'tip' in node.dataset) {
  node.setAttribute('aria-label', label);
  if (tip) node.dataset.tip = label;
}

export function actionButton(text, { primary = false, submit = false, glyph } = {}) {
  const node = el('button', 'station-action' + (primary ? ' station-primary' : ''));
  node.type = submit ? 'submit' : 'button';
  if (glyph) node.append(icon(glyph));
  node.append(el('span', '', text));
  return node;
}

export function tabBar(root, entries, onSelect, { iconsOnly = false, vertical = false } = {}) {
  root.setAttribute('role', 'tablist');
  if (vertical) root.setAttribute('aria-orientation', 'vertical');
  const tabs = new Map(entries.map(([key, label, glyph, panel]) => {
    const tab = iconsOnly ? iconButton(glyph, label, { tip: false }) : actionButton(label, { glyph });
    tab.id = root.id + '-' + key;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel);
    tab.onclick = () => select(key);
    root.append(tab);
    return [key, tab];
  }));
  function select(key, focus = false) {
    if (!tabs.has(key)) return;
    for (const [value, tab] of tabs) {
      const current = value === key;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
    }
    onSelect(key, tabs.get(key));
    if (focus) {
      tabs.get(key).focus({ preventScroll: true });
      tabs.get(key).scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  root.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const list = [...tabs], index = list.findIndex(([, tab]) => tab === event.target);
    if (index < 0) return;
    event.preventDefault();
    const last = list.length - 1, back = ['ArrowLeft', 'ArrowUp'].includes(event.key);
    select(list[event.key === 'Home' ? 0 : event.key === 'End' ? last : (index + (back ? last : 1)) % list.length][0], true);
  });
  return { select, tab: key => tabs.get(key) };
}

export function field(label, input) {
  const node = el('label', 'station-field');
  node.append(el('span', 'station-field-name', label), input);
  return node;
}

export function rangeField(label, { min, max, step = 1, unit = '' }, change) {
  const input = el('input');
  Object.assign(input, { type: 'range', min, max, step });
  input.setAttribute('aria-label', label);
  const numeric = el('input');
  Object.assign(numeric, { type: 'number', min, max, step });
  numeric.setAttribute('aria-label', label + '数值');
  const node = el('div', 'station-range');
  const controls = el('div', 'station-range-controls');
  const amount = el('span', 'station-range-amount');
  const suffix = el('span', '', unit);
  suffix.setAttribute('aria-hidden', 'true');
  amount.append(numeric, suffix);
  controls.append(input, amount);
  node.append(el('span', 'station-field-name', label), controls);
  function set(value) {
    input.value = String(value);
    numeric.value = input.value;
    input.style.setProperty('--fill', ((Number(input.value) - min) / (max - min) * 100) + '%');
  }
  input.oninput = () => { set(input.valueAsNumber); change?.(input.valueAsNumber); };
  numeric.onchange = () => {
    const value = numeric.valueAsNumber;
    set(Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : input.valueAsNumber);
    change?.(input.valueAsNumber);
  };
  return { node, set, value: () => input.valueAsNumber };
}

export function createDialog(title) {
  const dialog = el('dialog', 'station-dialog'), heading = el('h2', '', title);
  const header = el('header', 'station-dialog-head'), body = el('div', 'station-dialog-body');
  const close = iconButton('x', '关闭', { tip: false });
  dialog.setAttribute('aria-label', title);
  close.onclick = () => dialog.close();
  header.append(heading, close);
  dialog.append(header, body);
  document.body.append(dialog);
  let opener, outside = false, returnFocus = true;
  const outsideBounds = event => {
    const r = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom);
  };
  dialog.onpointerdown = event => { outside = outsideBounds(event); };
  dialog.onclick = event => { if (outside && outsideBounds(event)) dialog.close(); outside = false; };
  dialog.onclose = () => {
    const active = document.activeElement;
    dialog.remove();
    if (returnFocus && opener?.isConnected && opener.checkVisibility() &&
        (!active || active === document.body || active === opener || dialog.contains(active))) opener.focus({ preventScroll: true });
  };
  return { body, dialog, show(target = document.activeElement) { opener = target; dialog.showModal(); },
    close(restore = true) { returnFocus = restore; dialog.close(); } };
}

function place(layer, anchor, gap = 8, edge = 12) {
  const r = anchor.getBoundingClientRect(), box = layer.getBoundingClientRect();
  const left = Math.max(edge, Math.min(r.left, innerWidth - box.width - edge));
  const down = innerHeight - r.bottom - gap - edge, up = r.top - gap - edge;
  const below = down >= box.height || down >= up;
  layer.style.maxHeight = Math.max(36, below ? down : up) + 'px';
  layer.style.left = left + 'px';
  layer.style.top = (below ? r.bottom + gap : Math.max(edge, r.top - gap - Math.min(up, box.height))) + 'px';
}

export function menuFor(trigger) {
  const list = el('div', 'station-menu');
  list.id = trigger.id + '-menu';
  list.popover = 'auto';
  list.setAttribute('role', 'menu');
  list.setAttribute('aria-label', trigger.getAttribute('aria-label'));
  trigger.setAttribute('aria-controls', list.id);
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  document.body.append(list);
  const opened = () => list.matches(':popover-open');
  const hide = () => { if (opened()) list.hidePopover(); };
  const actions = () => [...list.querySelectorAll('button')];
  list.addEventListener('toggle', () => trigger.setAttribute('aria-expanded', String(opened())));
  list.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); hide(); trigger.focus(); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = actions(), length = buttons.length, index = buttons.indexOf(document.activeElement);
    if (!length) return;
    event.preventDefault();
    buttons[event.key === 'Home' ? 0 : event.key === 'End' ? length - 1 : (index + (event.key === 'ArrowUp' ? length - 1 : 1)) % length].focus();
  });
  window.addEventListener('resize', hide);
  return {
    hide,
    toggle(items) {
      if (opened()) { hide(); trigger.focus(); return; }
      list.style.maxHeight = '';
      list.replaceChildren(...items.map(({ label, glyph, content, choose }) => {
        const item = actionButton(label, { glyph });
        item.setAttribute('role', 'menuitem');
        if (content) item.prepend(content);
        item.onclick = () => { hide(); trigger.focus({ preventScroll: true }); choose(); };
        return item;
      }));
      list.showPopover({ source: trigger });
      place(list, trigger);
      actions()[0]?.focus({ preventScroll: true });
    },
  };
}

export function installTips() {
  const layer = el('div', 'station-tip');
  layer.popover = 'manual';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  let timer, anchor;
  function hide() {
    clearTimeout(timer);
    anchor = null;
    if (layer.matches(':popover-open')) layer.hidePopover();
  }
  function show(node) {
    if (!node || node === anchor || node.disabled) return;
    hide();
    anchor = node;
    timer = setTimeout(() => {
      if (!node.checkVisibility() || (!node.matches(':hover,:focus-visible'))) return;
      layer.textContent = node.dataset.tip;
      layer.showPopover();
      layer.style.maxHeight = '';
      place(layer, node, 6);
    }, 450);
  }
  document.addEventListener('pointerover', event => {
    if (event.pointerType !== 'touch') show(event.target.closest('[data-tip]'));
  });
  document.addEventListener('pointerout', event => {
    if (anchor && !anchor.contains(event.relatedTarget) && !anchor.matches(':focus-visible')) hide();
  });
  document.addEventListener('focusin', event => { if (event.target.matches('[data-tip]:focus-visible')) show(event.target); });
  document.addEventListener('focusout', event => { if (event.target === anchor && !anchor.matches(':hover')) hide(); });
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  document.addEventListener('scroll', hide, true);
}
