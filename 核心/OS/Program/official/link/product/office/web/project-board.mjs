import {stationMap} from './station-map.mjs';
import {buildStatus} from './build-status.mjs';
import {buildProjectFeed, formatClock} from './project-feed.mjs';
import {stationColor} from './station-status.mjs';

const $=id=>document.getElementById(id);
export const officeViewDenied=error=>[401,403,404,410].includes(error?.status);
const el=(tag,text='',cls='')=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
};

const iconPaths={
  working:'M12 6v6l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  done:'M4 12.5 9.2 17.5 20 6.5',
  waiting:'M12 7v5m0 4h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  alert:'M12 3 2.5 20h19zM12 9.5v4.5m0 3h.01',
  paused:'M9 6v12M15 6v12',
  lost:'M12 8v5m0 3.5h.01M4.9 4.9l14.2 14.2',
  info:'M12 8h.01M11 12h1v4h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  build:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',
};

function statusInline(kind, label) {
  const wrap = el('span', '', 'feed-status-inline feed-status-' + (kind || 'info'));
  const dot = el('i', '', 'feed-status-dot');
  dot.setAttribute('aria-hidden', 'true');
  wrap.append(dot, el('span', label));
  return wrap;
}

function presenceChip(member) {
  const chip = el('span', '', 'feed-presence-chip');
  chip.dataset.tone = member.tone || 'idle';
  if (member.busy) chip.dataset.busy = 'true';
  if (member.hasUnreadDelivery) chip.dataset.unreadDelivery = 'true';
  if (member.actor) chip.style.setProperty('--avatar-tone', stationColor(member.actor));
  const detail = [member.name, member.summaryLine || [member.stateText, member.channelText].filter(Boolean).join(' · '), member.trafficText].filter(Boolean).join(' · ');
  chip.title = detail;
  chip.setAttribute('aria-label', detail);
  const orb = el('span', member.initial || (member.name || '?').slice(0, 1).toUpperCase(), 'feed-presence-orb');
  orb.setAttribute('aria-hidden', 'true');
  const label = el('span', member.name, 'feed-presence-name');
  chip.append(orb, label);
  return chip;
}

function avatarBadge(item) {
  const badge = el('span', '', 'feed-avatar' + (item.actor ? '' : ' feed-avatar-system'));
  badge.setAttribute('aria-hidden', 'true');
  if (item.actor) {
    badge.style.setProperty('--avatar-tone', stationColor(item.actor));
    badge.textContent = (item.author || '?').slice(0, 1).toUpperCase();
  } else {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const p = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    p.setAttribute('d', iconPaths[item.icon] || iconPaths.alert);
    svg.append(p);
    badge.append(svg);
  }
  return badge;
}

const syncOptions = (select, items) => {
  const key = JSON.stringify(items);
  if (select.dataset.key === key) return;
  const prev = select.value;
  select.replaceChildren(...items.map(([id, name]) => new Option(name, id)));
  if (items.some(([id]) => id === prev)) select.value = prev;
  select.dataset.key = key;
};

