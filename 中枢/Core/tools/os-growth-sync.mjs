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

// 通用隐私过滤器只做初筛。发布前请复核清单及每一处修改。
// 拒绝驱动器绝对路径、用户目录、WSL 挂载路径及回环以外的数字主机地址。
const FORBIDDEN_MARKERS = [
  ['local_path', /(?:^|[^\p{L}\p{N}_])(?:[a-z]:[\\/]+|\/mnt\/[a-z]\/|\/(?:users|home)\/[^/\s]+)/imu],
  ['host_address', /(?<![\d.])(?!(?:127\.|0\.0\.0\.0\b))(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/],
  ['credential_file', /(?:[\w.-]+\.dpapi\b|(?:^|["'/\\])[\w.-]+\.token\b|\b[\w.-]+-[\w.-]+\.token\b)/im],
  ['credential_value', /(?:password|api[_-]?key|secret|access[_-]?token)["']?\s*[:=]\s*["'][^"'\r\n]{16,}/i],
  ['private_key_block', /-----BEGIN (?:[A-Z0-9-]+ )*PRIVATE KEY-----/],
];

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
  for (const [reason, pattern] of FORBIDDEN_MARKERS) {
    if (pattern.test(raw)) return { ok: false, reason };
  }
  return { ok: true, bytes };
}

function collectAllowedFiles(baseRoot = root) {
  const accepted = [];
  const skipped = [];
  function walk(dir, relPrefix) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        if (SKIP_DIR_NAMES.has(entry.name)) continue;
        walk(path.join(dir, entry.name), `${relPrefix}/${entry.name}`);
        continue;
      }
      if (!entry.isFile()) continue;
      const rel = `${relPrefix}/${entry.name}`;
      if (!cleanRelPath(rel) || /[.-](?:test|spec)\.[cm]?js$/i.test(entry.name) || entry.name === 'AGENTS.md' || entry.name === 'CODEMAP.md') continue;
      const full = path.join(dir, entry.name);
      const stat = fs.lstatSync(full);
      if (!stat.isFile() || stat.nlink !== 1 || stat.size > MAX_CATALOG_FILE_BYTES) {
        skipped.push({ path: rel, reason: stat.size > MAX_CATALOG_FILE_BYTES ? 'exceeds_256kib' : 'linked_file' });
        continue;
      }
      const raw = fs.readFileSync(full, 'utf8');
      const check = auditContent(rel, raw);
      if (!check.ok) {
        skipped.push({ path: rel, reason: check.reason });
        continue;
      }
      accepted.push({ path: rel, content: raw, bytes: check.bytes, sha256: crypto.createHash('sha256').update(raw).digest('hex') });
    }
  }
  for (const relRoot of ALLOWED_ROOTS) {
    // 根目录的中间组件也可能是链接。
    let dir = baseRoot;
    for (const part of relRoot.split('/')) {
      dir = path.join(dir, part);
      if (!fs.lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
        dir = null;
        break;
      }
    }
    if (dir) walk(dir, relRoot);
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

  if (options.push && (!options.gitMirror || !options.remote?.trim())) {
    throw Error('启用 --push 时必须显式指定 --git-mirror 和 --remote');
  }
  if (options.gitMirror && !selected.length) throw Error('没有可导出的文件，已取消镜像同步');

  if (options.catalogOut) {
    const outPath = path.resolve(options.catalogOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const catalog = Object.fromEntries(selected.map(item => [item.path, item.content]));
    fs.writeFileSync(outPath, JSON.stringify(catalog));
    summary.catalogOut = outPath;
  }

  if (options.gitMirror) {
    const mirrorDir = path.resolve(options.gitMirror);
    fs.mkdirSync(mirrorDir, { recursive: true });
    // 只接受空目录或此工具创建且无本地改动的专用镜像。禁止清空任意目录。
    if (!fs.readdirSync(mirrorDir).length) {
      runGit(mirrorDir, ['init', '-b', 'main']);
      runGit(mirrorDir, ['config', 'user.name', 'Aieyra OS Baseline']);
      runGit(mirrorDir, ['config', 'user.email', 'baseline@example.invalid']);
      runGit(mirrorDir, ['config', 'core.autocrlf', 'false']);
      runGit(mirrorDir, ['config', 'aieyra.growthMirror', '1']);
    } else {
      const gitDir = fs.lstatSync(path.join(mirrorDir, '.git'), { throwIfNoEntry: false });
      if (!gitDir?.isDirectory() || runGit(mirrorDir, ['config', '--local', '--default', '0', '--get', 'aieyra.growthMirror']) !== '1' ||
          runGit(mirrorDir, ['branch', '--show-current']) !== 'main') {
        throw Error('请使用空目录或此工具创建的 main 分支专用镜像');
      }
      if (runGit(mirrorDir, ['status', '--porcelain', '--ignored', '--untracked-files=all'])) {
        throw Error('镜像中有本地改动或额外文件，已取消同步');
      }
      runGit(mirrorDir, ['rm', '-r', '--ignore-unmatch', '--', '.']);
    }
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
      // 不持久保存远端地址。凭据交由调用者的 Git 配置管理。
      runGit(mirrorDir, ['push', '--', options.remote, 'main']);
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
