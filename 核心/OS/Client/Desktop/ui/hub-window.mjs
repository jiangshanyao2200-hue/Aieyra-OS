// AI-SPEC: hub.standalone-window | 中枢独立窗口复用同一套 setupHubProgram 画布、运行感知与只读知识库 | 知识库/02-中枢下钻知识路标与缺陷治本执行计划.md
import {createHubTelemetry} from './runtime-immune.mjs';
import {subscribeWindowTheme} from './window-theme.mjs';
import {setupHubProgram} from '../../../../../中枢/AIDEBUG/map.mjs';

const api = window.aieyra;
const ext = window.aieyraExtension;

const theme = subscribeWindowTheme(ext || api, document.body, {chat: true});
void theme.refresh().catch(() => {});

let currentView = '';
const navigation = {
  register() {},
  is: id => currentView === id,
  open(id) {
    currentView = id;
    const el = document.getElementById(id);
    if (el) el.hidden = false;
    document.body.dataset.view = id;
    document.dispatchEvent(new Event('workspace-view-change'));
  },
  resume() {
    // 独立窗口按 Esc 回到根层后不再关闭整窗，保持中枢主拓扑停驻
    if (currentView !== 'hub-view') this.open('hub-view');
  },
};

// Standalone renderers have their own Window. Subscribe before opening
// the map, without installing another FPS monitor.
const telemetry = createHubTelemetry({win:window,doc:document,api});
const openHub = setupHubProgram(api, navigation, document);
if (typeof openHub === 'function') openHub();

const stopOverlayBounds = api?.onHubOverlayBounds?.(detail => {
  document.dispatchEvent(new CustomEvent('hub-overlay-bounds', { detail }));
});

window.addEventListener('beforeunload', () => {
  stopOverlayBounds?.();
  telemetry.close();
  theme.close();
}, {once: true});
