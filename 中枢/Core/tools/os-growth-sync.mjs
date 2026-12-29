// Aieyra OS 脱敏共创基线导出与本地 Git 镜像同步工具。
// 默认仅做本地检查/导出/本地镜像，除非显式传入 --push 与 --remote，不发起推送。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// 允许进入公开共创基线的白名单根路径（严格隔离私密运维、用户数据、二进制、本地测试夹具）
const ALLOWED_ROOTS = [
  '核心/OS/Client/Desktop/ui',
  '核心/OS/Client/Desktop/src',
  '核心/OS/Client/Desktop/host',
  '核心/OS/Contracts',
  '核心/OS/Program/contacts',
  '核心/OS/Program/workspace',
  '核心/OS/Program/code',
  '核心/OS/Program/operations',
  '核心/OS/Program/official/link/product/office/web',
  '核心/OS/Program/official/link/product/office/scripts',
  '中枢/UI',
];

const TEXT_EXT = /\.(m?js|cjs|ts|go|css|html|py|md|json)$/i;
const SKIP_DIR_NAMES = new Set(['node_modules', '.git', 'test', 'tests', 'testdata', 'fixtures', 'dist', 'artifacts', 'vendor', 'AIDEBUG', 'backups']);
const MAX_CATALOG_FILE_BYTES = 256 * 1024;

