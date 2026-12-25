import { actionButton, el, field, rangeField, tabBar } from '../中枢/库/controls.mjs';
import { applyLook, avatar, mediaField, mediaSource } from '../中枢/库/media.mjs';
import { messageRow } from '../中枢/库/conversation.mjs';

const pages = [
  ['profile', '个人', 'user-round'],
  ['appearance', '外观', 'palette'],
  ['connection', '模型连接', 'plug'],
  ['requests', '请求记录', 'receipt-text'],
  ['prompt', '提示词', 'file-text'],
];

function textInput(properties) {
  return Object.assign(el('input', 'station-input'), properties);
}

function section(form, title) {
  const section = el('section', 'setting-section');
  if (title) section.append(el('h2', '', title));
  form.append(section);
  return section;
}

function saveForm(form, save, secondary) {
  const actions = el('footer', 'station-actions setting-actions'), status = el('span', 'setting-status'), button = actionButton('保存', { primary: true, submit: true });
  status.setAttribute('role', 'status');
  actions.append(status);
  if (secondary) actions.append(secondary);
  actions.append(button);
  form.append(actions);
  form.addEventListener('input', () => { status.textContent = ''; status.classList.remove('station-error'); });
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled) return;
    status.textContent = '';
    button.disabled = true;
    try { await save(); status.textContent = '已保存'; }
    catch (error) { status.textContent = error.message; status.classList.add('station-error'); }
    finally { button.disabled = false; }
  };
  return status;
}

function profileForm(panel, read, act) {
  const form = el('form', 'settings-form'), identity = section(form, '头像与名字'), pair = el('div', 'profile-pair');
  const { media, defaults } = read(), controls = {};
  const identities = [['你的名字', 'name', 'userAvatar'], ['Eyra 的名字', 'eyraName', 'eyraAvatar']];
  for (const [label, key, avatarKey] of identities) {
    const group = el('div', 'profile-identity');
    const portrait = el('span', 'profile-portrait'), fields = el('div', 'profile-fields');
    const name = textInput({ maxLength: defaults.limits.name, autocomplete: 'off' });
    const image = mediaField('头像', media, 'avatar', { onChange: paint });
    function paint() { avatar(portrait, { name: name.value, source: mediaSource(media, image.value()), live: avatarKey === 'eyraAvatar' }); }
    controls[key] = { value: () => name.value, set: value => { name.value = value; paint(); } };
    controls[avatarKey] = { value: image.value, set: value => { image.set(value); paint(); } };
    name.addEventListener('input', paint);
    fields.append(field(label, name), image.node);
    group.append(portrait, fields);
    pair.append(group);
  }
  identity.append(pair);
  const backdrop = section(form, '背景'), preview = el('div', 'profile-background');
  const previewImage = el('div'), previewChat = el('div', 'profile-background-chat', '聊天');
  preview.append(previewImage, previewChat);
  preview.setAttribute('aria-hidden', 'true');
  const backFields = el('div', 'background-fields'), backControls = el('div', 'setting-grid');
  const image = mediaField('背景图片', media, 'background', { onChange: paintPreview, allowNone: true });
  controls.background = image;
  backFields.append(image.node, backControls);
  backdrop.append(preview, backFields);
  for (const [key, label, max, unit] of [
    ['backgroundBlur', '整体模糊', 24, 'px'], ['backgroundShade', '整体遮罩', 85, '%'],
    ['chatBlur', '聊天模糊', 24, 'px'], ['chatShade', '聊天遮罩', 70, '%'],
  ]) {
    controls[key] = rangeField(label, { min: 0, max, unit }, paintPreview);
    backControls.append(controls[key].node);
  }
  function paintPreview() {
    const source = mediaSource(media, image.value());
    preview.style.setProperty('--sample-image', source ? 'url("' + source + '")' : 'none');
    preview.style.setProperty('--sample-blur', controls.backgroundBlur?.value() + 'px');
    preview.style.setProperty('--sample-shade', String((controls.backgroundShade?.value() || 0) / 100));
    preview.style.setProperty('--sample-chat', controls.chatBlur?.value() + 'px');
    preview.style.setProperty('--sample-chat-shade', String((controls.chatShade?.value() || 0) / 100));
  }
  function sync() {
    for (const [key, control] of Object.entries(controls)) control.set(read().profile[key]);
    paintPreview();
  }
  saveForm(form, async () => {
    await act('profile.save', Object.fromEntries(Object.entries(controls).map(([key, item]) => [key, item.value()])));
    sync();
  });
  sync();
  panel.append(form);
}

