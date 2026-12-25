import { actionButton, el, icon, iconButton, setIconLabel } from '../中枢/库/controls.mjs';
import { avatar, mediaSource } from '../中枢/库/media.mjs';
import { messageRow } from '../中枢/库/conversation.mjs';

const $ = id => document.getElementById(id);

export function identityFor(state, session) {
  const { profile, media } = state;
  const person = state.contacts.find(person => person.id === session.contactId);
  const group = state.groups.find(group => group.id === session.groupId);
  return {
    label: group?.name || person?.name || profile.eyraName,
    sessionSource: mediaSource(media, group ? group.avatar : person?.avatar || profile.eyraAvatar),
    name: person?.name || profile.eyraName,
    source: mediaSource(media, person?.avatar || profile.eyraAvatar),
  };
}

export function createHome({ read, act, configure }) {
  const screen = $('screen'), heading = $('conversation-heading'), scroller = $('conversation');
  const content = $('conversation-content'), input = $('message'), composer = $('composer'), actions = $('composer-actions');
  const notice = $('chat-error'), announcement = $('chat-announcement'), drafts = new Map(), reading = new Map();
  const send = iconButton('arrow-up', '发送');
  const stop = iconButton('square', '停止等待');
  const jump = iconButton('arrow-down', '回到最新消息');
  const face = el('button', 'conversation-orb');
  face.type = 'button';
  face.id = 'eyra-trigger';
  face.setAttribute('aria-controls', 'bottom-bar');
  const empty = el('section', 'chat-empty'), emptyAvatar = el('span', 'empty-portrait'), emptyName = el('h1');
  const connect = actionButton('连接模型', { glyph: 'plug' });
  connect.onclick = configure;
  empty.append(emptyAvatar, emptyName, connect);
  actions.append(send, stop);
  $('chat-actions').append(face, jump);
  let current, currentTurns, currentIdentity, currentPending, submitting = false, folded = false, following = true;
  let frame = 0, renderedRevision = -1;

  function scrollBottom() {
    if (!screen.hidden) scroller.scrollTop = scroller.scrollHeight;
    jump.hidden = true;
  }
  function error(failure) {
    notice.textContent = String(failure?.message || failure || '');
    notice.hidden = !notice.textContent;
  }
  const buttons = () => {
    const pending = currentTurns?.at(-1)?.status === 'pending';
    send.hidden = Boolean(pending);
    stop.hidden = !pending;
    send.disabled = !input.value.trim() || submitting;
    stop.disabled = submitting;
  };
  function resizeInput() {
    input.style.height = '';
    input.style.height = Math.min(128, input.scrollHeight) + 'px';
  }
  function fold(value) {
    folded = value;
    screen.classList.toggle('chat-folded', value);
    $('bottom-bar').hidden = value;
    face.setAttribute('aria-expanded', String(!value));
    setIconLabel(face, value ? '展开聊天输入' : '收起聊天输入', true);
    if (!value) { resizeInput(); if (following) scrollBottom(); }
  }
  face.onclick = () => { fold(!folded); if (!folded) input.focus(); };
  fold(false);
  jump.hidden = true;
  jump.onclick = () => { following = true; scrollBottom(); };
  send.onclick = () => composer.requestSubmit();
  stop.onclick = () => {
    input.focus({ preventScroll: true });
    void act('stop', { id: current }).catch(error);
  };
  input.maxLength = read().defaults.limits.message;
  input.oninput = () => {
    if (current) drafts.set(current, input.value);
    resizeInput(); buttons(); if (following) scrollBottom();
  };
  input.onkeydown = event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!send.hidden && !send.disabled) composer.requestSubmit();
  };
  composer.onsubmit = async event => {
    event.preventDefault();
    if (submitting || currentTurns?.at(-1)?.status === 'pending' || !input.value.trim()) return;
    if (!read().connection.model) { configure(); return; }
    const id = current, text = input.value;
    if (document.activeElement === send) input.focus({ preventScroll: true });
    error(); following = true;
    submitting = true;
    buttons();
    try {
      await act('send', { id, text });
      if (drafts.get(id) === text) {
        drafts.delete(id);
        if (current === id) { input.value = ''; resizeInput(); scrollBottom(); }
      }
    } catch (failure) { if (current === id) error(failure); }
    finally { submitting = false; buttons(); }
  };
  scroller.onscroll = () => {
    if (screen.hidden) return;
    following = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 46;
    jump.hidden = following;
    reading.set(current, { top: scroller.scrollTop, following });
  };

  function update(state) {
    const session = state.sessions.find(item => item.id === state.activeId) || state.sessions[0];
    const changed = current !== session.id, profile = state.profile, id = identityFor(state, session), turns = session.turns;
    const last = turns.at(-1), isPending = last?.status === 'pending';
    if (changed) {
      if (current && !screen.hidden) reading.set(current, { top: scroller.scrollTop, following });
      current = session.id;
      input.value = drafts.get(current) || '';
      error();
      fold(false);
      following = reading.get(current)?.following ?? true;
      announcement.textContent = '';
    } else if (currentPending && !isPending) announcement.textContent = last?.status === 'complete' ? id.name + ' 已回复' : '';
    currentPending = isPending;
    const userSource = mediaSource(state.media, profile.userAvatar);
    const sameIdentity = currentIdentity?.every((value, index) => value === [id.name, id.source, profile.name, userSource][index]);
    const oldTurns = changed || !sameIdentity ? [] : currentTurns || [];
    currentIdentity = [id.name, id.source, profile.name, userSource];
    currentTurns = turns;
    heading.hidden = session.id === 'eyra';
    if (!heading.hidden && heading.dataset.label !== id.label) {
      heading.dataset.label = id.label;
      heading.replaceChildren(icon(session.groupId ? 'users-round' : 'messages-square'), el('h1', '', id.label));
    }
    const portrait = { name: id.name, source: id.source, state: isPending ? 'waiting' : 'idle' };
    avatar(face, { ...portrait, live: isPending });
    if (turns.length === 0) {
      avatar(emptyAvatar, { ...portrait, live: true });
      emptyName.textContent = id.label;
      connect.hidden = Boolean(state.connection.model);
      if (content.firstElementChild !== empty) content.replaceChildren(empty);
    } else {
      if (changed || !sameIdentity || content.firstElementChild === empty) content.replaceChildren();
      for (let index = 0; index < turns.length; index++) {
        const turn = turns[index], previous = oldTurns[index], at = content.children[index];
        const changesRetry = ['failed', 'stopped'].includes(turn.status) &&
          (index === turns.length - 1) !== (index === oldTurns.length - 1);
        if (at && previous?.id === turn.id && previous.status === turn.status && previous.reply === turn.reply &&
            previous.error === turn.error && !changesRetry) continue;
        const pair = el('section', 'chat-turn');
        pair.dataset.turn = turn.id;
        pair.append(messageRow({ name: profile.name, source: userSource, text: turn.text, author: 'user', at: turn.at }));
        if (turn.status === 'complete') {
          pair.append(messageRow({ ...portrait, text: turn.reply, author: 'eyra', at: turn.endedAt }));
        } else {
          const extra = el('div', 'chat-status');
          extra.dataset.status = turn.status;
          if (turn.status === 'pending') {
            extra.append(el('span', 'reply-dot'), el('span', '', '等待回复'));
            extra.setAttribute('role', 'status');
          } else {
            extra.append(el('span', '', turn.error || '已停止等待'));
            if (index === turns.length - 1) {
              const retry = actionButton('重试');
              retry.onclick = async () => {
                following = true; retry.disabled = true; error();
                try { await act('retry', { id: session.id, turnId: turn.id }); }
                catch (failure) { error(failure); retry.disabled = false; }
              };
              extra.append(retry);
            }
          }
          pair.append(messageRow({ ...portrait, author: 'eyra', extra }));
        }
        if (at) at.replaceWith(pair); else content.append(pair);
      }
    }
    buttons();
    if (changed || !sameIdentity || renderedRevision < 0) resizeInput();
    renderedRevision = state.revision;
    cancelAnimationFrame(frame);
    const restore = changed ? reading.get(current) : null;
    frame = requestAnimationFrame(() => {
      if (screen.hidden) return;
      if (following) scrollBottom();
      else if (restore) scroller.scrollTop = restore.top;
      jump.hidden = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 46;
    });
  }
  const followLayout = new ResizeObserver(() => { if (following) scrollBottom(); });
  followLayout.observe(content);
  window.addEventListener('resize', () => { if (!screen.hidden) { resizeInput(); if (following) scrollBottom(); } });
  return {
    update, error,
    focus() { fold(false); input.focus({ preventScroll: true }); },
    resumed() {
      resizeInput();
      const saved = reading.get(current);
      if (following) scrollBottom();
      else if (saved) scroller.scrollTop = saved.top;
    },
  };
}