// AI-CHAIN: link.canvas -> link.sharing | 右下角只读展示项目动态，按需查看来源与成员实况 | link | link.sharing
// AI-CHAIN: link.sharing -> link.presence | 区分已送到、已签收、已接手、暂停、失联与未知，绝不伪造群聊或接手人 | link | link.presence, link.sharing
export function setupProjectBoard({read, source, labels, visible, isDemo = () => false}) {
  const panel = $('station-board');
  const select = $('share-project');
  const projectLabel = $('share-project-label');
  const summaryEl = $('share-summary');
  const presenceEl = $('share-presence');
  const bannerEl = $('share-banner');
  const jumpNew = $('share-jump-new');
  const list = $('share-list');
  const moreWrap = $('share-more');
  const build = $('share-build');
  const membersWrap = $('share-members');
  const health = $('share-health');

  let project = '', enabled, roster = [], timer = 0, version = 0, stamp = '';
  let refreshing = false, office = '', lastData = null, lastSeenSeq = 0;
  let unavailable = false, pending = null, lastReadAt = 0;

  if (build?.firstElementChild) {
    build.firstElementChild.replaceChildren(statusInline('build', '构建'));
    build.setAttribute('aria-label', '构建与回放');
  }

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
    if (!project || !lastReadAt) {
      render(buildProjectFeed({project, readable:false, labels}));
      return;
    }
    // A failed project read is not a report about any individual station.
    // Keep public ownership, history and message counts without live evidence.
    const stations = (lastData?.stations || roster).map(({actor,name,receive_mode,communication,traffic,reported_at}) =>
      ({actor,name,receive_mode,communication,traffic,reported_at,state:'unknown',reported:false}));
    const feed = buildProjectFeed({project, projectName:projectLabel?.textContent || project,
      data:{...lastData,stations}, enabled:enabled !== false, labels});
    feed.banner = '项目动态未更新，显示上次读取的进展（' + formatClock(lastReadAt) + '）';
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
    stamp = '';
    roster = [];
    lastData = null;
    lastReadAt = 0;
    lastSeenSeq = 0;
    list.replaceChildren();
    membersWrap?.replaceChildren();
    if (summaryEl) summaryEl.textContent = '';
    if (presenceEl) { presenceEl.hidden = true; presenceEl.replaceChildren(); }
    if (bannerEl) { bannerEl.hidden = true; bannerEl.textContent = ''; }
    if (jumpNew) jumpNew.hidden = true;
    if (moreWrap) moreWrap.hidden = true;
    if (build) {
      build.hidden = true;
      if (build.lastElementChild) build.lastElementChild.textContent = '';
    }
    if (health) health.textContent = '';
  }

  function switchTo(next) {
    project = next;
    resetPanel();
  }

  function renderDetailsBlock(details, headline = '') {
    const body = el('div', '', 'feed-detail-body');
    if (details.fullText && details.fullText !== headline) {
      body.append(el('p', details.fullText, 'feed-detail-full'));
    }
    const rows = [
      ['来源', details.source],
      ['负责方', details.owner],
      ['最后确认步骤', details.lastStep],
      ['何时可接续', details.resumableAt],
    ];
    if (details.at) rows.push(['记录时间', formatClock(details.at)]);
    if (details.ref) rows.push(['关联编号', details.ref]);
    if (details.note) rows.push(['补充说明', details.note]);
    const dl = el('dl', '', 'feed-meta-grid');
    for (const [k, v] of rows) {
      const dd = el('dd', v);
      if (v === '未知') dd.dataset.unknown = 'true';
      dl.append(el('dt', k), dd);
    }
    body.append(dl);
    if (details.paths?.length) {
      const pathWrap = el('div', '', 'feed-paths');
      pathWrap.append(el('small', `涉及路径（${details.paths.length}）`));
      // A claim can name 32 paths and a formal task 64. All are already
      // public and bounded by the office. Keep every path in the open detail.
      for (const p of details.paths) pathWrap.append(el('code', p));
      body.append(pathWrap);
    }
    return body;
  }

  function render(feed) {
    const key = JSON.stringify([feed.project, feed.mode, feed.banner, feed.emptyState, feed.summary, feed.items, feed.members, feed.build]);
    if (key === stamp) return;

    const prevScroll = list.scrollTop;
    const readingOld = prevScroll > 24;
    const hasNewUpdates = readingOld && feed.latestSeq > lastSeenSeq && lastSeenSeq > 0;
    const expanded = new Set([...list.querySelectorAll('details[data-feed][open]')].map(d => d.dataset.feed));
    const focusedFeed = document.activeElement?.closest('[data-feed]')?.dataset.feed;

    stamp = key;
    if (feed.latestSeq > lastSeenSeq && !readingOld) lastSeenSeq = feed.latestSeq;

    if (summaryEl) summaryEl.textContent = feed.summary;
    if (presenceEl) {
      const listMembers = Array.isArray(feed.presence) ? feed.presence : (feed.members || []).slice(0, 8);
      presenceEl.hidden = !listMembers.length;
      if (listMembers.length) {
        const pFrag = document.createDocumentFragment();
        for (const m of listMembers) pFrag.append(presenceChip(m));
        presenceEl.replaceChildren(pFrag);
      } else {
        presenceEl.replaceChildren();
      }
    }
    if (bannerEl) {
      bannerEl.textContent = feed.banner;
      bannerEl.hidden = !feed.banner;
    }
    if (jumpNew) {
      jumpNew.hidden = !hasNewUpdates;
      if (hasNewUpdates) jumpNew.dataset.latestSeq = String(feed.latestSeq);
    }

    const frag = document.createDocumentFragment();
    if (feed.emptyState && !feed.items.length) {
      frag.append(el('p', feed.emptyState, 'feed-empty'));
    } else {
      const hasCurrent = feed.items.some(i => i.section !== 'history');
      const historyItems = feed.items.filter(i => i.section === 'history');
      const hasHistory = historyItems.length > 0;
      const historyGroups = new Set(historyItems.map(i => i.timeGroup).filter(Boolean));
      const showSections = hasCurrent && hasHistory;
      const showTimeGroups = historyGroups.size > 1 || (showSections && historyGroups.size === 1);
      let activeSection = '', activeTimeGroup = '';
      for (const item of feed.items) {
        const sec = item.section === 'history' ? 'history' : 'current';
        const tGroup = sec === 'history' ? (item.timeGroup || '') : '';
        if (sec === 'current' && showSections && activeSection !== 'current') {
          activeSection = 'current';
          const heading = el('div', '当前在办', 'feed-section-label');
          heading.dataset.section = 'current';
          frag.append(heading);
        } else if (sec === 'history') {
          if (showTimeGroups && tGroup && tGroup !== activeTimeGroup) {
            const firstHistory = activeSection !== 'history';
            activeSection = 'history';
            activeTimeGroup = tGroup;
            const label = firstHistory && showSections ? `近期动态 · ${tGroup}` : tGroup;
            const heading = el('div', label, 'feed-section-label');
            heading.dataset.section = firstHistory ? 'history' : 'time-group';
            heading.dataset.timeGroup = tGroup;
            frag.append(heading);
          } else if (showSections && activeSection !== 'history') {
            activeSection = 'history';
            const heading = el('div', '历史记录', 'feed-section-label');
            heading.dataset.section = 'history';
            frag.append(heading);
          }
        }
        const hasDetails = Boolean(item.details);
        const container = el(hasDetails ? 'details' : 'article', '',
          'feed-row' + (item.groupWithPrevious ? ' feed-grouped' : '') + (item.standalone ? ' feed-standalone' : ''));
        container.dataset.feed = item.id;
        container.dataset.tone = item.tone || 'idle';
        container.dataset.section = sec;
        if (hasDetails) container.open = expanded.has(item.id);

        const head = el(hasDetails ? 'summary' : 'div', '', 'feed-row-head');
        const avatarCol = el('div', '', 'feed-avatar-col');
        if (!item.groupWithPrevious) avatarCol.append(avatarBadge(item));
        const mainCol = el('div', '', 'feed-main-col');
        if (item.actor) container.style.setProperty('--row-tone', stationColor(item.actor));
        const topLine = el('div', '', 'feed-top-line');
        if (!item.groupWithPrevious) {
          topLine.append(el('strong', item.author, 'feed-author'));
        }
        const metaRight = el('span', '', 'feed-meta-right');
        metaRight.append(statusInline(item.icon, item.badge));
        if (item.timeText) metaRight.append(el('time', item.timeText, 'feed-time'));
        if (hasDetails) metaRight.append(el('span', '›', 'feed-chevron'));
        topLine.append(metaRight);
        mainCol.append(topLine);
        const msgLine = el('div', '', 'feed-msg-line');
        msgLine.append(el('span', item.headline, 'feed-headline'));
        mainCol.append(msgLine);
        if (item.subline) mainCol.append(el('div', item.subline, 'feed-subline'));
        head.append(avatarCol, mainCol);
        container.append(head);

        if (hasDetails) container.append(renderDetailsBlock(item.details, item.headline));
        frag.append(container);
      }
    }

    list.replaceChildren(frag);
    list.scrollTop = prevScroll;

    // Optional expandable project details (members + build queue) - collapsed by default so first screen stays clean
    const queue = feed.build;
    const hasBuild = Boolean(queue && (queue.jobs?.length || queue.last || queue.recent?.length || queue.state === 'unavailable'));
    if (build) {
      build.hidden = !hasBuild;
      if (hasBuild) {
        const {text, tone, at} = buildStatus(queue);
        build.dataset.tone = tone;
        const round = queue.jobs?.find(j => j.started && j.observation) || (!queue.jobs?.length && queue.last);
        const info = round?.observation;
        build.lastElementChild.textContent = (text === '构建' ? '构建中' : text)
          + (info?.build ? ' · ' + info.build.slice(0, 8) : '')
          + (at ? ' · ' + formatClock(at) : '');
      }
    }
    if (membersWrap) {
      const mFrag = document.createDocumentFragment();
      for (const m of feed.members) {
        const row = el('div', '', 'feed-member-line');
        const head = el('div', '', 'feed-member-top');
        head.append(el('strong', m.name), el('small', m.summaryLine || [m.stateText, m.channelText].filter(Boolean).join(' · ')));
        row.append(head);
        const metaText = `最后步骤：${m.lastStep} · 接续：${m.resumableAt}`;
        row.append(el('small', metaText, 'feed-member-meta'));
        if (m.trafficText) row.append(el('small', m.trafficText, 'feed-member-traffic'));
        mFrag.append(row);
      }
      membersWrap.replaceChildren(mFrag);
    }
    if (moreWrap) moreWrap.hidden = !hasBuild && !feed.members.length;
    if (health) health.textContent = '';
    if (focusedFeed) list.querySelector('[data-feed="' + CSS.escape(focusedFeed) + '"] summary')?.focus({preventScroll: true});
  }

  async function refresh() {
    if (!active() || refreshing) return;
    refreshing = true;
    const id = ++version;
    try {
      if (isDemo()) {
        render({
          project: 'demo',
          projectName: '模拟视图',
          mode: 'demo',
          banner: '当前处于模拟模式，不混排正式项目动态',
          emptyState: '退出模拟后查看真实项目动态',
          summary: '模拟模式（仅作画布演示）',
          counts: {busy: 0, unassigned: 0, waiting: 0, paused: 0, lost: 0, totalMembers: 0},
          items: [],
          members: [],
          build: null,
          latestSeq: 0,
          readOnly: true,
        });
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
      lastData = data;
      lastReadAt = Date.now();
    } catch (error) {
      if (id === version) {
        if (officeViewDenied(error)) {
          resetPanel();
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

  if (jumpNew) {
    jumpNew.onclick = () => {
      const reduced = document.body.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({top: 0, behavior: reduced ? 'auto' : 'smooth'});
      lastSeenSeq = Number(jumpNew.dataset.latestSeq || lastSeenSeq);
      jumpNew.hidden = true;
    };
  }

  list.addEventListener('scroll', () => {
    if (list.scrollTop <= 12 && jumpNew && !jumpNew.hidden) {
      lastSeenSeq = Number(jumpNew.dataset.latestSeq || lastSeenSeq);
      jumpNew.hidden = true;
    }
  }, {passive: true});


  panel.addEventListener('toggle', () => {
    clearInterval(timer);
    invalidate();
    if (panel.matches(':popover-open')) {
      void refresh();
      timer = setInterval(refresh, 5000);
    }
  });
  window.addEventListener('pagehide', () => clearInterval(timer), {once: true});
  return {track, refresh, disconnect};
}
