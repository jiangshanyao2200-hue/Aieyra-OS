'use strict';

const path = require('node:path');
const { app, BrowserWindow, clipboard, ipcMain, Menu, dialog, session } = require('electron');
const research = require('./research-office.cjs');
const isolated = process.env.AIEYRA_LINK_TEST_ROOT;
const aiDebug = app.commandLine.hasSwitch('aidebug');
app.commandLine.appendSwitch('disable-background-networking');
if (!aiDebug) research.configure();
const { ServiceHost } = require('./service-host.cjs');
const officeProcess = require('./office-process.cjs');
const windowStatus = require('./window-status.cjs');
const { profileRoot, officePort } = require('./profile.cjs');

const smoke50 = aiDebug && app.commandLine.hasSwitch('aidebug-smoke50');
const backgroundSmoke = smoke50 && app.commandLine.hasSwitch('aidebug-background');
// Inspect runs must not add the two automatic debug seats. This applies to
// the small organization exercise as well as the 50-seat smoke run.
const inspectSmoke = aiDebug && app.commandLine.hasSwitch('aidebug-inspect');
if (backgroundSmoke) require('node:os').setPriority(0, require('node:os').constants.priority.PRIORITY_BELOW_NORMAL);
const name = smoke50 ? 'Aieyra Link AIDEBUG Teams' : aiDebug ? 'Aieyra Link AIDEBUG' : 'Aieyra Link';
const dataRoot = profileRoot(smoke50 ? ' AIDEBUG Teams' : aiDebug ? ' AIDEBUG' : '');
if (!aiDebug && officePort) research.enterProfile(dataRoot);
app.setName(name);
const appId = aiDebug ? 'Aieyra.Link.Standalone.AIDEBUG' : 'Aieyra.OS.PublicSource.Link.Office';
if (process.platform === 'win32') app.setAppUserModelId(appId);
require('node:fs').mkdirSync(path.join(dataRoot, 'desktop'), {recursive:true});
app.setPath('userData', path.join(dataRoot, 'desktop'));
const testing = Boolean(isolated) && app.commandLine.hasSwitch('remote-debugging-port');
const showWindow = !backgroundSmoke && (!testing ||
  (aiDebug && app.commandLine.hasSwitch('aidebug-foreground')));

