// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/tools/AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: fs; path; root; files; run; mode
// Impact: python -B scripts/code-atlas.py show Client/Desktop/tools/check.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');

function files(directory, accepts) {
  return fs.readdirSync(path.join(root, directory), {withFileTypes: true})
    .filter(entry => entry.name !== 'node_modules' && entry.name !== '.git')
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap(entry => {
      const name = path.posix.join(directory, entry.name);
      if (name === '../../Program/official/link') {
        const core = path.resolve(root, '../..');
        const office = require('../host/link-office-status.cjs').linkProductRoot(core);
        if (path.relative(office, fs.realpathSync.native(path.join(root, name)))) {
          throw Error('Link source does not match the installed office');
        }
        // The office also owns user work areas and a bundled Python runtime.
        const base = path.relative(root, office).split(path.sep).join('/');
        const optional=['cloud','AIDEBUG'].filter(part=>fs.existsSync(path.join(office,part)));
        return ['product/desktop','product/office','product/runtime/coordination_core',...optional]
          .flatMap(part => files(path.posix.join(base, part), accepts));
      }
      if (entry.isSymbolicLink()) throw Error('Check input must not be a symlink: ' + name);
      return entry.isDirectory() ? files(name, accepts) : accepts(name) ? [name] : [];
    });
}

function run(args, env = process.env) {
  const result = spawnSync(process.execPath, args, {cwd: root, env, stdio: 'inherit', windowsHide: true});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Check failed with exit code ' + (result.status || 1));
}

