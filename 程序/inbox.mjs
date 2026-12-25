import { actionButton, createDialog, el, field, iconButton, menuFor, tabBar } from '../中枢/库/controls.mjs';
import { avatar, mediaField, mediaSource } from '../中枢/库/media.mjs';
import { identityFor } from './home.mjs';

const $ = id => document.getElementById(id);
const labels = { sessions: '会话', people: '联系人', groups: '群聊' };

export function createDrawer({ read, act, enterHome }) {
  const aside = $('home-inbox'), head = aside.querySelector('.session-drawer-head'), content = $('drawer-content');
  const title = $('drawer-title'), tabs = $('drawer-tabs');
  const add = iconButton('plus', '新建', { id: 'sd-new', tip: false });
  head.prepend(add);
  const menu = menuFor(add);
  const notice = el('p', 'station-error drawer-error'), list = el('div', 'drawer-list');
  notice.hidden = true;
  notice.setAttribute('role', 'status');
  const entries = [
    ['sessions', labels.sessions, 'messages-square', 'drawer-sessions'],
    ['people', labels.people, 'user-round', 'drawer-people'],
    ['groups', labels.groups, 'users-round', 'drawer-groups'],
  ];
  const panels = new Map(entries.map(([id, label, , panelId]) => {
    const pane = el('section', 'drawer-panel');
    pane.id = panelId;
    pane.hidden = true;
    pane.setAttribute('aria-label', label);
    pane.setAttribute('role', 'tabpanel');
    pane.tabIndex = -1;
    content.append(pane);
    return [id, pane];
  }));
  let tab = 'sessions', fingerprint = '';
  function paintTitle(text, animate = true) {
    if (title.textContent === text) return;
    title.getAnimations().forEach(animation => animation.cancel());
    title.textContent = text;
    if (animate && !document.body.classList.contains('reduce-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      title.animate([{ opacity: .52, translate: '0 3px' }, { opacity: 1, translate: '0 0' }],
        { duration: 160, easing: 'ease-out' });
    }
  }
  function showError(failure) {
    notice.textContent = String(failure?.message || '');
    notice.hidden = !notice.textContent;
  }
  const bar = tabBar(tabs, entries, (key, button) => {
    if (tab !== key) menu.hide();
    tab = key;
    paintTitle(labels[key]);
    add.setAttribute('aria-label', tab === 'sessions' ? '开始对话' : tab === 'people' ? '新建联系人' : '新建群聊');
    for (const [id, pane] of panels) pane.hidden = key !== id;
    const active = panels.get(key);
    active.setAttribute('aria-labelledby', button.id);
    active.append(notice, list);
    showError();
    update(read());
  }, { iconsOnly: true });
  for (const [key, label] of entries) bar.tab(key).addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') paintTitle(label);
  });
  tabs.addEventListener('pointerleave', () => paintTitle(labels[tab]));
  const face = (state, avatarId, name) => avatar(el('span', 'drawer-avatar'), { name, source: mediaSource(state.media, avatarId) });
  function activate(kind, id) {
    showError();
    void act(kind, { id }).then(enterHome).catch(showError);
  }
  function choose(items) {
    menu.toggle(items);
  }
  add.onclick = () => {
    const state = read();
    if (tab === 'people') return editRecord('person');
    if (tab === 'groups') return editRecord('group');
    choose([
      ...state.contacts.map(person => ({ label: person.name, content: face(state, person.avatar, person.name),
        choose: () => activate('person.open', person.id) })),
      { label: '新建联系人', glyph: 'plus', choose: () => editRecord('person') },
    ]);
  };
  function editRecord(kind, item) {
    const state = read(), isGroup = kind === 'group';
    const { body, dialog, show, close } = createDialog(isGroup ? (item ? '群聊资料' : '新建群聊') : (item ? '联系人资料' : '新建联系人'));
    const form = el('form', 'record-form'), display = el('span', 'record-avatar');
    dialog.classList.add('record-editor');
    const name = el('input', 'station-input'), memo = el('textarea', 'station-input'), inline = el('div', 'record-identity');
    Object.assign(name, { value: item?.name || '', required: true, maxLength: state.defaults.limits.name, autocomplete: 'off', autofocus: true });
    const selected = new Set(item?.members || []);
    const choices = mediaField('头像', state.media, 'avatar', { onChange: updatePortrait, allowNone: isGroup });
    choices.set(item?.avatar || (isGroup ? '' : state.profile.userAvatar));
    function updatePortrait() { avatar(display, { name: name.value, source: mediaSource(state.media, choices.value()) }); }
    updatePortrait();
    name.oninput = updatePortrait;
    const fields = el('div', 'record-fields');
    fields.append(field(isGroup ? '群聊名称' : '姓名', name), choices.node);
    inline.append(display, fields);
    form.append(inline);
    if (isGroup) {
      const people = el('fieldset', 'record-members');
      people.append(el('legend', '', '成员'));
      for (const person of state.contacts) {
        const input = el('input');
        Object.assign(input, { type: 'checkbox', checked: selected.has(person.id) });
        input.onchange = () => input.checked ? selected.add(person.id) : selected.delete(person.id);
        const row = el('label', 'record-member');
        row.append(input, face(state, person.avatar, person.name), el('span', '', person.name));
        people.append(row);
      }
      if (state.contacts.length === 0) people.append(el('p', 'muted', '还没有联系人'));
      form.append(people);
    } else {
      Object.assign(memo, { rows: 4, maxLength: state.defaults.limits.note, value: item?.note || '' });
      form.append(field('角色设定', memo));
    }
    const failure = el('p', 'station-error');
    failure.setAttribute('role', 'status');
    failure.hidden = true;
    const actions = el('div', 'station-actions'), cancel = actionButton('取消'), save = actionButton('保存', { primary: true, submit: true });
    cancel.onclick = () => close();
    actions.append(cancel, save);
    form.append(failure, actions);
    body.append(form);
    form.onsubmit = async event => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      try {
        await act(kind + '.save', { id: item?.id, name: name.value, avatar: choices.value(), note: memo.value, members: [...selected] });
        if (dialog.open) {
          close();
          requestAnimationFrame(() => {
            if (aside.inert || document.querySelector('dialog:modal') || !document.activeElement.matches('body')) return;
            tabs.querySelector('[aria-selected=true]')?.focus();
          });
        }
      } catch (error) {
        failure.textContent = error.message;
        failure.hidden = false;
      } finally { save.disabled = false; }
    };
    show();
    name.focus();
  }
  function row(key, name, detail, portrait, open, conversation, current = false) {
    const group = el('div', 'station-row drawer-row');
    if (current) group.dataset.current = 'true';
    const button = el('button', 'station-row-main');
    button.type = 'button';
    button.dataset.focusKey = key;
    if (current) button.setAttribute('aria-current', 'true');
    const text = el('span', 'drawer-label');
    text.append(el('strong', '', name));
    if (detail) text.append(el('span', 'drawer-detail', detail));
    button.append(portrait, text);
    button.onclick = open;
    group.append(button);
    if (conversation) {
      const actions = el('div', 'drawer-row-actions');
      const edit = iconButton('pencil', '编辑' + name);
      edit.dataset.focusKey = key + '-edit';
      edit.onclick = open;
      const chat = iconButton('messages-square', '与' + name + '对话');
      chat.dataset.focusKey = key + '-chat';
      chat.onclick = conversation;
      actions.append(edit, chat);
      group.append(actions);
    }
    return group;
  }
  function update(state) {
    const { activeId, sessions, contacts, groups, media } = state;
    const rows = tab === 'sessions' ? [...sessions].sort((a, b) =>
      a.id === 'eyra' ? -1 : b.id === 'eyra' ? 1 : (b.updatedAt || 0) - (a.updatedAt || 0)).map(session => {
      const id = identityFor(state, session), last = session.turns.at(-1);
      return [session.id, id.label, id.sessionSource, last?.reply || last?.text || '', session.id === activeId, last?.status];
    }) : tab === 'people' ? contacts.map(person => [person.id, person.name, mediaSource(media, person.avatar)]) :
      groups.map(group => [group.id, group.name, mediaSource(media, group.avatar), group.members.length + ' 位成员']);
    const signature = JSON.stringify([tab, rows, tab === 'people' ? contacts.map(p => p.note) : tab === 'groups' ? groups.map(g => g.members) : null]);
    if (signature === fingerprint) return;
    fingerprint = signature;
    const focus = list.contains(document.activeElement) ? document.activeElement.dataset.focusKey : '';
    const top = content.scrollTop;
    if (!rows.length) {
      const message = el('p', 'drawer-empty muted', tab === 'people' ? '还没有联系人' : '还没有群聊');
      list.replaceChildren(message);
    } else list.replaceChildren(...rows.map(([id, label, source, detail, selected, status]) => {
      const portrait = avatar(el('span', 'drawer-avatar'), { name: label, source, state: status === 'pending' ? 'waiting' : 'idle' });
      if (tab === 'sessions') return row(id, label, detail, portrait, () => activate('select', id), null, selected);
      const kind = tab === 'people' ? 'person' : 'group';
      const edit = () => editRecord(kind, read()[kind === 'person' ? 'contacts' : 'groups'].find(item => item.id === id));
      return row(id, label, detail, portrait, edit, () => activate(kind + '.open', id));
    }));
    content.scrollTop = top;
    if (focus) [...list.querySelectorAll('[data-focus-key]')].find(button => button.dataset.focusKey === focus)?.focus({ preventScroll: true });
  }
  bar.select('sessions');
  return { update, dismiss() { menu.hide(); paintTitle(labels[tab], false); }, focus: () => bar.tab(tab).focus({ preventScroll: true }) };
}
