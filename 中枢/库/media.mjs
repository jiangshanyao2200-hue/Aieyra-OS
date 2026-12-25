import { mountHaloInstrument, paintHaloState } from './instrument.mjs';
import { actionButton, createDialog, el, field, iconButton } from './controls.mjs';

export function mediaSource(catalog, value) {
  if (typeof value === 'string' && /^data:image\/(?:jpeg|webp|png);base64,/.test(value)) return value;
  const item = catalog.find(item => item.id === value);
  return item ? new URL('./媒体/官方/' + item.file, import.meta.url).href : '';
}

export function avatar(node, { name, source, ring = true, state = 'idle', live = false }) {
  node.classList.add(ring ? 'role-ring' : 'station-avatar');
  if (ring) {
    mountHaloInstrument(node);
    node.dataset.haloLive = String(live);
    paintHaloState(node, state);
  }
  let face = node.querySelector('.role-face');
  if (!face) {
    face = el('span', 'role-face');
    face.setAttribute('aria-hidden', 'true');
    node.append(face);
  }
  const first = Array.from(name || '?')[0];
  if (face.dataset.source === source && face.dataset.initial === first) return node;
  face.dataset.source = source;
  face.dataset.initial = first;
  face.textContent = first;
  if (source) {
    const img = el('img');
    img.alt = '';
    img.src = source;
    img.onerror = () => img.remove();
    face.append(img);
  }
  return node;
}

const settingFonts = {
  system: 'system-ui, "Segoe UI", sans-serif',
  inter: '"Aieyra Inter", "Aieyra Noto Sans SC", sans-serif',
  noto: '"Aieyra Noto Sans SC", system-ui, sans-serif',
};
export function applyLook(node, look) {
  const rules = { 'chat-size': look.textSize + 'px', 'chat-line': look.lineHeight, 'chat-spacing': look.space + 'px',
    'chat-width': look.width + 'px', 'eyra-size': look.eyraSize + 'px', 'user-size': look.userSize + 'px',
    'chat-font': settingFonts[look.font], 'chat-ink': look.color };
  for (const [name, value] of Object.entries(rules)) node.style.setProperty('--' + name, String(value));
  node.classList.toggle('reduce-motion', !look.motion);
}

function cropImage(source, category) {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onerror = () => reject(Error('无法读取这张图片。'));
    picture.onload = () => {
      const { body, dialog, show, close } = createDialog('调整图片');
      dialog.classList.add('station-crop');
      const square = category === 'avatar', preview = el('canvas');
      preview.width = square ? 400 : 640;
      preview.height = square ? 400 : 360;
      preview.tabIndex = 0;
      preview.autofocus = true;
      preview.setAttribute('aria-label', '图片构图');
      const stage = el('div', 'crop-stage' + (square ? ' crop-round' : ''));
      stage.append(preview);
      const actions = el('div', 'station-actions');
      const cancel = actionButton('取消'), apply = actionButton('使用', { primary: true });
      actions.append(cancel, apply);
      body.append(stage, actions);
      let zoom = 1, x = 0, y = 0, drag, chosen = null;
      const ctx = preview.getContext('2d');
      const frame = { w: preview.width, h: preview.height };
      const cover = Math.max(frame.w / picture.naturalWidth, frame.h / picture.naturalHeight);
      function draw() {
        const scale = cover * zoom, w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
        const dx = (w - frame.w) / 2, dy = (h - frame.h) / 2;
        x = Math.max(-dx, Math.min(dx, x));
        y = Math.max(-dy, Math.min(dy, y));
        ctx.clearRect(0, 0, frame.w, frame.h);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(picture, x - dx, y - dy, w, h);
      }
      function scale(next) {
        next = Math.max(1, Math.min(8, next));
        x *= next / zoom;
        y *= next / zoom;
        zoom = next;
        draw();
      }
      preview.onpointerdown = event => {
        if (event.button !== 0) return;
        drag = [event.clientX, event.clientY];
        preview.setPointerCapture(event.pointerId);
      };
      preview.onpointermove = event => {
        if (!drag) return;
        const ratio = frame.w / preview.getBoundingClientRect().width;
        x += (event.clientX - drag[0]) * ratio;
        y += (event.clientY - drag[1]) * ratio;
        drag = [event.clientX, event.clientY];
        draw();
      };
      preview.onlostpointercapture = () => { drag = null; };
      preview.addEventListener('wheel', event => { event.preventDefault(); scale(zoom * (event.deltaY < 0 ? 1.1 : .91)); }, { passive: false });
      preview.onkeydown = event => {
        const shifts = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] };
        if (event.key in shifts) {
          event.preventDefault();
          x += shifts[event.key][0]; y += shifts[event.key][1]; draw();
        } else if (['+', '=', '-'].includes(event.key)) { event.preventDefault(); scale(zoom * (event.key === '-' ? .9 : 1.1)); }
      };
      apply.onclick = () => {
        chosen = preview.toDataURL('image/webp', .93);
        close();
      };
      cancel.onclick = () => close();
      dialog.addEventListener('close', () => resolve(chosen), { once: true });
      draw();
      show();
      preview.focus();
    };
    picture.src = source;
  });
}

export function mediaField(label, catalog, category, { onChange, allowNone = false } = {}) {
  const wrap = el('div', 'station-media-field'), pick = el('select', 'station-input'), input = el('input');
  const choice = (value, label) => new Option(label, value);
  if (allowNone) pick.add(choice('', '无'));
  for (const item of catalog.filter(item => item.category === category)) pick.add(choice(item.id, item.title));
  pick.add(choice('custom', '自定义图片'));
  pick.options[pick.options.length - 1].hidden = true;
  pick.options[pick.options.length - 1].disabled = true;
  const custom = iconButton('image', '选择图片');
  const controls = el('div', 'station-media-controls');
  const error = el('small', 'station-error');
  error.setAttribute('role', 'status');
  error.hidden = true;
  Object.assign(input, { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/bmp', hidden: true });
  controls.append(field(label, pick), custom);
  wrap.append(controls, input, error);
  let current = '', live = false;
  function set(value) {
    current = value || '';
    pick.value = current.startsWith('data:') ? 'custom' : current;
    if (pick.selectedIndex < 0) pick.selectedIndex = 0;
  }
  pick.onchange = () => { set(pick.value); error.hidden = true; onChange?.(current); };
  custom.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    input.value = '';
    if (!file || live) return;
    error.hidden = true;
    let url;
    try {
      if (file.size > 24_000_000) throw Error('图片不能超过 24 MB。');
      live = true;
      url = URL.createObjectURL(file);
      const value = await cropImage(url, category);
      if (value && wrap.isConnected) { set(value); onChange?.(current); }
    } catch (failure) { error.textContent = failure.message; error.hidden = false; }
    finally { if (url) URL.revokeObjectURL(url); live = false; }
  };
  return { node: wrap, set, value: () => current };
}