function appearanceForm(panel, read, act) {
  const form = el('form', 'settings-form'), sample = el('div', 'appearance-sample');
  sample.setAttribute('aria-hidden', 'true');
  form.append(sample);
  const textSection = section(form, '聊天正文'), type = el('div', 'setting-grid');
  const font = el('select', 'station-input');
  for (const [value, label] of [['system', '跟随系统'], ['inter', 'Inter ＋ Noto Sans SC'], ['noto', 'Noto Sans SC']]) font.add(new Option(label, value));
  const color = textInput({ type: 'color' }), colorLine = el('span', 'station-input setting-color'), hex = el('span');
  hex.setAttribute('aria-hidden', 'true');
  colorLine.append(color, hex);
  type.append(field('字体', font), field('字体颜色', colorLine));
  const sliders = {}, grid = el('div', 'setting-grid');
  textSection.append(type, grid);
  for (const [key, label, min, max, step, unit] of [
    ['textSize', '正文字号', 13, 24, 1, 'px'], ['lineHeight', '行高', 1.3, 2.1, .05, ''],
    ['space', '消息间距', 12, 44, 1, 'px'], ['width', '聊天宽度', 520, 1060, 10, 'px'],
    ['eyraSize', 'Eyra 头像', 42, 122, 1, 'px'], ['userSize', '用户头像', 36, 108, 1, 'px'],
  ]) {
    const control = rangeField(label, { min, max, step, unit }, paint);
    sliders[key] = control;
    grid.append(control.node);
  }
  const motion = el('input', 'station-switch');
  Object.assign(motion, { type: 'checkbox', role: 'switch' });
  const animation = el('label', 'setting-switch');
  animation.append(el('span', '', '界面动效'), motion);
  section(form, '').append(animation);
  font.onchange = color.oninput = motion.onchange = paint;
  function draft() {
    return {
      ...Object.fromEntries(Object.entries(sliders).map(([key, control]) => [key, control.value()])),
      font: font.value, color: color.value, motion: motion.checked,
    };
  }
  function paint() { hex.textContent = color.value.toUpperCase(); applyLook(sample, draft()); }
  function load(newValue) {
    for (const [key, control] of Object.entries(sliders)) control.set(newValue[key]);
    font.value = newValue.font; color.value = newValue.color; motion.checked = newValue.motion;
    paint();
  }
  let previewProfile;
  function update() {
    const { profile, media } = read(), signature = JSON.stringify([profile.name, profile.eyraName, profile.userAvatar, profile.eyraAvatar]);
    if (signature === previewProfile) return;
    previewProfile = signature;
    sample.replaceChildren(
      messageRow({ name: profile.name, source: mediaSource(media, profile.userAvatar), text: '晚安，明天见。', author: 'user', preview: true }),
      messageRow({ name: profile.eyraName, source: mediaSource(media, profile.eyraAvatar), text: '晚安。明天见。', author: 'eyra', preview: true }),
    );
  }
  const reset = actionButton('恢复默认');
  const status = saveForm(form, async () => { await act('appearance.save', draft()); load(read().appearance); }, reset);
  reset.onclick = () => { load(read().defaults.appearance); status.textContent = ''; };
  load(read().appearance);
  update();
  panel.append(form);
  return update;
}

function connectionForm(panel, read, act) {
  const form = el('form', 'settings-form'), connection = section(form, ''), endpoint = textInput({
    type: 'text', inputMode: 'url', placeholder: 'http://127.0.0.1:11434/v1', maxLength: 500, autocomplete: 'off', spellcheck: false,
  }), model = textInput({ type: 'text', maxLength: 150, placeholder: '输入模型 ID', autocomplete: 'off', spellcheck: false }),
    key = textInput({ type: 'password', maxLength: 4096, autocomplete: 'off', spellcheck: false });
  const fields = el('div', 'connection-fields'), keyLine = el('div', 'connection-key');
  const clear = actionButton('移除密钥');
  let clearKey = false;
  function load() {
    const saved = read().connection;
    endpoint.value = saved.endpoint;
    model.value = saved.model;
    key.value = '';
    clearKey = false;
    clear.hidden = !saved.hasKey;
    clear.setAttribute('aria-pressed', 'false');
    clear.firstElementChild.textContent = '移除密钥';
    key.placeholder = saved.hasKey ? '已保存' : '可选';
  }
  clear.onclick = () => {
    clearKey = !clearKey;
    clear.setAttribute('aria-pressed', String(clearKey));
    clear.firstElementChild.textContent = clearKey ? '保留密钥' : '移除密钥';
    key.placeholder = clearKey ? '保存后移除' : '已保存';
    if (clearKey) key.value = '';
  };
  keyLine.append(key, clear);
  key.id = 'connection-secret';
  const keyField = el('div', 'station-field'), keyLabel = el('label', 'station-field-name', 'API 密钥');
  keyLabel.htmlFor = key.id;
  keyField.append(keyLabel, keyLine);
  fields.append(field('兼容 OpenAI 的地址', endpoint), field('Eyra 模型', model), keyField);
  connection.append(fields);
  saveForm(form, async () => {
    await act('connection.save', { endpoint: endpoint.value, model: model.value, key: key.value, clearKey });
    load();
  });
  load();
  panel.append(form);
}