// 严格脱敏门禁：任何包含私钥、本机个人路径、内部管理地址的文件禁止进入公开基线
// 通用隐私过滤器只做初筛。发布前请复核清单及每一处修改。
// 拒绝驱动器绝对路径、用户目录、WSL 挂载路径及回环以外的数字主机地址。
const FORBIDDEN_MARKERS = [
  ['local_path', /(?:^|[^\p{L}\p{N}_])(?:[a-z]:[\\/]+|\/mnt\/[a-z]\/|\/(?:users|home)\/[^/\s]+)/imu],
  ['host_address', /(?<![\d.])(?!(?:127\.|0\.0\.0\.0\b))(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/],
  ['credential_file', /(?:[\w.-]+\.dpapi\b|(?:^|["'/\\])[\w.-]+\.token\b|\b[\w.-]+-[\w.-]+\.token\b)/im],
  ['credential_value', /(?:password|api[_-]?key|secret|access[_-]?token)["']?\s*[:=]\s*["'][^"'\r\n]{16,}/i],
  ['private_key_block', /-----BEGIN (?:[A-Z0-9-]+ )*PRIVATE KEY-----/],
];

const REAL_PRIVATE_KEY_RE = /-----BEGIN (?:RSA |OPENSSH |EC |ENCRYPTED )?PRIVATE KEY-----(?:\r?\n|(?:\\r)?\\n)[A-Za-z0-9+/=\r\n\\]{40,}/;
const REAL_SECRET_TOKEN_RE = /\b(?:sk-(?:live|proj|ant|or-v1)-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIzaSy[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16})\b/;
const MIRROR_MARKER = '.aieyra-growth-mirror';
const OPEN_NOFOLLOW_RDONLY = (fs.constants?.O_RDONLY ?? 0) | (fs.constants?.O_NOFOLLOW || 0);

function hasSymlinkWithinBase(baseRoot, target) {
  const normBase = path.resolve(baseRoot);
  let cur = path.resolve(target);
  for (;;) {
    try {
      const st = fs.lstatSync(cur);
      if (st.isSymbolicLink()) return true;
    } catch (err) {
      if (err?.code !== 'ENOENT') return true;
    }
    if (cur === normBase || path.dirname(cur) === cur) break;
    cur = path.dirname(cur);
  }
  return false;
}

function readRegularBoundedUtf8(file, maxBytes) {
  const lst = fs.lstatSync(file, { bigint: true });
  if (!lst.isFile() || lst.isSymbolicLink()) return { ok: false, reason: 'not_regular' };
  if (lst.size === 0n) return { ok: false, reason: 'empty' };
  if (lst.size > BigInt(maxBytes)) return { ok: false, reason: 'exceeds_256kib' };
  const fd = fs.openSync(file, OPEN_NOFOLLOW_RDONLY);
  try {
    const fst = fs.fstatSync(fd, { bigint: true });
    if (!fst.isFile() || (lst.ino !== 0n && fst.ino !== 0n && (fst.dev !== lst.dev || fst.ino !== lst.ino))) {
      return { ok: false, reason: 'not_regular' };
    }
    if (fst.size === 0n) return { ok: false, reason: 'empty' };
    if (fst.size > BigInt(maxBytes)) return { ok: false, reason: 'exceeds_256kib' };
    const chunks = [];
    const buf = Buffer.allocUnsafe(Math.min(65536, maxBytes + 1));
    let total = 0;
    for (;;) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, maxBytes + 1 - total), null);
      if (n <= 0) break;
      total += n;
      if (total > maxBytes) return { ok: false, reason: 'exceeds_256kib' };
      chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    if (total === 0) return { ok: false, reason: 'empty' };
    return { ok: true, raw: Buffer.concat(chunks, total).toString('utf8') };
  } finally {
    fs.closeSync(fd);
  }
}

function parseArgs(argv) {
  const out = { dryRun: false, catalogOut: '', gitMirror: '', message: '', push: false, remote: '', maxFiles: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') out.dryRun = true;
    else if (a === '--catalog') out.catalogOut = argv[++i] || '';
    else if (a === '--git-mirror') out.gitMirror = argv[++i] || '';
    else if (a === '--message' || a === '-m') out.message = argv[++i] || '';
    else if (a === '--push') out.push = true;
    else if (a === '--remote') out.remote = argv[++i] || '';
    else if (a === '--max-files') out.maxFiles = Number(argv[++i] || 0);
  }
  return out;
}

function cleanRelPath(rel) {
  return typeof rel === 'string' && rel.length <= 230 && rel === rel.normalize('NFC')
    && rel.split('/').every(part => /^[\p{L}\p{N}_() -][\p{L}\p{N}_.() -]*$/u.test(part) && !/[ .]$/.test(part))
    && TEXT_EXT.test(rel);
}

function auditContent(rel, raw) {
  if (raw.includes('\0')) return { ok: false, reason: 'binary_nul' };
  const bytes = Buffer.byteLength(raw, 'utf8');
  if (bytes === 0) return { ok: false, reason: 'empty' };
  if (bytes > MAX_CATALOG_FILE_BYTES) return { ok: false, reason: 'exceeds_256kib' };
  if (REAL_PRIVATE_KEY_RE.test(raw)) return { ok: false, reason: 'private_key_block' };
  if (REAL_SECRET_TOKEN_RE.test(raw)) return { ok: false, reason: 'secret_token' };
  for (const [reason, pattern] of FORBIDDEN_MARKERS) {
    if (pattern.test(raw)) return { ok: false, reason };
  }
  return { ok: true, bytes };
}

function collectAllowedFiles(baseRoot = root) {
  const accepted = [];
  const skipped = [];
  function walk(dir, relPrefix) {
    if (!fs.existsSync(dir) || hasSymlinkWithinBase(baseRoot, dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        if (SKIP_DIR_NAMES.has(entry.name)) continue;
        walk(path.join(dir, entry.name), `${relPrefix}/${entry.name}`);
        continue;
      }
      if (!entry.isFile()) continue;
      const rel = `${relPrefix}/${entry.name}`;
      if (!cleanRelPath(rel) || entry.name.endsWith('_test.go') || /[.-](?:test|spec)\.[cm]?js$/i.test(entry.name) || entry.name === 'AGENTS.md' || entry.name === 'CODEMAP.md') continue;
      const full = path.join(dir, entry.name);
      const readRes = readRegularBoundedUtf8(full, MAX_CATALOG_FILE_BYTES);
      if (!readRes.ok) {
        skipped.push({ path: rel, reason: readRes.reason });
        continue;
      }
      const raw = readRes.raw;
      const check = auditContent(rel, raw);
      if (!check.ok) {
        skipped.push({ path: rel, reason: check.reason });
        continue;
      }
      accepted.push({ path: rel, content: raw, bytes: check.bytes, sha256: crypto.createHash('sha256').update(raw).digest('hex') });
    }
  }
  for (const relRoot of ALLOWED_ROOTS) {
    walk(path.join(baseRoot, ...relRoot.split('/')), relRoot);
  }
  accepted.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  return { accepted, skipped };
}

function runGit(cwd, args) {
  // 从 Git hook 启动时也不能把操作重定向回上游仓库。
  const env = { ...process.env };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY']) delete env[key];
  return execFileSync('git', args, {
    cwd,
    env,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  }).trim();
}

export function exportSanitizedBaseline(options = {}) {
  const baseRoot = options.root || root;
  const { accepted, skipped } = collectAllowedFiles(baseRoot);
  const selected = options.maxFiles > 0 ? accepted.slice(0, options.maxFiles) : accepted;
  const treeHash = crypto.createHash('sha256');
  let totalBytes = 0;
  for (const item of selected) {
    treeHash.update(item.path + '\0');
    treeHash.update(item.content);
    treeHash.update('\0');
    totalBytes += item.bytes;
  }
  const treeSha256 = treeHash.digest('hex');
  const summary = {
    ok: true,
    dryRun: !!options.dryRun,
    files: selected.length,
    skippedCount: skipped.length,
    skipped: skipped.slice(0, 20),
    totalBytes,
    treeSha256,
  };
  if (options.dryRun) return summary;

  if (options.catalogOut) {
    const outPath = path.resolve(options.catalogOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const catalog = Object.fromEntries(selected.map(item => [item.path, item.content]));
    fs.writeFileSync(outPath, JSON.stringify(catalog));
    summary.catalogOut = outPath;
  }

  if (options.gitMirror) {
    const mirrorDir = path.resolve(options.gitMirror);
    const resolvedBase = path.resolve(baseRoot);
    const normCase = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
    const contains = (parent, child) => {
      const np = normCase(parent), nc = normCase(child);
      if (np === nc) return true;
      const rel = path.relative(np, nc);
      return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
    };
    const isProtected = (candidate, base) => {
      if (contains(candidate, base)) return true;
      for (const rel of ['.git', '核心', '中枢']) {
        if (contains(path.join(base, rel), candidate)) return true;
      }
      return false;
    };
    if (isProtected(mirrorDir, resolvedBase)) {
      throw Error('禁止将 --git-mirror 指向源码仓库根目录、其上级目录或受保护源码/.git 目录');
    }
    let mirrorStat = null;
    try { mirrorStat = fs.lstatSync(mirrorDir); } catch (e) { if (e?.code !== 'ENOENT') throw e; }
    if (mirrorStat) {
      if (mirrorStat.isSymbolicLink()) throw Error('禁止将 --git-mirror 指向符号链接');
      if (!mirrorStat.isDirectory()) throw Error('--git-mirror 目标不是目录');
      const realMirror = fs.realpathSync(mirrorDir);
      const realBase = fs.realpathSync(resolvedBase);
      if (isProtected(realMirror, realBase)) {
        throw Error('禁止将 --git-mirror 指向源码仓库根目录、其上级目录或受保护源码/.git 目录');
      }
    }
    fs.mkdirSync(mirrorDir, { recursive: true });
    const postRealMirror = fs.realpathSync(mirrorDir);
    const postRealBase = fs.realpathSync(resolvedBase);
    if (isProtected(postRealMirror, postRealBase)) {
      throw Error('禁止将 --git-mirror 指向源码仓库根目录、其上级目录或受保护源码/.git 目录');
    }
    const existingEntries = fs.readdirSync(mirrorDir).filter(e => e !== '.git');
    const markerPath = path.join(mirrorDir, MIRROR_MARKER);
    if (existingEntries.length > 0 && !fs.existsSync(markerPath)) {
      throw Error(`目标镜像目录非空且缺少 ${MIRROR_MARKER} 标记，已拒绝清空以防误删工作区`);
    }
    if (!fs.existsSync(path.join(mirrorDir, '.git'))) {
      runGit(mirrorDir, ['init', '-b', 'main']);
      runGit(mirrorDir, ['config', 'user.name', 'Aieyra OS Co-Create Bot']);
      runGit(mirrorDir, ['config', 'user.email', 'cocreate@aieyra.cn']);
      runGit(mirrorDir, ['config', 'core.autocrlf', 'false']);
    }
    for (const entry of fs.readdirSync(mirrorDir)) {
      if (entry === '.git' || entry === MIRROR_MARKER) continue;
      fs.rmSync(path.join(mirrorDir, entry), { recursive: true, force: true });
    }
    fs.writeFileSync(markerPath, 'aieyra.growth-mirror/1\n', 'utf8');
    for (const item of selected) {
      const dest = path.join(mirrorDir, ...item.path.split('/'));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, item.content, 'utf8');
    }
    runGit(mirrorDir, ['add', '-A']);
    const dirty = runGit(mirrorDir, ['status', '--porcelain']);
    let committed = false;
    if (dirty.length > 0) {
      runGit(mirrorDir, ['commit', '-m', options.message || `chore(cocreate): sync sanitized Aieyra OS baseline (${selected.length} files)`]);
      committed = true;
    }
    summary.gitMirror = mirrorDir;
    summary.committed = committed;
    summary.commit = runGit(mirrorDir, ['rev-parse', 'HEAD']);
    if (options.push) {
      if (!options.remote) throw Error('启用 --push 时必须显式指定 --remote');
      const remote = String(options.remote);
      if (remote.startsWith('-') || /[\s\x00-\x1f\x7f]/.test(remote) || !/^(?:https:\/\/|ssh:\/\/|git@[A-Za-z0-9._-]+:)/i.test(remote)) {
        throw Error('拒绝不安全的 --remote 地址，仅允许 https://、ssh:// 或 git@ 远端');
      }
      try { runGit(mirrorDir, ['remote', 'set-url', 'origin', '--', remote]); }
      catch { runGit(mirrorDir, ['remote', 'add', 'origin', '--', remote]); }
      runGit(mirrorDir, ['push', '-u', 'origin', 'main']);
      summary.pushed = true;
    }
  }
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const result = exportSanitizedBaseline(opts);
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