let office;
let officeOrigin;
let window;
let statusServer;
let quitting = false;
// Only the legacy standalone debug run creates synthetic stations.
let debugStations = null;
if (aiDebug && !inspectSmoke) {
  const host = path.resolve(__dirname, '../../AIDEBUG/host.cjs');
  if (!require('node:fs').existsSync(host)) {
    throw new Error('当前 Link 未附带独立调试工位。请在 Aieyra OS 工程根目录运行 AIDEBUG.cmd replay link --isolated。');
  }
  const { DebugStations } = require(host);
  debugStations = new DebugStations(dataRoot, smoke50, backgroundSmoke ? () => app.quit() : null);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_, argv) => {
    debugStations?.request(argv);
    if (window && showWindow) {
      if (aiDebug && argv.includes('--simulate') && officeOrigin) void window.loadURL(officeOrigin+'/#simulation');
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    window = new BrowserWindow({
      width: 1280, height: 830, minWidth: 360, minHeight: 560,
      title: name, backgroundColor: '#171a1b', icon: path.join(__dirname, 'link-mark.png'),
      titleBarStyle: 'hidden', titleBarOverlay: { color: '#171a1b', symbolColor: '#bcc5c0', height: 28 },
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: testing,
        backgroundThrottling: !backgroundSmoke && !testing,
        offscreen: (inspectSmoke || testing) && !showWindow,
        preload: path.join(__dirname, 'link-preload.cjs') },
    });
    if (process.platform === 'win32') {
      window.setAppDetails({
        appId, appIconPath: path.join(__dirname, 'link-mark.ico'), appIconIndex: 0,
        relaunchCommand: aiDebug ? `"${process.execPath}" "${app.getAppPath()}" --aidebug` :
          `"${research.launcher}"`,
        relaunchDisplayName: name,
      });
    }
    window.on('closed', () => { statusServer?.close(); window = null; });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => {
      if (!officeOrigin || event.url.split('#')[0] !== officeOrigin + '/') event.preventDefault();
    });
    window.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && (input.key === 'F5' || (input.control && input.key.toLowerCase() === 'r'))) {
        event.preventDefault();
        window.webContents.reloadIgnoringCache();
      }
    });

    const browserSession = session.defaultSession;
    browserSession.setPermissionRequestHandler((_contents, permission, answer) => {
      answer(permission === 'clipboard-sanitized-write');
    });
    browserSession.setPermissionCheckHandler((_contents, permission) => permission === 'clipboard-sanitized-write');
    browserSession.webRequest.onBeforeRequest((details, done) => {
      done({ cancel: !officeOrigin || new URL(details.url).origin !== officeOrigin });
    });

    if (aiDebug) {
      office = new ServiceHost({
        linkRoot: path.resolve(__dirname, '..'), dataRoot, runtimeRoot: path.join(dataRoot, 'runtime'),
        localLink: true, aiDebug, port: testing ? 0 : smoke50 ? 17937 : 17936,
      });
      officeOrigin = await office.start();
    } else {
      const service = await officeProcess.start(process.execPath, dataRoot, officePort);
      officeOrigin = research.confirm(service, officePort).origin;
    }
    const origin = officeOrigin;
    const team = require('./os-team.cjs');
    const fallback = team.offlineSeats();
    ipcMain.handle('link:os-seats', event => {
      if (event.sender !== window?.webContents || event.senderFrame !== event.sender.mainFrame ||
          event.senderFrame.url.split('#')[0] !== origin + '/') throw new Error('invalid_seats_source');
      return team.read(dataRoot, fallback);
    });
    ipcMain.handle('link:recover-office', async event => {
      if (event.sender !== window?.webContents || event.senderFrame !== event.sender.mainFrame ||
          new URL(event.senderFrame.url).origin !== origin) throw new Error('invalid_recovery_source');
      if (!aiDebug) {
        const live = await officeProcess.start(process.execPath, dataRoot, Number(new URL(origin).port));
        if (research.confirm(live, officePort).origin !== origin) throw new Error('office_origin_changed');
      }
    });
    ipcMain.handle('link:copy-access', async (event, project) => {
      if (event.sender !== window?.webContents || event.senderFrame !== event.sender.mainFrame ||
          new URL(event.senderFrame.url).origin !== origin) throw new Error('invalid_copy_source');
      const response = await fetch(origin+'/api/office/guide', {redirect:'error', signal:AbortSignal.timeout(5000)});
      if (!response.ok) throw new Error('guide_unavailable');
      const { accessCommand } = await import('../office/web/access-guide.mjs');
      const text = accessCommand(await response.json(), project);
      await clipboard.writeText(text);
      if ((await clipboard.readText()).replace(/\r\n/g,'\n') !== text) throw new Error('clipboard_write_failed');
      return true;
    });
    if (!quitting && window) {
      if (debugStations) debugStations.start(office, process.argv);
      await window.loadURL(origin+(aiDebug && app.commandLine.hasSwitch('simulate')?'/#simulation':''));
      if (window && !aiDebug) {
        statusServer = windowStatus.serve(dataRoot, async () => {
          const contents = window.webContents;
          const shell = {pid:process.pid, shell_release:app.getVersion()};
          if (contents.isCrashed() || contents.isLoadingMainFrame() || contents.getURL() !== origin + '/') return shell;
          const view = await contents.executeJavaScript(
            '({document_release:document.documentElement.dataset.release,runtime_id:document.getElementById("canvas")?.dataset.runtimeId})'
          );
          return {...shell, ...view};
        });
      }
      if (window && showWindow) {
        window.show();
        window.focus();
      }
    }
  }).catch(error => {
    if (!quitting && !testing) {
      const message = {
        already_running: '已有本地办公室正在使用。退出后可重新打开 Aieyra Link。',
        legacy_office_close_window_to_upgrade: '关闭旧版 Link 窗口后，从桌面重新打开。',
        office_identity_unconfirmed: '办公室的端口或运行身份不一致，已保留原服务。',
        office_release_mismatch: '请重启独立 Link 的本机办公室，再打开窗口。',
        office_port_in_use: '独立 Link 的本机端口已被占用。',
        office_development_source_mismatch: '资料目录正在由另一份 Link 程序使用。',
      }[error.message] || '本地 Link 启动失败（' + error.message + '）。';
      dialog.showErrorBox('Aieyra Link', message);
    }
    if (testing) console.error(error, office?.diagnostics);
    void office?.stop().finally(() => app.exit(1));
    if (!office) app.exit(1);
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', event => {
    if (!office || quitting) return;
    event.preventDefault();
    quitting = true;
    Promise.resolve(debugStations?.stop()).finally(() => office.stop())
      .then(() => app.exit(office.exitCode ?? 1), () => app.exit(1));
  });
}
