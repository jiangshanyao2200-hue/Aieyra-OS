const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { UserError, defaults, endpointFor, buildMessages, requestText } = require('./eyra.cjs');
const { items: media } = require('../中枢/库/媒体/官方/media.json');

const homeId = 'eyra';
const appearances = {
  textSize: [13, 24], lineHeight: [1.3, 2.1], space: [12, 44], width: [520, 1060],
  eyraSize: [42, 122], userSize: [36, 108],
};
const backgroundValues = { backgroundBlur: [0, 24], backgroundShade: [0, 85], chatBlur: [0, 24], chatShade: [0, 70] };
const name = value => String(value ?? '').trim().slice(0, defaults.limits.name);
const fit = (value, [min, max], fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const validMedia = (value, category) => media.some(item => item.id === value && item.category === category) ||
  typeof value === 'string' && value.length < 1_700_000 && /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(value);
const id = () => randomUUID();
const sessionLabel = (state, session) => {
  if (session.contactId) return state.contacts.find(person => person.id === session.contactId)?.name || '联系人';
  if (session.groupId) return state.groups.find(group => group.id === session.groupId)?.name || '群聊';
  return state.profile.eyraName;
};
const empty = () => ({
  version: 1, revision: 0, profile: { ...defaults.profile }, appearance: { ...defaults.appearance },
  connection: { ...defaults.connection, sealedKey: '' }, prompt: defaults.prompt, context: defaults.context,
  activeId: homeId, contacts: [], groups: [], sessions: [{ id: homeId, turns: [] }], requests: [],
});

function openWorkspace(directory, { seal, unseal, publish }) {
  fs.mkdirSync(directory, { recursive: true });
  const file = path.join(directory, 'workspace.json');
  let state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : empty();
  if (state?.version !== 1 || !Array.isArray(state.sessions) || !Array.isArray(state.contacts) ||
      !Array.isArray(state.groups) || !Array.isArray(state.requests) || !state.sessions.some(item => item.id === homeId)) {
    throw new Error('Unsupported workspace data');
  }
  const sending = new Map();
  function snapshot() {
    const { sealedKey, ...connection } = state.connection;
    return { ...state, connection: { ...connection, hasKey: Boolean(sealedKey) } };
  }
  function commit(change) {
    const next = structuredClone(state);
    const value = change(next);
    next.revision++;
    const staging = path.join(directory, '.workspace-' + id() + '.tmp');
    try {
      fs.writeFileSync(staging, JSON.stringify(next), { encoding: 'utf8', flag: 'wx' });
      fs.renameSync(staging, file);
    } catch {
      throw new UserError('无法写入研发资料。请检查本机存储后重试。');
    } finally {
      try { fs.unlinkSync(staging); } catch {}
    }
    state = next;
    publish(snapshot());
    return value;
  }
  const initial = () => ({ ...snapshot(), defaults: { prompt: defaults.prompt, appearance: defaults.appearance, limits: defaults.limits }, media });
  const findSession = (data, key) => {
    const session = data.sessions.find(item => item.id === key);
    if (!session) throw new UserError('这个会话不存在。');
    return session;
  };
  const findPerson = (data, key) => {
    const contact = data.contacts.find(item => item.id === key);
    if (!contact) throw new UserError('这个联系人不存在。');
    return contact;
  };
  function saveProfile(data, info) {
    const profile = { name: name(info.name) || defaults.profile.name, eyraName: name(info.eyraName) || defaults.profile.eyraName };
    for (const [key, category] of [['userAvatar', 'avatar'], ['eyraAvatar', 'avatar'], ['background', 'background']]) {
      const value = info[key];
      profile[key] = (value === '' && key === 'background') || validMedia(value, category) ? value : defaults.profile[key];
    }
    for (const [key, range] of Object.entries(backgroundValues)) profile[key] = fit(info[key], range, defaults.profile[key]);
    data.profile = profile;
  }
  function saveAppearance(data, info) {
    const appearance = Object.fromEntries(Object.entries(appearances)
      .map(([key, range]) => [key, fit(info[key], range, defaults.appearance[key])]));
    appearance.font = ['system', 'inter', 'noto'].includes(info.font) ? info.font : defaults.appearance.font;
    appearance.color = /^#[0-9a-fA-F]{6}$/.test(info.color) ? info.color : defaults.appearance.color;
    appearance.motion = info.motion !== false;
    data.appearance = appearance;
  }
  function saveConnection(data, info) {
    const endpoint = String(info.endpoint || '').trim(), model = String(info.model || '').trim(), key = String(info.key || '').trim();
    if (endpoint || model || key) {
      if (!model || model.length > 150) throw new UserError('请输入模型名称。');
      if (endpoint.length > 500) throw new UserError('模型地址过长。');
      endpointFor(endpoint);
    }
    if (key.length > 4096 || /[\r\n]/.test(key)) throw new UserError('凭据格式无效。');
    const sameOrigin = endpoint && data.connection.endpoint && endpointFor(endpoint).origin === endpointFor(data.connection.endpoint).origin;
    const changeKey = key ? seal(key) : info.clearKey || !sameOrigin ? '' : data.connection.sealedKey;
    data.connection = { endpoint, model, sealedKey: changeKey };
  }
  function savePerson(data, info) {
    const label = name(info.name);
    if (!label) throw new UserError('请输入联系人姓名。');
    const person = info.id ? findPerson(data, info.id) : { id: id() };
    const avatar = info.avatar || defaults.profile.userAvatar;
    Object.assign(person, { name: label, avatar: validMedia(avatar, 'avatar') ? avatar : defaults.profile.userAvatar,
      note: String(info.note || '').trim().slice(0, defaults.limits.note) });
    if (!info.id) data.contacts.push(person);
    return person.id;
  }
  function saveGroup(data, info) {
    const label = name(info.name);
    if (!label) throw new UserError('请输入群聊名称。');
    const group = info.id ? data.groups.find(item => item.id === info.id) : { id: id() };
    if (!group) throw new UserError('这个群聊不存在。');
    const wanted = new Set(Array.isArray(info.members) ? info.members : []);
    const members = data.contacts.filter(person => wanted.has(person.id)).map(person => person.id);
    if (members.length < 2) throw new UserError('请至少选择两位联系人。');
    Object.assign(group, { name: label, members, avatar: validMedia(info.avatar, 'avatar') ? info.avatar : '' });
    if (!info.id) data.groups.push(group);
    return group.id;
  }
  function activateConversation(data, kind, key) {
    if (kind === 'contactId') findPerson(data, key);
    else if (!data.groups.some(group => group.id === key)) throw new UserError('这个群聊不存在。');
    let conversation = data.sessions.find(item => item[kind] === key);
    if (!conversation) {
      conversation = { id: id(), [kind]: key, turns: [] };
      data.sessions.push(conversation);
    }
    data.activeId = conversation.id;
    return conversation.id;
  }
  function settle(sessionId, turnId, requestId, status, { reply, error } = {}) {
    return commit(data => {
      const turn = findSession(data, sessionId).turns.find(item => item.id === turnId);
      Object.assign(turn, { status, endedAt: Date.now() });
      if (reply) turn.reply = reply;
      if (error) turn.error = error;
      else delete turn.error;
      const record = data.requests.find(item => item.id === requestId);
      if (record) Object.assign(record, { status, elapsed: Date.now() - record.at });
    });
  }
  function send(sessionId, text, retryId) {
    const session = findSession(state, sessionId);
    if (sending.has(sessionId) || session.turns.at(-1)?.status === 'pending') throw new UserError('正在等待回复。');
    if (!state.connection.endpoint || !state.connection.model) throw new UserError('请先在设置里配置模型。');
    const previous = session.turns.at(-1);
    const retry = retryId && previous?.id === retryId && ['failed', 'stopped'].includes(previous.status);
    if (retryId && !retry) throw new UserError('只能重试本会话上一次未完成的消息。');
    text = retry ? previous.text : String(text || '').trim();
    if (!text || text.length > defaults.limits.message) throw new UserError('请输入 1 至 ' + defaults.limits.message + ' 字的消息。');
    const { endpoint, model, sealedKey } = state.connection;
    const key = sealedKey ? unseal(sealedKey) : '';
    const contact = session.contactId ? findPerson(state, session.contactId) : null;
    const group = session.groupId ? state.groups.find(item => item.id === session.groupId) : null;
    const contextPrompt = contact ?
      [state.prompt, '当前是本地角色会话，对话对象显示为「' + contact.name + '」。这段会话请使用这个角色身份。', contact.note].filter(Boolean).join('\n\n') :
      group ? [state.prompt, '你是当前群聊里正在回复的 Eyra。只以自己的身份回复，不代其他成员发言。'].filter(Boolean).join('\n\n') : state.prompt;
    const messages = buildMessages(contextPrompt, state.context, session.turns, text);
    const turnId = retry ? retryId : id(), requestId = id(), at = Date.now();
    const controller = new AbortController();
    commit(data => {
      const target = findSession(data, sessionId);
      if (retry) {
        Object.assign(target.turns.at(-1), { status: 'pending', requestId });
        delete target.turns.at(-1).error;
      } else target.turns.push({ id: turnId, requestId, text, at, status: 'pending' });
      target.updatedAt = at;
      data.requests.unshift({ id: requestId, at, label: sessionLabel(data, target), model, status: 'pending' });
      data.requests = data.requests.filter((record, index) => record.status === 'pending' || index < 150);
    });
    const pending = { controller, turnId, requestId };
    sending.set(sessionId, pending);
    function finish(status, detail) {
      if (sending.get(sessionId) !== pending) return;
      sending.delete(sessionId);
      try { settle(sessionId, turnId, requestId, status, detail); }
      catch (error) {
        // The request is already over. Let the current window retry even if the disk needs attention.
        const turn = findSession(state, sessionId).turns.find(item => item.id === turnId);
        Object.assign(turn, { status: 'failed', error: error.message });
        const record = state.requests.find(item => item.id === requestId);
        if (record) Object.assign(record, { status: 'failed', elapsed: Date.now() - record.at });
        state.revision++;
        publish(snapshot());
      }
    }
    requestText({ endpoint, model, key, messages, signal: controller.signal })
      .then(reply => finish('complete', { reply }),
        error => finish('failed', { error: error instanceof UserError ? error.message : '未能收到回复。' }));
    return turnId;
  }
  function stop(sessionId) {
    const pending = sending.get(sessionId);
    if (!pending) return;
    settle(sessionId, pending.turnId, pending.requestId, 'stopped');
    sending.delete(sessionId);
    pending.controller.abort();
  }
  if (state.sessions.some(session => session.turns.some(turn => turn.status === 'pending'))) {
    commit(data => {
      for (const session of data.sessions) for (const turn of session.turns) if (turn.status === 'pending') {
        Object.assign(turn, { status: 'stopped', endedAt: Date.now() });
      }
      for (const record of data.requests) if (record.status === 'pending') record.status = 'stopped';
    });
  }

  return {
    initial, snapshot,
    close() { for (const pending of sending.values()) pending.controller.abort(); sending.clear(); },
    act(action, info = {}) {
      switch (action) {
        case 'select': return state.activeId === info.id ? info.id : commit(data => (data.activeId = findSession(data, info.id).id));
        case 'person.open': return commit(data => activateConversation(data, 'contactId', info.id));
        case 'group.open': return commit(data => activateConversation(data, 'groupId', info.id));
        case 'person.save': return commit(data => savePerson(data, info));
        case 'group.save': return commit(data => saveGroup(data, info));
        case 'profile.save': return commit(data => saveProfile(data, info));
        case 'appearance.save': return commit(data => saveAppearance(data, info));
        case 'connection.save': return commit(data => saveConnection(data, info));
        case 'prompt.save': return commit(data => {
          data.prompt = String(info.prompt || '').trim().slice(0, defaults.limits.prompt);
          data.context = fit(info.context, defaults.limits.context, defaults.context);
        });
        case 'send': return send(info.id, info.text);
        case 'retry': return send(info.id, '', info.turnId);
        case 'stop': return stop(info.id);
        default: throw new UserError('研发版不支持这个操作。');
      }
    },
  };
}

module.exports = { openWorkspace, sessionLabel };
