import {stationMap} from './station-map.mjs';
import {buildProjectFeed, feedActivity} from './project-feed.mjs';
import {activityRow, inboxProjection, renderInbox} from './collaboration-inbox.mjs';

const $=id=>document.getElementById(id);
export const officeViewDenied=error=>[401,403,404,410].includes(error?.status);
const el=(tag,text='',cls='')=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
};

const syncOptions = (select, items) => {
  const key = JSON.stringify(items);
  if (select.dataset.key === key) return;
  const prev = select.value;
  select.replaceChildren(...items.map(([id, name]) => new Option(name, id)));
  if (items.some(([id]) => id === prev)) select.value = prev;
  select.dataset.key = key;
};

// AI-CHAIN: link.canvas -> link.sharing | 右下角只读展示项目动态和公开收件状态 | link | link.sharing
// AI-CHAIN: link.sharing -> link.presence | 区分已送到、已签收、已接手、暂停、失联与未知，绝不伪造群聊或接手人 | link | link.presence, link.sharing
export function setupProjectBoard({read, source, labels, visible, isDemo = () => false}) {
  const panel = $('station-board');
  const select = $('share-project');
  const projectLabel = $('share-project-label');
  const bannerEl = $('share-banner');
  const list = $('share-list');
  const inbox = $('collaboration-inbox');
  let inboxStamp = '', model = null, inboxMode = false;

  function displayInbox() {
    if (!model || !inboxMode || !panel.matches(':popover-open') || isDemo()) return;
    const {data, tasks, projectId, available} = model;
    const view = inboxProjection(projectId, data, tasks);
    const next = JSON.stringify([projectId,available,view]);
    if (inboxStamp === next) return;
    inboxStamp = next;
    renderInbox(view,inbox,available);
  }

  function setView(value) {
    inboxMode=value;
    panel.dataset.view=value?'inbox':'feed';
    panel.setAttribute('aria-label',value?'协作收件箱':'项目动态');
    $('inbox-view').setAttribute('aria-pressed',String(value));
    $('feed-view').setAttribute('aria-pressed',String(!value));
    inbox.hidden=!value;
    list.hidden=value;
    displayInbox();
  }
  function clearInbox(message) {
    inboxStamp='';model=null;
    inbox.replaceChildren(el('p',message,'inbox-info'));
    inbox.scrollTop=0;
  }
  function updateInbox(data, tasks, available) {
    model={projectId:project,data,tasks,available};
    displayInbox();
  }
  for (const [button,tab,show] of [[$('open-share'),$('feed-view'),false],[$('open-inbox'),$('inbox-view'),true]]) {
    button.addEventListener('click',e=>{
      if(panel.matches(':popover-open') && inboxMode!==show)e.preventDefault();
      setView(show);
    });
    tab.onclick=()=>setView(show);
  }
  setView(false);
  clearInbox('读取中…');

  let project = '', enabled, timer = 0, version = 0, stamp = '';
  let refreshing = false, office = '', unavailable = false, pending = null;

  function invalidate() {
    version++;
    pending?.abort();
    pending = null;
    refreshing = false;
  }

  function forget() {
    project = '';
    enabled = undefined;
    resetPanel();
    syncOptions(select, []);
    if (projectLabel) projectLabel.textContent = '';
  }

  function track(live) {
    if (!Array.isArray(live?.projects)) return disconnect();
    const changed = (live.office_id || '') !== office;
    const removed = project && !live.projects.some(p => p.id === project && p.id !== 'coordination');
    const recovered = unavailable;
    unavailable = false;
    select.disabled = false;
    if (changed || removed) {
      invalidate();
      forget();
      office = live.office_id || '';
    }
    if ((recovered || removed || changed) && active()) void refresh();
  }

  function showOffline() {
    if (!project || !model) {
      clearInbox('暂时无法读取协作事项');
      render(buildProjectFeed({project, readable:false, labels}));
      return;
    }
    // A failed project read is not a report about any individual station.
    // Keep public ownership, history and message counts without live evidence.
    const stations = model.data.stations.map(({actor,name,receive_mode,communication,traffic,reported_at}) =>
      ({actor,name,receive_mode,communication,traffic,reported_at,state:'unknown',reported:false}));
    const feed = buildProjectFeed({project, projectName:projectLabel?.textContent || project,
      data:{...model.data,stations}, enabled:model.available, labels});
    feed.banner = '暂未更新，显示上次记录';
    render(feed);
  }

  // A missed canvas poll is not an empty project directory. Keep only this
  // office's selected public view, with all live execution evidence retired.
  function disconnect(denied = false) {
    invalidate();
    unavailable = true;
    select.disabled = true;
    if (denied) { office = ''; forget(); }
    if (!isDemo()) showOffline();
  }

  const active = () => panel.matches(':popover-open') && visible();

  function resetPanel() {
    clearInbox('读取中…');
    stamp = '';
    list.replaceChildren();
    list.scrollTop = 0;
    bannerEl.hidden = true;
    bannerEl.textContent = '';
  }

  function switchTo(next) {
    project = next;
    resetPanel();
  }

  function render(feed) {
    const rows = feed.items.map(feedActivity);
    const key = JSON.stringify([feed.project, feed.banner, feed.emptyState, rows]);
    if (key === stamp) return;
    stamp = key;
    bannerEl.textContent = feed.banner;
    bannerEl.hidden = !feed.banner;
    const frag = document.createDocumentFragment();
    if (!rows.length) frag.append(el('p',feed.emptyState,'feed-empty'));
    for (const row of rows) {
      const article = activityRow(row,'feed-row');
      article.dataset.feed = row.id;
      article.dataset.section = row.section;
      frag.append(article);
    }
    const scroll = list.scrollTop;
    list.replaceChildren(frag);
    list.scrollTop = scroll;
  }

  async function refresh() {
    if (!active() || refreshing) return;
    refreshing = true;
    const id = ++version;
    try {
      if (isDemo()) {
        clearInbox('模拟模式下无收件记录');
        render({project:'demo',banner:'',emptyState:'模拟模式下无项目动态',items:[]});
        return;
      }
      const live = source();
      if (!Array.isArray(live?.projects) || unavailable) { disconnect(); return; }
      const groups = live.projects.filter(p => p.id !== 'coordination');
      syncOptions(select, groups.map(p => [p.id, p.name]));
      if (!project) select.value = groups.some(p => p.id === 'os') ? 'os' : (groups[0]?.id || '');
      if (project !== select.value) switchTo(select.value);

      const multi = groups.length > 1;
      const currentProject = groups.find(p => p.id === project);
      const displayName = currentProject?.name || project || '';
      if (select) select.hidden = !multi;
      if (projectLabel) {
        projectLabel.textContent = displayName;
        projectLabel.hidden = multi || !displayName;
      }

      if (!project) {
        clearInbox('当前没有可查看的项目');
        render(buildProjectFeed({project: '', projectName: '', readable: false, labels}));
        return;
      }

      pending = new AbortController();
      const options = {signal: pending.signal};
      const hasBoard = enabled ?? !!(await read('/api/office/guide', options)).project_board;
      if (id !== version || !active()) return;
      const data = hasBoard ? await read('/api/station-board?project=' + encodeURIComponent(project), options) : null;
      if (id !== version || !active()) return;
      if (hasBoard && data?.project && data.project !== project) throw Object.assign(Error('project_mismatch'), {status:403});
      if (hasBoard && (!data?.project || !Array.isArray(data.stations) ||
          data.stations.some(row=>!row || typeof row!=='object'))) throw Error('project_incomplete');
      enabled = hasBoard;
      let roster;
      if (!enabled) {
        const seats = stationMap({...live, fixed_stations: undefined, permanent_stations: undefined, os_seats: []}).seats;
        roster = seats.filter(s => s.project === project && s.actor_id && s.membership_state === 'active')
          .map(s => ({
            name: s.name,
            actor: s.actor_id,
            state: s.state,
            reported: Boolean(s.work_report_current && (s.shortTitle || s.summary)),
            brief: s.shortTitle || s.summary,
            receive_mode: s.channel?.receive_mode,
            reported_at: s.runtime?.runtime_reported_at,
            transport:s.runtime?.session_state, binding_invalid:s.binding_invalid,
            expected_until:s.presence?.expected_until, connected:s.connected,
            communication: s.link_test?.communication || (s.channel ? 'on_demand' : undefined),
          }));
      }
      // AI-CHAIN: link.sharing -> link.feed | 从公开快照生成项目动态，失联保留上次成功内容 | link | link.sharing
      updateInbox(data || {stations:roster},live.tasks,enabled);
      render(buildProjectFeed({
        project,
        projectName: displayName,
        data: enabled ? data : null,
        roster,
        enabled,
        offline: false,
        readable: true,
        labels,
      }));
    } catch (error) {
      if (id === version) {
        if (officeViewDenied(error)) {
          resetPanel();
          clearInbox('当前无法读取该项目');
          enabled = undefined;
          render(buildProjectFeed({project, readable:false, labels}));
        } else showOffline();
      }
    } finally {
      if (id === version) { refreshing = false; pending = null; }
    }
  }

  select.onchange = () => {
    invalidate();
    void refresh();
  };

  function syncVisibility() {
    clearInterval(timer);
    invalidate();
    if (active()) {
      if (!unavailable && !isDemo() && !model) clearInbox('读取中…');
      void refresh();
      timer = setInterval(refresh, 3000);
    }
  }
  panel.addEventListener('toggle', syncVisibility);
  window.addEventListener('pagehide', () => clearInterval(timer), {once: true});
  return {track, refresh, disconnect, syncVisibility, reset:()=>{invalidate();forget();if(active())void refresh();}};
}
