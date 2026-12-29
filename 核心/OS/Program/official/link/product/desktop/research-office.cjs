'use strict';

// Both entry points own the same research office. An isolated replay supplies
// its own absolute test root, project and random port before loading profile.cjs.
const path = require('node:path');
const fs = require('node:fs');
const run = require('node:util').promisify(require('node:child_process').execFile);
const project = path.resolve(__dirname, '../../../../../../..');
const launcher = path.join(project, 'Aieyra Link.exe');
const port = 17936;
const isUnsafePath = value => typeof value !== 'string' || !value || /[\x00-\x1f\x7f]/.test(value) || /^(?:\\\\|\/\/)/.test(value);

function readProfileLayout(file) {
  if (isUnsafePath(file)) throw Error('office_profile_unconfirmed');
  const pre = fs.lstatSync(file);
  if (!pre.isFile() || pre.isSymbolicLink() || pre.size > 65536) throw Error('office_profile_unconfirmed');
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.size > 65536 || (pre.ino && st.ino !== pre.ino) || (pre.dev && st.dev !== pre.dev)) {
      throw Error('office_profile_unconfirmed');
    }
    const buf = Buffer.allocUnsafe(65537);
    let total = 0;
    for (;;) {
      const n = fs.readSync(fd, buf, total, buf.length - total, null);
      if (n <= 0) break;
      total += n;
      if (total > 65536) throw Error('office_profile_unconfirmed');
    }
    return JSON.parse(buf.subarray(0, total).toString('utf8'));
  } finally {
    fs.closeSync(fd);
  }
}

function configure(env = process.env) {
  env.AIEYRA_SERVICE_RELOAD ??= '0';
  if (env.AIEYRA_LINK_TEST_ROOT) {
    if (isUnsafePath(env.AIEYRA_LINK_TEST_ROOT) || !path.isAbsolute(env.AIEYRA_LINK_TEST_ROOT)) {
      throw Error('office_profile_unconfirmed');
    }
    env.AIEYRA_RESEARCH_LINK_PROFILE = env.AIEYRA_LINK_TEST_ROOT;
    env.AIEYRA_RESEARCH_LINK_PORT = '0';
    return;
  }
  // An OS replay passes the isolated profile through its own host.
  if (env.AIEYRA_RESEARCH_LINK_PROFILE && env.AIEYRA_RESEARCH_LINK_PORT === '0') {
    if (isUnsafePath(env.AIEYRA_RESEARCH_LINK_PROFILE) || !path.isAbsolute(env.AIEYRA_RESEARCH_LINK_PROFILE)) {
      throw Error('office_profile_unconfirmed');
    }
    return;
  }
  const layout = readProfileLayout(path.join(project, '中枢/Core/profile.json'));
  if (isUnsafePath(env.LOCALAPPDATA || '') || !path.isAbsolute(env.LOCALAPPDATA || '') || layout.schema !== 1 ||
      layout.installation !== 'AieyraOS-PublicSource' || layout.profile !== 'CoreData')
    throw Error('office_profile_unconfirmed');
  const root = path.join(env.LOCALAPPDATA, layout.installation, layout.profile, 'Programs/Link Office');
  if ((env.AIEYRA_RESEARCH_LINK_PROFILE && (isUnsafePath(env.AIEYRA_RESEARCH_LINK_PROFILE) || path.relative(root, env.AIEYRA_RESEARCH_LINK_PROFILE))) ||
      (env.AIEYRA_RESEARCH_LINK_PORT && (!/^\d+$/.test(String(env.AIEYRA_RESEARCH_LINK_PORT).trim()) || Number(env.AIEYRA_RESEARCH_LINK_PORT) !== port)) ||
      (env.AIEYRA_RESEARCH_LINK_PROJECT && (isUnsafePath(env.AIEYRA_RESEARCH_LINK_PROJECT) || path.relative(project, env.AIEYRA_RESEARCH_LINK_PROJECT))))
    throw Error('office_profile_mismatch');
  Object.assign(env, {AIEYRA_RESEARCH_LINK_PROFILE:root, AIEYRA_RESEARCH_LINK_PORT:String(port),
    AIEYRA_RESEARCH_LINK_PROJECT:project});
}

function enterProfile(root) {
  const storage = require('../../../../../Contracts/storage/profile.cjs');
  const config = path.resolve(root, '../../Config/config.json');
  const binding = storage.bind(config);
  if (!binding.unified || path.relative(path.join(binding.root, 'Programs/Link Office'),root))
    throw Error('office_profile_unconfirmed');
  require('../../../../../Contracts/storage/ownership.cjs').checkPath(root);
  storage.use(config);
}

async function runtime(port) {
  if (process.platform !== 'win32' || !port) return process.execPath;
  // OS-first starts must use the same detached runtime as window-first starts.
  const {stdout} = await run(launcher, ['--runtime'],
    {windowsHide:true, timeout:45000, maxBuffer:8192});
  const executable = stdout.trim();
  if (isUnsafePath(executable) || !path.isAbsolute(executable) || path.basename(executable).toLowerCase() !== 'electron.exe')
    throw Error('office_runtime_unconfirmed');
  try {
    const st = fs.lstatSync(executable);
    if (!st.isFile() || st.isSymbolicLink()) throw Error('office_runtime_unconfirmed');
  } catch {
    throw Error('office_runtime_unconfirmed');
  }
  return executable;
}

function confirm(service, port) {
  if (!service || !/^[a-f0-9]{32}$/.test(service.office_id) ||
      !/^[a-f0-9]{32}$/.test(service.runtime_id) || !Number.isSafeInteger(service.pid) || service.pid <= 0 ||
      (port && service.origin !== 'http://127.0.0.1:' + port)) throw Error('office_identity_unconfirmed');
  return service;
}

module.exports = {configure, enterProfile, runtime, confirm, project, launcher};
