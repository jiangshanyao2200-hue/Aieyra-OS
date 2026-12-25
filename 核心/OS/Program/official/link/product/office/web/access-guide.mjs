export function accessCommand(guide, projectId, duty) {
  const project = projectId ? guide.projects.find(p => p.id === projectId && p.root)
    : guide.projects.find(p => p.id === 'os' && p.root) || guide.projects.find(p => p.root);
  if (!project) throw new Error('project_missing');
  if (duty && duty!=='maintainer') throw new Error('unknown_fixed_station');
  const args = ' join --project ' + project.id + (duty ? ' --duty ' + duty : '') + (guide.aidebug ? ' --aidebug' : '');
  if (!guide.join_command) return 'aieyra-link' + args;
  const quote = s => "'" + s.replace(/['\u2018\u2019\u201a\u201b]/g, c => c + c) + "'";
  return '& ' + quote(guide.join_command) + args +
    (guide.office_profile ? ' --office-profile ' + quote(guide.office_profile) : '');
}

export function setupAccessCopy({button, emptyButton, panel, field, close, status, selection,
  readGuide, nativeCopy, writeText}) {
  const idleLabel = button.title;
  const success = '已复制接入命令';
  const missing = '此项目缺少接入目录', unavailable = '暂时无法复制接入命令';
  let busy = false, timer, source;
  function label(copied = false) {
    const duty = selection()?.fixed?.id==='maintainer' && selection().fixed;
    const text = copied ? success : duty ? '复制'+duty.name+'接岗命令' : idleLabel;
    button.dataset.copied = String(copied);
    button.querySelector('i').dataset.icon = copied ? 'check' : 'copy';
    if (button.dataset.tip !== undefined) button.dataset.tip = text;
    else button.title = text;
    button.setAttribute('aria-label', text);
  }
  function setBusy(value) {
    busy = value;
    for (const control of [button, emptyButton]) {
      if (value) control.setAttribute('aria-disabled','true');
      else control.removeAttribute('aria-disabled');
    }
  }
  async function copy(event) {
    if (busy) return;
    const trigger = event.currentTarget, seat = selection();
    const project = seat?.project, duty = seat?.fixed?.id==='maintainer' ? 'maintainer' : null;
    setBusy(true);
    clearTimeout(timer);
    label();
    if ([success,missing,unavailable].includes(status.textContent)) status.textContent = '';
    panel.hidden = true;
    try {
      let copied = false;
      if (!duty && nativeCopy) {
        try { copied = await nativeCopy(project); } catch { /* Try browser copy. */ }
      }
      if (!copied) {
        const text = accessCommand(await readGuide(), project, duty);
        try { await writeText(text); }
        catch {
          source = trigger;
          field.value = text;
          panel.hidden = false;
          field.focus();
          field.select();
          return;
        }
      }
      label(true);
      status.textContent = success;
      timer = setTimeout(()=>{
        if (status.textContent === success) status.textContent = '';
        label();
      },2400);
    } catch (error) {
      status.textContent = error.message==='project_missing' ? missing : unavailable;
    } finally {
      setBusy(false);
    }
  }
  button.onclick = emptyButton.onclick = copy;
  close.onclick = ()=>{
    panel.hidden = true;
    (source?.checkVisibility() ? source : button).focus();
  };
  panel.addEventListener('keydown', event=>{
    if (event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      close.click();
    }
  });
  return ()=>{if (button.dataset.copied !== 'true') label();};
}
