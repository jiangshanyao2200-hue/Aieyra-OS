// AI-CHAIN: settings.main -> contacts.editor | 同一分区在设置、角色卡中共用本机历史与模板
// This editor only returns text to the active draft. The owning page keeps its
// normal save, conflict detection and role-specific prompt serialization.
export async function promptLibraryCall(api, op, fields = {}) {
  const result = await api.builtinRole({...fields, action:'prompt_library', op});
  if (!result?.ok || !result.library_scope) throw Error(result?.error || '请重新打开新版桌面后使用提示词库');
  return result;
}

export function historyItems(history, saved) {
  const items = [];
  if (typeof saved === 'string') items.push({id:'current', name:'当前保存版本', text:saved});
  const archived = history || [];
  for (const [index,item] of archived.entries()) {
    const at = new Date(item.at);
    const name = item.at != null && Number.isFinite(at.getTime()) ? at.toLocaleString('zh-CN', {
      year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false
    }) : '版本 ' + (archived.length-index);
    items.push({...item, name});
  }
  return items;
}

const normal = value => String(value ?? '').replace(/\r\n?/g, '\n');
const preview = text => normal(text).slice(0, 160).replace(/\s+/g, ' ').trim() || '空白内容';

export function openPromptLibrary({doc, api, kind, title, target, saved, initial, defaultText, isCurrent, apply}) {
  const templates = kind === 'templates';
  const dialog = doc.createElement('dialog');
  dialog.className = 'prompt-library';
  dialog.dataset.kind = kind;
  dialog.setAttribute('aria-label', title + (templates ? ' · 模板' : ' · 历史版本'));
  dialog.innerHTML = `
    <header class="pl-header">
      <h2></h2><span class="pl-section"></span>
      <button type="button" class="pl-new" hidden>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 2.5v11M2.5 8h11"/></svg>
        新建模板
      </button>
      <button type="button" class="pl-close" aria-label="关闭" title="关闭">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 5l10 10M15 5 5 15"/></svg>
      </button>
    </header>
    <div class="pl-main">
      <aside class="pl-side">
        <button type="button" class="pl-prev" aria-label="上一项" tabindex="-1">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3-5 5 5 5"/></svg>
        </button>
        <div class="pl-list soft-scroll" role="group"></div>
        <button type="button" class="pl-next" aria-label="下一项" tabindex="-1">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3 5 5-5 5"/></svg>
        </button>
      </aside>
      <div class="pl-content">
        <input type="text" class="pl-name" spellcheck="false" autocomplete="off" maxlength="48" placeholder="模板名称" aria-label="模板名称" hidden>
        <div class="pl-version" hidden></div>
        <textarea class="pl-text soft-scroll" spellcheck="false" aria-label="编辑提示词" placeholder="输入提示词…"></textarea>
      </div>
    </div>
    <footer class="pl-footer">
      <div class="pl-info"><output class="pl-count" aria-live="off"></output><span class="pl-tip"></span></div>
      <div class="pl-message" role="status" aria-live="polite"></div>
      <div class="pl-buttons">
        <button type="button" class="pl-delete" hidden>删除</button>
        <button type="button" class="pl-save" hidden>保存模板</button>
        <button type="button" class="pl-use">使用此版本</button>
      </div>
      <div class="pl-confirm" hidden>
        <button type="button" class="pl-back">取消</button>
        <button type="button" class="pl-ok"></button>
      </div>
    </footer>`;
  const find = name => dialog.querySelector('.pl-' + name);
  const body = find('text'), list = find('list'), name = find('name'), version = find('version');
  const add = find('new'), remove = find('delete'), save = find('save'), use = find('use');
  const prev = find('prev'), next = find('next');
  const message = find('message'), confirm = find('confirm'), buttons = find('buttons');
  const pageTitle = templates ? '提示词模板' : '历史版本';
  dialog.querySelector('h2').textContent = templates ? '模板' : pageTitle;
  find('section').textContent = title === '提示词' ? '' : title;
  find('section').title = title;
  list.setAttribute('aria-label', pageTitle);
  use.textContent = templates ? '使用模板' : '使用此版本';
  use.title = '载入当前分区的草稿，保存后生效';
  use.setAttribute('aria-description',use.title);

  let items = [], chosen = null, baseline = '', busy = false, decision = null, disposed = false;
  const current = () => !disposed && dialog.open && isCurrent();
  const changed = () => !!chosen && (body.value !== baseline ||
    (templates && !chosen.builtin && name.value !== chosen.name));
  function feedback(text = '', error = false) {
    message.dataset.error = String(error);
    message.textContent = text;
    find('info').hidden = !!text;
  }
  function controls() {
    const locked = busy || !!decision;
    find('main').inert = locked;
    find('close').disabled = busy;
    buttons.hidden = !!decision;
    confirm.hidden = !decision;
    add.disabled = locked;
    remove.disabled = locked;
    body.disabled = name.disabled = !chosen || locked;
    use.disabled = !chosen || locked;
    remove.hidden = !templates || !chosen?.id || !!chosen.builtin;
    save.hidden = !templates || !chosen || !!chosen.builtin;
    save.disabled = locked || !name.value.trim() || !body.value.trim() || (!!chosen?.id && !changed());
    find('count').textContent = chosen ? body.value.length.toLocaleString('zh-CN') + ' 字符' : '';
    find('tip').textContent = changed() ? '已编辑' : '';
  }
  function decide(question, label, run) {
    const previous = doc.activeElement;
    decision = {previous, run};
    feedback(question);
    find('ok').textContent = label;
    controls();
    find('back').focus();
  }
  function answer(yes) {
    const prior = decision;
    if (!prior) return;
    decision = null;
    feedback();
    controls();
    if (yes) prior.run();
    else {
      const selected=list.querySelector('[aria-pressed=true]');
      if (selected && list.contains(prior.previous)) focusRow(selected);
      else prior.previous?.focus({preventScroll:true});
    }
  }
  function leave(action) {
    if (!busy && !decision) {
      if (changed()) decide('放弃这次编辑？', '放弃编辑', action);
      else action();
    }
  }
  function select(row) {
    chosen = row;
    const editableName = templates && !!row && !row.builtin;
    name.hidden = !editableName;
    name.value = row?.name || '';
    version.hidden = !!row;
    version.textContent = row ? '' : templates ? '还没有模板' : '暂无历史版本';
    body.hidden = !row;
    body.setAttribute('aria-description',row?.name || '');
    baseline = normal(row?.text);
    body.value = baseline;
    body.scrollTop = 0;
    const selected=items.indexOf(row);
    prev.disabled = selected<=0;
    next.disabled = selected>=items.length-1;
    for (const [i, button] of Array.from(list.children).entries()) {
      button.setAttribute('aria-pressed', String(i===selected));
      button.tabIndex = i===Math.max(0,selected) ? 0 : -1;
    }
    feedback();
    controls();
  }
  function focusRow(button) {
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  prev.onclick = () => list.children[items.indexOf(chosen)-1]?.click();
  next.onclick = () => list.children[items.indexOf(chosen)+1]?.click();
  // Keep a single tab stop in long histories. Arrow keys use the same
  // discard confirmation as a click, including in the horizontal layout.
  list.addEventListener('keydown',event=>{
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || busy || decision) return;
    const index=Array.from(list.children).indexOf(event.target);
    if (index<0) return;
    const target={ArrowLeft:index-1,ArrowUp:index-1,ArrowRight:index+1,ArrowDown:index+1,Home:0,End:items.length-1}[event.key];
    if (!Number.isInteger(target)) return;
    event.preventDefault();
    list.children[target]?.click();
  });
  function render(result, selectId) {
    items = templates ? [...result.templates] : historyItems(result.history, saved);
    if (templates && typeof defaultText === 'string') {
      items.push({id:'default', name:'系统默认', text:defaultText, builtin:true});
    }
    list.replaceChildren(...items.map(row => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'pl-item';
      const label = doc.createElement('strong'), brief = doc.createElement('span');
      label.textContent = row.name;
      brief.textContent = preview(row.text);
      button.append(label, brief);
      button.title = row.name;
      button.onclick = () => {
        if (row !== chosen) leave(() => { select(row); focusRow(button); });
      };
      return button;
    }));
    select(items.find(item => item.id === selectId) || items[0] || null);
    add.hidden = !templates;
    if (templates && !items.length) startNew();
  }
  function startNew() {
    const text = chosen?.builtin && changed() ? body.value : initial;
    select({name:'', text});
    if (!busy) name.focus({preventScroll:true});
  }
  async function run(operation, action) {
    if (!current() || busy) return;
    busy = true;
    controls();
    feedback(operation);
    try {
      await action();
    } catch (error) {
      if (current()) feedback(error.message || '操作失败，请稍后重试', true);
    } finally {
      busy = false;
      if (current()) {
        controls();
        // The request temporarily made the main area inert. Restore focus
        // only inside this dialog, after the controls are enabled again.
        if (!dialog.contains(doc.activeElement) || doc.activeElement===dialog) {
          const selected=list.querySelector('[aria-pressed=true]');
          if (selected) focusRow(selected);
          else if (!name.hidden && !name.disabled) name.focus({preventScroll:true});
          else find('close').focus({preventScroll:true});
        }
      }
    }
  }
  const request = (op, fields) => promptLibraryCall(api, op, {...target, ...fields});
  add.onclick = () => {
    if (chosen?.builtin) startNew();
    else leave(startNew);
  };
  save.onclick = () => run('正在保存模板…', async () => {
    const title = name.value.trim();
    const result = await request('put', {
      ...(chosen.id ? {id:chosen.id, version:chosen.version} : {}),
      name:title, text:body.value
    });
    if (!current()) return;
    const updated = result.templates.find(item => chosen.id ? item.id === chosen.id : item.name === title);
    render(result, updated?.id);
    feedback('模板已保存');
  });
  remove.onclick = () => decide('删除模板“' + chosen.name + '”？', '确认删除', () => run('正在删除…', async () => {
    const result = await request('delete', {id:chosen.id, version:chosen.version});
    if (!current()) return;
    render(result);
    feedback('模板已删除');
  }));
  function applyText() {
    const text = body.value;
    void run('正在核对账号…', async () => {
      const response = await promptLibraryCall(api, 'scope');
      if (!current()) return;
      if (target.library_scope !== response.library_scope) throw Error('账号已切换，请重新打开编辑页');
      dialog.close();
      apply(text);
    });
  }
  use.onclick = () => {
    if (normal(initial) !== normal(saved) && body.value !== normal(initial)) {
      decide('替换当前分区尚未保存的草稿？','替换草稿',applyText);
    } else applyText();
  };
  body.oninput = name.oninput = () => { feedback(); controls(); };
  find('ok').onclick = () => answer(true);
  find('back').onclick = () => answer(false);
  const dismiss = () => decision ? answer(false) : leave(() => dialog.close());
  find('close').onclick = dismiss;
  dialog.addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
  dialog.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (e.isComposing || e.keyCode===229) e.preventDefault();
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (dialog.open) dialog.close();
    dialog.remove();
  }
  dialog.addEventListener('close', dispose, {once:true});
  doc.body.append(dialog);
  dialog.showModal();
  void run('正在读取…', async () => {
    const result = await request('list');
    if (!current()) return;
    if (target.library_scope && target.library_scope !== result.library_scope) throw Error('账号已切换，请重新打开编辑页');
    target.library_scope = result.library_scope;
    render(result);
  });
  return dispose;
}
