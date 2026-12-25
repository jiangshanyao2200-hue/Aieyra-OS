const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { devDependencies: { electron: version } } = require('./OS/Client/Desktop/package.json');

try {
  const local = process.env.LOCALAPPDATA;
  if (!local || process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error('The research desktop currently uses Electron for Windows x64.');
  }
  const bundled = path.join(__dirname, 'OS', 'Client', 'Desktop', 'node_modules', 'electron', 'dist');
  if (fs.existsSync(path.join(bundled, 'electron.exe')) &&
      fs.existsSync(path.join(bundled, 'version')) &&
      fs.readFileSync(path.join(bundled, 'version'), 'utf8').trim() === version) {
    console.log(path.join(bundled, 'electron.exe'));
    return;
  }
  const root = path.join(local, 'AieyraOS-PublicSource', 'Runtime');
  const target = path.join(root, 'electron-' + version);
  if (!fs.existsSync(path.join(target, 'electron.exe'))) {
    const cache = path.join(local, 'electron', 'Cache');
    const name = 'electron-v' + version + '-win32-x64.zip';
    const archive = fs.existsSync(cache) && fs.readdirSync(cache, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => path.join(cache, entry.name, name))
      .find(file => fs.existsSync(file));
    if (!archive) throw new Error('Offline Electron archive not found: ' + name);
    fs.mkdirSync(root, { recursive: true });
    const staging = fs.mkdtempSync(path.join(fs.realpathSync(root), 'extract-'));
    try {
      execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-xf', archive, '-C', staging], { stdio: 'inherit', windowsHide: true });
      for (const required of ['electron.exe', 'resources.pak', 'icudtl.dat']) {
        if (!fs.statSync(path.join(staging, required)).isFile()) throw new Error('Incomplete Electron archive.');
      }
      try {
        fs.renameSync(staging, target);
      } catch (error) {
        if (!fs.existsSync(path.join(target, 'electron.exe'))) throw error;
      }
    } finally {
      if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
    }
  }
  console.log(path.join(target, 'electron.exe'));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