const mode = process.argv[2];
if (mode === 'runtime') {
  const dist = path.join(root, 'node_modules', 'electron', 'dist');
  const expected = require('../package.json').devDependencies.electron;
  const executable = process.platform === 'darwin' ? 'Electron.app/Contents/MacOS/Electron'
    : process.platform === 'win32' ? 'electron.exe' : 'electron';
  const regular = file => {
    const stat = fs.statSync(file, {throwIfNoEntry:false});
    return stat?.isFile() && stat.size > 0;
  };
  const versionFile = path.join(dist, 'version');
  if (!regular(path.join(dist, executable)) || !regular(versionFile) ||
      fs.readFileSync(versionFile, 'utf8').trim() !== expected) {
    throw Error('需要 Electron ' + expected + '。请在工程根目录运行 pwsh -NoProfile -File ./Setup-Aieyra.ps1');
  }
  if (process.platform === 'win32') {
    // 保持与独立 Link 启动器的运行库要求一致。
    for (const asset of ['resources/default_app.asar', 'icudtl.dat', 'resources.pak', 'v8_context_snapshot.bin',
                         'ffmpeg.dll', 'locales/zh-CN.pak', 'locales/en-US.pak']) {
      if (!regular(path.join(dist, asset))) {
        throw Error('Electron 缺少有效文件 ' + asset + '。请备份并移出桌面 node_modules 后重跑 Setup-Aieyra.ps1');
      }
    }
  }
  for (const entry of ['host/main.cjs', 'ui/index.html', '../../Program/code/code.mjs', '../../Program/workspace/workspace.mjs']) {
    if (!regular(path.resolve(root, entry))) throw Error('缺少程序入口 ' + entry);
  }
  console.log('Electron ' + expected + ' 与桌面、Code、Workspace 入口已就绪');
} else if (mode === 'config-path') {
  // Discovery must never run the first-use transaction or bind a profile.
  const paths = require('../src/paths.cjs');
  console.log(paths.portableConfigPath());
} else if (mode === 'syntax' || mode === 'typecheck') {
  if (mode === 'typecheck') console.warn('typecheck 为原有语法检查别名，仅执行 Node --check，未运行静态类型检查。');
  require('../../../Theme/contract/theme-catalog.cjs').sync(true);
  const sources = ['src', 'renderer', 'ui', 'host', 'tools', 'test','../../Program/os','../../Program/code','../../Program/workspace','../../Program/contacts','../../Program/settings']
    .flatMap(directory => files(directory, name => /\.(?:[cm]?js)$/.test(name)));
  for(const dir of ['../../Halo/runtime','../../Halo/contract','../../Halo/official','../../Program/runtime','../../Program/official','../../SDK/tools','../../Theme/runtime','../../Theme/showcase','../../Theme/contract','../../Theme/official','../../Tool/base/official','../../Tool/toolbox/official','../../Tool/presentation','../../Tool/workbox','../../Agent/official','../../Contracts/resources','../../Contracts/storage'])if(fs.existsSync(path.join(root,dir)))sources.push(...files(dir,name=>/\.(?:[cm]?js)$/.test(name)));
  for (const name of sources) run(['--check', name]);
  console.log('Syntax checked ' + sources.length + ' files.');
} else if (mode === 'test') {
  const tests = files('test', name => /\.test\.[cm]js$/.test(name));
  tests.push(...files('../../scripts',name=>/\/(?:workspace-[^/]+|link-growth-review)\.test\.[cm]js$/.test(name.replaceAll('\\','/'))));
  for(const dir of ['../../Halo/test','../../Tool/base/official','../../Tool/toolbox/official','../../Tool/presentation','../../Tool/workbox','../../Agent/official'])if(fs.existsSync(path.join(root,dir)))tests.push(...files(dir,name=>name.endsWith('.test.cjs')));
  if (!tests.length) throw Error('No tests found.');
  // Never let a default-path test discover the portable production config.
  // Only public resources enter the fixture; account settings and Data do not.
  const source = require('../src/resources.cjs').root();
  const scratch = path.join(require('node:os').tmpdir(), 'Aieyra-OS-AIDEBUG');
  fs.mkdirSync(scratch, {recursive: true});
  const isolated = fs.mkdtempSync(path.join(scratch, 'desktop-'));
  try {
    const temp = path.join(isolated, 'tmp');
    fs.mkdirSync(temp);
    fs.mkdirSync(path.join(isolated, 'Config'));
    for (const name of ['默认设置.json', '模型目录.json', '模型资料.json', '运行参数.json', '提示词索引.json', 'OpenCode模型.json', '终端配色.json'])
      fs.copyFileSync(path.join(source, 'Config', name), path.join(isolated, 'Config', name));
    const index = JSON.parse(fs.readFileSync(path.join(source, 'Config', '提示词索引.json'), 'utf8'));
    const prompts = new Set(require('../../../Contracts/resources/prompts.cjs').parse(index).files());
    for (const name of prompts) {
      const dest = path.join(isolated, name);
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.copyFileSync(path.join(source, name), dest);
    }
    const env={...process.env,TEMP:temp,TMP:temp,TMPDIR:temp,AIEYRA_RESOURCE_ROOT:isolated,APPDATA:path.join(isolated,'UserData'),LOCALAPPDATA:path.join(isolated,'Local')};
    const args=['--test','--test-concurrency=1','--test-timeout=120000'];
    const observation=process.argv[3];
    if(observation){
      // Keep the runner's actual exit status and full log even if a worker dies
      // before Node emits a complete TAP plan. Only the controller writes evidence.
      delete env.AIEYRA_AIDEBUG_OUTPUT;
      const log=path.join(isolated,'suite.tap'),fd=fs.openSync(log,'wx');
      let result;
      try{result=spawnSync(process.execPath,[...args,'--test-reporter=tap',...tests],{cwd:root,env,stdio:['ignore',fd,fd],windowsHide:true});}
      finally{fs.closeSync(fd);}
      const raw=fs.readFileSync(log,'utf8');
      fs.writeFileSync(1,raw);
      if(result.error)throw result.error;
      const summary=Object.fromEntries(Array.from(raw.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\r?$/gm),m=>[m[1],Number(m[2])]));
      if(Object.keys(summary).length!==6||!summary.tests||summary.pass+summary.fail+summary.cancelled+summary.skipped+summary.todo!==summary.tests)throw Error('Incomplete test runner summary');
      fs.writeFileSync(observation,JSON.stringify(summary)+'\n',{flag:'wx'});
      if(result.status!==0||summary.fail||summary.cancelled)throw Error('Desktop test suite failed');
    }else run([...args,...tests],env);
  } finally {
    fs.rmSync(isolated, {recursive: true, force: true, maxRetries: 5});
  }
} else {
  throw Error('Usage: node tools/check.cjs runtime|config-path|syntax|test');
}