function promptForm(panel, read, act) {
  const form = el('form', 'settings-form'), view = section(form, ''), input = el('textarea', 'station-input prompt-editor');
  const initial = read();
  Object.assign(input, { rows: 9, value: initial.prompt, maxLength: initial.defaults.limits.prompt });
  const [min, max] = initial.defaults.limits.context;
  const context = rangeField('上下文上限', { min: min / 1000, max: max / 1000, unit: '千字' });
  context.set(initial.context / 1000);
  view.append(field('Eyra 系统提示词', input), context.node);
  const reset = actionButton('恢复默认');
  const status = saveForm(form, async () => {
    await act('prompt.save', { prompt: input.value, context: context.value() * 1000 });
    input.value = read().prompt;
    context.set(read().context / 1000);
  }, reset);
  reset.onclick = () => { input.value = initial.defaults.prompt; input.focus(); status.textContent = ''; };
  panel.append(form);
}

function requestView(panel, read) {
  const list = el('div', 'request-list'), empty = el('p', 'muted', '还没有请求记录');
  const table = el('table'), heading = table.createTHead().insertRow(), body = table.createTBody();
  for (const label of ['时间', '会话', '模型', '状态', '耗时']) {
    const cell = el('th', '', label);
    cell.scope = 'col';
    heading.append(cell);
  }
  list.append(table); panel.append(empty, list);
  const time = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const names = { pending: '等待中', complete: '完成', stopped: '已停止', failed: '未完成' };
  let fingerprint;
  function update() {
    const { requests } = read();
    const signature = JSON.stringify(requests);
    if (fingerprint === signature) return;
    fingerprint = signature;
    empty.hidden = Boolean(requests.length); list.hidden = !requests.length;
    body.replaceChildren(...requests.map(request => {
      const row = el('tr');
      row.dataset.status = request.status;
      const values = [time.format(request.at), request.label, request.model, names[request.status],
        Number.isFinite(request.elapsed) ? (request.elapsed / 1000).toLocaleString('zh-CN', { maximumFractionDigits: 2 }) + ' 秒' : ''];
      for (const value of values) row.append(el('td', '', value));
      return row;
    }));
  }
  update();
  return update;
}

export function createSettings(root, { read, act }) {
  const rail = el('aside', 'settings-rail'), tabs = el('div', 'settings-tabs');
  tabs.id = 'settings-tabs';
  tabs.setAttribute('aria-label', '设置分类');
  rail.append(tabs);
  const main = el('div', 'settings-main');
  main.id = 'settings-body';
  const panels = new Map();
  for (const [id, title] of pages) {
    const panel = el('section', 'setting-page');
    panel.id = 'settings-' + id;
    panel.hidden = true;
    panel.tabIndex = -1;
    panel.setAttribute('role', 'tabpanel');
    panel.append(el('h1', '', title));
    panels.set(id, panel);
    main.append(panel);
  }
  root.append(rail, main);
  profileForm(panels.get('profile'), read, act);
  const updateAppearance = appearanceForm(panels.get('appearance'), read, act);
  connectionForm(panels.get('connection'), read, act);
  const updateRequests = requestView(panels.get('requests'), read);
  promptForm(panels.get('prompt'), read, act);
  let selected = 'profile';
  const positions = new Map();
  const bar = tabBar(tabs, pages.map(([id, title, glyph]) => [id, title, glyph, 'settings-' + id]), (id, button) => {
    if (id !== selected) positions.set(selected, main.scrollTop);
    const switched = id !== selected;
    selected = id;
    for (const [name, panel] of panels) panel.hidden = id !== name;
    panels.get(id).setAttribute('aria-labelledby', button.id);
    if (switched) main.scrollTop = positions.get(id) || 0;
  }, { vertical: true });
  function orient() {
    tabs.setAttribute('aria-orientation', matchMedia('(max-width: 660px)').matches ? 'horizontal' : 'vertical');
  }
  window.addEventListener('resize', orient);
  orient();
  bar.select(selected);
  return {
    show(key = selected, focus) { bar.select(key, focus); },
    update() { updateAppearance(); updateRequests(); },
  };
}
