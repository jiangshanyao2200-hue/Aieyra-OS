import {sharedPaths} from './station-map.mjs';

// AI-CHAIN: link.sharing -> link.presence | 只投影项目公开范围和工位收件统计，不接收原件或更新回执 | link | link.sharing
const array = value => Array.isArray(value) ? value : [];
const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const paths = items => array(items).filter(p => typeof p === 'string' && p.length);
const namedPath = p => p === '*' ? '整个项目' : p;
const statuses = {planned:'待认领', doing:'进行中', blocked:'受阻', delivered:'待验收', accepted:'已验收'};

// The public preview is authoritative for reservations. Canvas tasks supply
// planned ranges and dependency IDs, never evidence of an acquired write.
export function inboxProjection(project, board, tasks, actor = '') {
  const members = new Map(array(board?.stations).filter(s => s?.actor).map(s=>[s.actor,s]));
  const who = id => members.get(id)?.name || '项目工位';
  const relevant = (...ids) => !actor || ids.includes(actor);
  const mail = [], reservations = [], overlaps = [], dependencies = [], releases = [];
  const seen = new Set();
  const add = (group, row) => {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {seen.add(key);group.push(row);}
  };
  for (const [id,m] of members) {
    if (!relevant(id)) continue;
    const t = m.traffic || {};
    const unread=count(t.unread), pending=count(t.awaiting_action), doing=count(t.in_progress);
    if (unread || pending || doing) mail.push({
      label:who(id), unread, text:[unread && unread+' 待签收', pending && pending+' 待接手', doing && doing+' 已接手'].filter(Boolean).join(' · '),
    });
  }
  const scope = [], byTask = new Map(), indexByTask = new Map();
  for (const item of [...array(board?.claims),...array(board?.task_claims)]) {
    if (!members.has(item?.actor)) continue;
    const write_paths=paths(item.paths);
    if (!write_paths.length) continue;
    scope.push({actor:item.actor,write_paths,held:true});
    if (relevant(item.actor)) reservations.push({
      label:who(item.actor), text:item.status==='blocked'?'受阻，保留认领':item.task?'在办工单':'临时认领',
      paths:write_paths.map(namedPath)
    });
  }
  for (const task of array(tasks)) {
    if (!task?.id || task.project!==project) continue;
    const responsible=task.owner || task.assignee;
    if (!members.has(responsible)) continue;
    byTask.set(task.id, {task,responsible});
    if (task.status==='planned') scope.push({actor:responsible,write_paths:paths(task.write_paths),scope:task.scope});
  }
  for (const {task,responsible} of byTask.values()) {
    if (!['planned','doing','blocked'].includes(task.status)) continue;
    for (const id of array(task.depends_on)) {
      const previous=byTask.get(id);
      if (!previous || !relevant(responsible,previous.responsible)) continue;
      const upstream=previous.task;
      add(dependencies, {
        label:who(responsible)+' 依赖 '+who(previous.responsible),
        text:(task.title || task.id)+' ← '+(upstream.title || id)+' · '+(statuses[upstream.status] || '待核对')
      });
    }
  }
  for (const [index,a] of scope.entries()) for (let j=index+1;j<scope.length;j++) {
    const b=scope[j];
    if (a.actor===b.actor || !relevant(a.actor,b.actor)) continue;
    const common=sharedPaths(a,b,indexByTask);
    if (!common.length) continue;
    const holder=a.held?a:b;
    const text=a.held && b.held?'双方均已认领':
      a.held || b.held?who(holder.actor)+' 已认领':'计划相交，未认领';
    add(overlaps,{label:who(a.actor)+' · '+who(b.actor),text,paths:common.map(namedPath)});
  }
  // A release is a historical event. The same path can already be held again.
  for (const e of [...array(board?.events)].reverse()) {
    if (e?.action!=='finish' || !members.has(e.actor)) continue;
    const released=paths(e.paths);
    const releasedScope={write_paths:released};
    if (!released.length || (!relevant(e.actor) && !scope.some(s=>s.actor===actor && sharedPaths(s,releasedScope,indexByTask).length))) continue;
    releases.push({label:who(e.actor),text:'已释放',paths:released.map(namedPath)});
  }
  return {mail,overlaps,dependencies,reservations,releases};
}

function node(tag, text, cls) {
  const el=document.createElement(tag);
  if (text) el.textContent=text;
  if (cls) el.className=cls;
  return el;
}

const icons = {
  working:'radio', done:'check', waiting:'circle-dashed', paused:'pause', lost:'x',
  alert:'scan', warn:'waypoints', mail:'messages-square', dependency:'network',
  owned:'clipboard-list', released:'send', info:'circle-dot', idle:'circle-dot',
};

// Both views use the same non-interactive row. Keep the action accessible even
// when its icon is the only visible cue, and allow paths to be selected.
export function activityRow({kind, action, label, text, paths}, cls) {
  const item = node('article', '', cls);
  item.dataset.kind = kind;
  const icon = node('i');
  icon.dataset.icon = icons[kind] || icons.info;
  icon.setAttribute('role','img');
  icon.setAttribute('aria-label', action);
  const body = node('div');
  body.append(node('strong',label,'feed-author'));
  if (text) body.append(node('span',text,'feed-headline'));
  for (const path of paths || []) body.append(node('code',path));
  item.append(icon,body);
  return item;
}

export function renderInbox(view, target, available) {
  const frag=document.createDocumentFragment();
  const groups=[
    ['范围相交',view.overlaps,'warn'],['工位收件',view.mail,'mail'],
    ['任务依赖',view.dependencies,'dependency'],['当前认领',view.reservations,'owned'],
    ['近期释放',view.releases,'released']
  ];
  for (const [action,items,kind] of groups) {
    for (const row of items) frag.append(activityRow({...row,action,kind},'inbox-row'));
  }
  if (!groups.some(([,items])=>items.length)) {
    frag.append(node('p',available?'暂无协作事项':'暂无公开工单','inbox-empty'));
  }
  const scroll=target.scrollTop;
  target.replaceChildren(frag);
  target.scrollTop=scroll;
}
