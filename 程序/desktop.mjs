import { actionButton, icon, iconButton, installTips, setIconLabel } from '../中枢/库/controls.mjs';
import { mediaSource, applyLook } from '../中枢/库/media.mjs';
import { createHome } from './home.mjs';
import { createDrawer } from './inbox.mjs';
import { createSettings } from './settings.mjs';

const $ = id => document.getElementById(id);
const bridge = window.aieyra;

function desk(initial) {
  let state = initial, view = 'home', drawerOpen = false;
  const listeners = new Set();
  const compact = matchMedia('(max-width: 860px)');
  const select = iconButton('menu', '会话菜单', { id: 'dock-sessions' });
  const homeButton = iconButton('house', 'OS 首页', { id: 'dock-home' });
  const settingsButton = iconButton('settings', '设置', { id: 'api-bubble' });
  $('desktop-dock').append(select, homeButton, settingsButton);
  const model = $('model-display');
  model.append(icon('plug'), document.createElement('span'));
  const windowBar = document.querySelector('.window-controls');
  for (const [action, label, glyph] of [['minimize', '最小化', 'minus'], ['maximize', '最大化或还原', 'square'], ['close', '关闭窗口', 'x']]) {
    const button = iconButton(glyph, label, { id: action + '-window', tip: false });
    button.onclick = () => void bridge.window(action);
    windowBar.append(button);
  }
  const reader = () => state;
  function receive(next) {
    if (!next || next.revision <= state.revision) return;
    state = { ...state, ...next };
    updateFrame();
    for (const notify of listeners) notify(state);
  }
  async function act(action, data) {
    const result = await bridge.act(action, data);
    if (!result.ok) throw Error(result.error);
    receive(result.state);
    return result.value;
  }
  function updateFrame() {
    applyLook(document.body, state.appearance);
    const profile = state.profile, wallpaper = $('desktop-background'), source = mediaSource(state.media, profile.background);
    wallpaper.style.setProperty('--wallpaper', source ? 'url("' + source + '")' : 'none');
    wallpaper.style.setProperty('--wallpaper-blur', profile.backgroundBlur + 'px');
    wallpaper.style.setProperty('--wallpaper-shade', String(profile.backgroundShade / 100));
    document.body.style.setProperty('--chat-blur', profile.chatBlur + 'px');
    document.body.style.setProperty('--chat-shade', String(profile.chatShade / 100));
    model.lastElementChild.textContent = state.connection.model || '连接模型';
    model.dataset.tip = state.connection.model ? '模型连接 · ' + state.connection.model : '模型连接';
  }
  const settings = createSettings($('onboarding'), { read: reader, act });
  const home = createHome({ read: reader, act, configure: () => setView('settings', 'connection') });
  const drawer = createDrawer({ read: reader, act, enterHome: () => {
    setDrawer(false);
    setView('home');
    home.focus();
  } });
  listeners.add(settings.update);
  listeners.add(home.update);
  listeners.add(drawer.update);
  function syncDrawerInput() {
    for (const id of ['screen', 'onboarding']) {
      const panel = $(id), blocked = drawerOpen && compact.matches;
      if (blocked && panel.contains(document.activeElement)) select.focus({ preventScroll: true });
      panel.inert = blocked;
    }
  }
  compact.addEventListener('change', syncDrawerInput);
  function setView(next, tab) {
    const changed = view !== next;
    view = next;
    document.body.dataset.view = view;
    $('screen').hidden = view !== 'home';
    $('onboarding').hidden = view !== 'settings';
    (view === 'home' ? settingsButton : homeButton).removeAttribute('aria-current');
    (view === 'home' ? homeButton : settingsButton).setAttribute('aria-current', 'page');
    if (changed || view === 'settings') setDrawer(false);
    if (view === 'settings') settings.show(tab, changed || Boolean(tab));
    if (view === 'home' && changed) home.resumed();
  }
  function setDrawer(open, focus = false) {
    if (drawerOpen === open) return;
    drawerOpen = open;
    document.body.classList.toggle('session-drawer-open', open);
    $('home-inbox').inert = !open;
    $('drawer-scrim').hidden = !open;
    select.setAttribute('aria-expanded', String(open));
    setIconLabel(select, open ? '收起会话菜单' : '会话菜单');
    if (open) drawer.update(state);
    else drawer.dismiss();
    syncDrawerInput();
    if (focus && !open) select.focus({ preventScroll: true });
    if (focus && open) {
      drawer.focus();
      if (document.activeElement === select) requestAnimationFrame(() => {
        if (drawerOpen && document.activeElement === select) drawer.focus();
      });
    }
  }
  select.setAttribute('aria-controls', 'home-inbox');
  select.setAttribute('aria-expanded', 'false');
  select.onclick = event => setDrawer(!drawerOpen, event.detail === 0 || compact.matches);
  $('drawer-scrim').onclick = () => setDrawer(false, true);
  homeButton.onclick = () => setView('home');
  homeButton.ondblclick = () => {
    setDrawer(false);
    void act('select', { id: 'eyra' }).then(() => { setView('home'); home.focus(); }).catch(home.error);
  };
  settingsButton.onclick = () => setView('settings');
  model.onclick = () => setView('settings', 'connection');
  document.body.onkeydown = event => {
    if (event.defaultPrevented || event.key !== 'Escape' || document.querySelector('dialog:modal, .station-menu:popover-open')) return;
    if (drawerOpen) setDrawer(false, true);
    else if (view === 'settings') { setView('home'); homeButton.focus(); }
  };
  installTips();
  const syncVisibility = () => { document.body.dataset.uiHidden = String(document.hidden); };
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();
  const stop = bridge.observe(receive);
  window.addEventListener('pagehide', stop, { once: true });
  updateFrame();
  home.update(state);
  drawer.update(state);
  setView('home');
}

try {
  const result = await bridge.read();
  if (!result.ok) throw Error(result.error);
  desk(result.state);
} catch (error) {
  console.error(error);
  const notice = $('startup-error'), retry = actionButton('重试', { primary: true });
  notice.textContent = '没有打开研发工作区。';
  retry.onclick = () => location.reload();
  notice.append(retry);
  notice.hidden = false;
}
