const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, ipcMain, safeStorage, dialog, nativeImage } = require('electron');
const { openWorkspace } = require('./workspace.cjs');
const { UserError } = require('./eyra.cjs');

const root = path.resolve(__dirname, '..');
const profile = process.env.AIEYRA_RESEARCH_PROFILE || path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'AieyraOS-PublicSource', 'Profile');
const page = path.join(root, '程序', 'index.html');
const pageURL = pathToFileURL(page).href;
fs.mkdirSync(profile, { recursive: true });
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.setAppUserModelId('Aieyra.OS.PublicSource');
app.commandLine.appendSwitch('disable-background-networking');

let window, workspace;
function createWindow() {
  window = new BrowserWindow({
    title: 'Aieyra OS', width: 1120, height: 760, minWidth: 380, minHeight: 470,
    frame: false, show: false, backgroundColor: '#12151a',
    icon: nativeImage.createFromPath(path.join(root, '中枢', '库', '媒体', 'os.ico')),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', event => event.preventDefault());
  contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  contents.session.setPermissionCheckHandler(() => false);
  window.once('ready-to-show', () => window?.show());
  window.on('closed', () => { window = null; });
  window.loadFile(page);
}
const ownFrame = event => window && event.sender === window.webContents &&
  event.senderFrame === window.webContents.mainFrame && event.senderFrame.url === pageURL;
const protect = fn => (event, ...args) => ownFrame(event) ? fn(...args) : { ok: false, error: '界面入口无效。' };

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => workspace?.close());
  app.whenReady().then(() => {
    try {
      workspace = openWorkspace(profile, {
        seal(value) {
          if (!safeStorage.isEncryptionAvailable()) throw new UserError('本机加密不可用，无法保存模型凭据。');
          return safeStorage.encryptString(value).toString('base64');
        },
        unseal(value) {
          try { return safeStorage.decryptString(Buffer.from(value, 'base64')); }
          catch { throw new UserError('无法读取模型凭据，请在模型连接里重新保存。'); }
        },
        publish(state) { if (window && !window.isDestroyed()) window.webContents.send('research:state', state); },
      });
    } catch (error) {
      console.error(error);
      dialog.showErrorBox('Aieyra OS', '无法读取本机资料。原文件没有被覆盖。\n' + profile);
      app.quit();
      return;
    }
    ipcMain.handle('research:read', protect(() => ({ ok: true, state: workspace.initial() })));
    ipcMain.handle('research:act', protect((name, info) => {
      try { return { ok: true, value: workspace.act(name, info), state: workspace.snapshot() }; }
      catch (error) {
        if (!(error instanceof UserError)) console.error(error);
        return { ok: false, error: error instanceof UserError ? error.message : '操作未完成，请重试。' };
      }
    }));
    ipcMain.handle('research:window', protect(action => {
      if (action === 'minimize') window.minimize();
      if (action === 'maximize') window.isMaximized() ? window.unmaximize() : window.maximize();
      if (action === 'close') window.close();
    }));
    createWindow();
  });
}
