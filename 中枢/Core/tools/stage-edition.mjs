import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../../依赖/acorn.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../../', import.meta.url));
const editionsDir = path.join(root, '中枢', 'Core', 'editions');
const {
  listEditions,
  loadRegistry,
  assertNoCycles,
  resolveEdition,
  toRuntimeManifest,
} = require(path.join(root, '核心/OS/Client/Desktop/host/edition.cjs'));

const os = '核心/OS';
const desktop = os + '/Client/Desktop';
const linkProgram = os + '/Program/official/link';
export const linkWeb = linkProgram + '/product/office/web/';
export const linkAssetFile = linkProgram + '/os-assets.json';
const publicationRoots = ['核心', '中枢'];
const runtimeFile = /\.(?:[cm]?js|json|html|css|svg|ico|avif|png|jpe?g|gif|webp|woff2?|ttf|otf|wav|ogg|m4a|mp[34]|webm|wasm|md|txt)$/i;
const ignoredNames = new Set(['AGENTS.md', 'CODEMAP.md', 'node_modules', 'test', 'tests', 'testdata', 'fixtures']);
const moduleBlockPattern = /[ \t]*<!-- module:([a-z0-9_,-]+):start -->\r?\n((?:(?!(?:<!-- module:[a-z0-9_,-]+:(?:start|end) -->))[\s\S])*?)[ \t]*<!-- module:\1:end -->\r?\n?/g;

function normalizeRel(base, full) {
  return path.relative(base, full).split(path.sep).join('/');
}

function isWithinDir(parent, candidate) {
  const base = path.resolve(parent);
  const target = path.resolve(candidate);
  const rel = path.relative(
    process.platform === 'win32' ? base.toLowerCase() : base,
    process.platform === 'win32' ? target.toLowerCase() : target,
  );
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function hasRedirectedAncestor(baseDir, targetPath) {
  const rootAbs = path.resolve(baseDir);
  const targetAbs = path.resolve(targetPath);
  if (!isWithinDir(rootAbs, targetAbs)) return true;
  const rel = path.relative(rootAbs, targetAbs);
  const parts = rel ? rel.split(path.sep).filter(Boolean) : [];
  let cur = rootAbs;
  const rootSt = fs.lstatSync(cur);
  if (rootSt.isSymbolicLink()) return true;
  for (const seg of parts) {
    cur = path.join(cur, seg);
    const st = fs.lstatSync(cur);
    if (st.isSymbolicLink()) return true;
  }
  const realBase = fs.realpathSync(rootAbs);
  const realTarget = fs.realpathSync(targetAbs);
  return !isWithinDir(realBase, realTarget);
}

function isUnsafeStagePath(p) {
  if (typeof p !== 'string' || !p || /[\x00-\x1f\x7f]/.test(p)) return true;
  if (p.length >= 2 && (p[0] === '\\' || p[0] === '/') && (p[1] === '\\' || p[1] === '/')) return true;
  if (p === '\\??' || p === '/??' || p.startsWith('\\??\\') || p.startsWith('/??/') || p.startsWith('\\??/') || p.startsWith('/??\\')) return true;
  return false;
}

function readRegularNoFollow(file, maxBytes = 64 * 1024 * 1024) {
  if (isUnsafeStagePath(file)) return null;
  const pre = fs.lstatSync(file, { bigint: true });
  if (!pre.isFile() || pre.isSymbolicLink() || pre.size > BigInt(maxBytes)) {
    return null;
  }
  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
  const fd = fs.openSync(file, flags);
  try {
    const st = fs.fstatSync(fd, { bigint: true });
    if (!st.isFile() || st.size > BigInt(maxBytes) || (pre.ino !== 0n && st.ino !== 0n && (st.dev !== pre.dev || st.ino !== pre.ino))) {
      return null;
    }
    const len = Number(st.size);
    const buf = Buffer.allocUnsafe(len);
    let offset = 0;
    while (offset < len) {
      const n = fs.readSync(fd, buf, offset, len - offset, null);
      if (n <= 0) break;
      offset += n;
    }
    if (offset !== len) return null;
    const probe = Buffer.allocUnsafe(1);
    if (fs.readSync(fd, probe, 0, 1, null) > 0) return null;
    return buf;
  } finally {
    fs.closeSync(fd);
  }
}

function writeIfChanged(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
  fs.writeFileSync(file, content);
  return true;
}

function edit(baseDir, relative, transform) {
  const file = path.join(baseDir, relative);
  fs.writeFileSync(file, transform(fs.readFileSync(file, 'utf8')));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function updateBodyAttributes(html, resolved) {
  return html.replace(/<body\b([^>]*)>/i, (_full, attrs) => {
    const cleaned = attrs
      .replace(/\s+data-(?:edition|product|modules)=("[^"]*"|'[^']*')/g, '')
      .trim();
    const prefix = `data-edition="${escapeHtml(resolved.id)}" data-product="${escapeHtml(resolved.product)}" data-modules="${escapeHtml(resolved.modules.join(' '))}"`;
    return `<body ${prefix}${cleaned ? ' ' + cleaned : ''}>`;
  });
}

export function transformIndexHtml(raw, resolved, { stripMarkers = true } = {}) {
  let page = updateBodyAttributes(raw, resolved);
  if (stripMarkers) {
    // Peel innermost module blocks iteratively so nested valid blocks match verifyEditionIntegrity's stack check.
    for (let pass = 0; pass < 16; pass++) {
      let changed = false;
      page = page.replace(moduleBlockPattern, (_full, list, inner) => {
        changed = true;
        const owners = list.split(',').map(item => item.trim()).filter(Boolean);
        return owners.some(id => resolved.moduleSet.has(id)) ? inner : '';
      });
      if (!changed) break;
    }
  }
  if (resolved.product && resolved.product !== 'Aieyra OS') {
    page = page.replace(/(<!--[\s\S]*?-->|<[^>]+>)|([^<]+)/g, (_m, tag, text) =>
      tag ? tag : text.replaceAll('Aieyra OS', resolved.product),
    );
  }
  if (resolved.brandHtml && resolved.brandHtml !== 'Aieyra <b>OS</b>') {
    page = page.replace('Aieyra <b>OS</b>', () => resolved.brandHtml);
  }
  return page;
}

function copyTree(baseRoot, destination, resolved) {
  function copyFilter(source) {
    const name = path.basename(source);
    if (ignoredNames.has(name) || name.startsWith('.') || /[.-](?:test|spec)\.[cm]?js$/i.test(name)) return false;
    const relPath = normalizeRel(baseRoot, source);
    if (resolved.excludedFiles.has(relPath)) return false;
    const info = fs.lstatSync(source);
    if (info.isSymbolicLink()) throw Error('发布资源不能是链接：' + source);
    return info.isDirectory() || (info.isFile() && (runtimeFile.test(name) || name === 'release.pub.pem'));
  }

  for (const relative of resolved.roots) {
    const from = path.join(baseRoot, relative);
    if (!fs.existsSync(from)) throw Error(`模块根目录缺失：${relative}`);
    if (hasRedirectedAncestor(baseRoot, from)) throw Error('发布资源路径包含重定向祖先：' + from);
    const to = path.join(destination, relative);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to, { recursive: true, filter: copyFilter });
  }
  function rejectSymlink(source) {
    if (fs.lstatSync(source).isSymbolicLink()) throw Error('发布资源不能是链接：' + source);
    return true;
  }
  for (const relative of resolved.files) {
    const from = path.join(baseRoot, relative);
    if (!fs.existsSync(from)) throw Error(`模块声明文件缺失：${relative}`);
    rejectSymlink(from);
    if (hasRedirectedAncestor(baseRoot, from)) throw Error('发布资源路径包含重定向祖先：' + from);
    const to = path.join(destination, relative);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to);
  }
  for (const relative of resolved.runtimeBundles) {
    const from = path.join(baseRoot, relative);
    if (!fs.existsSync(from)) throw Error(`运行依赖目录缺失：${relative}`);
    if (hasRedirectedAncestor(baseRoot, from)) throw Error('发布资源路径包含重定向祖先：' + from);
    const to = path.join(destination, relative);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to, { recursive: true, filter: rejectSymlink });
  }
}

function walkTree(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      if (ignoredNames.has(entry.name) || entry.name === 'dist') continue;
      throw Error('发布资源目录禁止符号链接：' + file);
    }
    if (entry.isDirectory()) {
      if (!ignoredNames.has(entry.name) && entry.name !== 'dist') walkTree(file, out);
    } else if (entry.isFile()) {
      out.push(file);
    }
  }
  return out;
}

function walkAst(node, visit, conditional = false) {
  if (!node?.type) return;
  visit(node, conditional);
  const nextConditional = conditional || [
    'FunctionDeclaration',
    'FunctionExpression',
    'ArrowFunctionExpression',
    'IfStatement',
    'ConditionalExpression',
    'TryStatement',
    'SwitchStatement',
    'LogicalExpression',
  ].includes(node.type);
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) for (const item of child) walkAst(item, visit, nextConditional);
    else if (child?.type) walkAst(child, visit, nextConditional);
  }
}

const moduleSuffixes = ['', '.mjs', '.cjs', '.js', '.json', '/index.mjs', '/index.cjs', '/index.js'];

/** Resolve a relative/posix module path against extension and index candidates. */
export function resolveModuleCandidate(to, hasFile) {
  for (const suffix of moduleSuffixes) {
    const candidate = to + suffix;
    if (hasFile(candidate)) return candidate;
  }
  return null;
}

// Both the topology and the edition check follow the office server's URL map.
// The edition check must resolve against its own file list, never the full workspace.
export function resolveStaticReference(from, { raw, kind }, { linkRoutes, hasFile, hasDirectory }) {
  const office = from.startsWith(linkWeb);
  if (typeof raw !== 'string' || (!raw.startsWith('.') && !(office && raw.startsWith('/') && !raw.startsWith('//')))) return null;
  const clean = raw.split(/[?#]/)[0];
  const route = office && new URL(clean, 'http://localhost/' + from.slice(linkWeb.length)).pathname;
  const target = office ? (linkRoutes[route] || linkWeb + route.slice(1)) : path.posix.join(path.posix.dirname(from), clean);
  if (target === '..' || target.startsWith('../')) return { to: target, available: false };
  const directory = kind === 'resource' && /(?:\/|(?:^|\/)\.{1,2})$/.test(clean);
  const resolved = directory
    ? (hasDirectory(target) ? target : null)
    : resolveModuleCandidate(target, hasFile);
  return { to: resolved || target, available: !!resolved, ...(directory ? { directory: true } : {}) };
}

// Electron reads these files itself. Only follow literal alternatives rooted
// at this module. Profile paths and values passed by callers stay dynamic.
function collectPreload(node, pushRef) {
  if (node.computed || !['preload', 'shellPreload'].includes(node.key.name ?? node.key.value)) return;
  const call = node.value;
  if (call.type !== 'CallExpression' || call.callee.type !== 'MemberExpression' ||
      call.callee.computed || call.callee.property.name !== 'join' ||
      call.arguments.length !== 2 || call.arguments[0].name !== '__dirname') return;
  const owner = call.callee.object;
  if (owner.name !== 'path' && !(owner.type === 'CallExpression' && owner.callee.name === 'require' &&
      ['node:path', 'path'].includes(owner.arguments[0]?.value))) return;
  function add(arg) {
    if (arg.type === 'ConditionalExpression') {
      add(arg.consequent);
      add(arg.alternate);
    } else if (arg.type === 'Literal' && typeof arg.value === 'string' && !path.isAbsolute(arg.value)) {
      pushRef('./' + arg.value, arg.loc.start.line, 'preload');
    }
  }
  add(call.arguments[1]);
}

/** Collect static JS/HTML/CSS asset references from one source file. */
export function collectFileStaticRefs(
  relPath,
  code,
  { includeDynamic = false, includeConditional = false, includePreloads = false, onSyntaxError } = {},
) {
  const refs = [];
  const pushRef = (raw, line, kind, names = []) => {
    refs.push({ raw, line, kind, names });
  };
  if (/\.(?:[cm]?js)$/i.test(relPath)) {
    let ast;
    try {
      ast = parse(code, { ecmaVersion: 'latest', sourceType: relPath.endsWith('.cjs') ? 'commonjs' : 'module', locations: true });
    } catch (error) {
      onSyntaxError?.(error);
      return refs;
    }
    walkAst(ast, (node, conditional) => {
      if ((node.type === 'ImportDeclaration' || (node.type.startsWith('Export') && node.source)) && node.source?.type === 'Literal') {
        const names = node.specifiers?.map(s => s.imported?.name || s.local?.name || s.exported?.name).filter(Boolean) || [];
        pushRef(node.source.value, node.loc.start.line, 'import', names);
      } else if (includePreloads && node.type === 'Property') {
        collectPreload(node, pushRef);
      } else if (includeDynamic && node.type === 'ImportExpression' && node.source?.type === 'Literal') {
        pushRef(node.source.value, node.loc.start.line, 'dynamic');
      } else if ((includeConditional || !conditional) && node.type === 'CallExpression' && node.callee?.name === 'require' && node.arguments[0]?.type === 'Literal') {
        pushRef(node.arguments[0].value, node.loc.start.line, 'require');
      } else if ((includeConditional || !conditional) && node.type === 'NewExpression' && node.callee?.name === 'URL' && node.arguments[0]?.type === 'Literal' && node.arguments[1]?.type === 'MemberExpression') {
        const { object, property, computed } = node.arguments[1];
        if (!computed && property.name === 'url' && object.type === 'MetaProperty' && object.meta.name === 'import' && object.property.name === 'meta') {
          pushRef(node.arguments[0].value, node.loc.start.line, 'resource');
        }
      }
    });
  } else if (relPath.endsWith('.html')) {
    for (const match of code.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)=["']([^"']+)["']/gi)) {
      if (!/^(?:[\w+.-]+:|#)/.test(match[1])) {
        const line = code.slice(0, match.index).split('\n').length;
        pushRef(/^[./]/.test(match[1]) ? match[1] : './' + match[1], line, 'markup');
      }
    }
  } else if (relPath.endsWith('.css')) {
    for (const match of code.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)) {
      if (!/^(?:[\w+.-]+:|#)/.test(match[1])) {
        const line = code.slice(0, match.index).split('\n').length;
        pushRef(/^[./]/.test(match[1]) ? match[1] : './' + match[1], line, 'style');
      }
    }
  }
  return refs;
}

export function scanStaticImports(treeRoot, listedFiles, { virtualFiles = null } = {}) {
  const problems = [];
  const candidates = [];
  for (const base of publicationRoots) candidates.push(...walkTree(path.join(treeRoot, base)));
  const relSet = listedFiles || new Set(candidates.map(file => normalizeRel(treeRoot, file)));

  const linkRoutes = {};
  if (relSet.has(linkAssetFile)) {
    const routes = JSON.parse(fs.readFileSync(path.join(treeRoot, linkAssetFile), 'utf8'));
    for (const [route, file] of Object.entries(routes)) {
      if (!route.startsWith('/') || !relSet.has(file)) {
        problems.push({ file: linkAssetFile, line: 1, kind: 'route', target: route + ' -> ' + file });
      } else {
        linkRoutes[route] = file;
      }
    }
  } else if (Array.from(relSet).some(file => file.startsWith(linkWeb))) {
    problems.push({ file: linkWeb, line: 1, kind: 'route', target: linkAssetFile });
  }
  const lookup = {
    linkRoutes,
    hasFile: name => relSet.has(name),
    hasDirectory: name => {
      if (name === '.' || name === './') return relSet.size > 0;
      const prefix = name.endsWith('/') ? name : name + '/';
      for (const file of relSet) if (file.startsWith(prefix)) return true;
      return false;
    },
  };

  for (const full of candidates) {
    const relPath = normalizeRel(treeRoot, full);
    if (listedFiles && !listedFiles.has(relPath)) continue;
    if (relPath.includes('/vendor/') || /\/test[s]?\//.test(relPath) || /[.-]test\.[cm]?js$/i.test(relPath)) continue;
    if (!/\.(?:[cm]?js|html|css)$/i.test(relPath)) continue;
    const code = virtualFiles?.has(relPath) ? virtualFiles.get(relPath) : fs.readFileSync(full, 'utf8');
    const refs = collectFileStaticRefs(relPath, code, {
      onSyntaxError: error => problems.push({ file: relPath, line: error.loc?.line || 1, kind: 'syntax', target: error.message }),
    });
    for (const ref of refs) {
      const result = resolveStaticReference(relPath, ref, lookup);
      if (result && !result.available) {
        problems.push({ file: relPath, line: ref.line, kind: ref.kind, target: result.to });
      }
    }
  }
  return problems;
}

function runtimeManifests(resolved) {
  return [
    ['module-catalog.json', resolved.dockCatalog],
    ['edition.json', toRuntimeManifest(resolved)],
  ].map(([name, value]) => [desktop + '/host/' + name, JSON.stringify(value, null, 2) + '\n']);
}

function verifyRuntimeFiles(baseRoot, resolved, html, issues) {
  for (const [relative, expected] of runtimeManifests(resolved)) {
    const file = path.join(baseRoot, relative);
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== expected) {
      issues.push(`版本 ${resolved.id} 的 ${relative} 缺失或与配方不一致`);
    }
  }
  const body = html.match(/<body\b[^>]*>/i)?.[0] || '';
  for (const [key, value] of Object.entries({ edition: resolved.id, product: resolved.product, modules: resolved.modules.join(' ') })) {
    if (!body.includes(` data-${key}="${escapeHtml(value)}"`)) {
      issues.push(`版本 ${resolved.id} 的 index.html 未同步 data-${key}`);
    }
  }
  if (resolved.config && Object.keys(resolved.config).length) {
    let config;
    try {
      config = JSON.parse(fs.readFileSync(path.join(baseRoot, os, 'Config/运行参数.json'), 'utf8'));
    } catch {
      issues.push(`版本 ${resolved.id} 的运行参数.json 缺失或无效`);
      return;
    }
    for (const [key, value] of Object.entries(resolved.config)) {
      if (JSON.stringify(config?.[key]) !== JSON.stringify(value)) {
        issues.push(`版本 ${resolved.id} 的运行参数 ${key} 与配方不一致`);
      }
    }
  }
}

export function verifyStagedTree(destination, resolved) {
  const issues = [];
  for (const relative of resolved.excludedFiles) {
    if (fs.existsSync(path.join(destination, relative))) issues.push(`产物混入未装配模块的文件：${relative}`);
  }
  const stagedUiDir = path.resolve(destination, desktop, 'ui');
  for (const row of resolved.dockCatalog) {
    if (row.page) {
      const target = path.resolve(stagedUiDir, row.page);
      let ok = false;
      if (isWithinDir(stagedUiDir, target)) {
        try {
          const st = fs.lstatSync(target);
          ok = st.isFile() && !st.isSymbolicLink();
        } catch {}
      }
      if (!ok) {
        issues.push(`顶栏入口 ${row.id} 指向的页面不存在或越界：${row.page}`);
      }
    }
  }
  const indexFile = path.join(destination, desktop, 'ui', 'index.html');
  const html = fs.readFileSync(indexFile, 'utf8');
  verifyRuntimeFiles(destination, resolved, html, issues);
  if (/<!--\s*module:/i.test(html) || /research-only:|user-only:/i.test(html)) {
    issues.push('发布产物 index.html 仍残留未裁剪的模块标记');
  }
  const importProblems = scanStaticImports(destination);
  for (const p of importProblems) {
    issues.push(`跨模块或缺失静态引用：${p.file}:${p.line} (${p.kind}) -> ${p.target}`);
  }
  if (issues.length) {
    throw Error(`${resolved.id} 装配完整性校验失败：\n` + issues.join('\n'));
  }
}

function buildEditionFileSet(baseRoot, resolved) {
  const relSet = new Set();
  const collectFilter = source => {
    const name = path.basename(source);
    if (ignoredNames.has(name) || name.startsWith('.') || /[.-](?:test|spec)\.[cm]?js$/i.test(name)) return false;
    const relPath = normalizeRel(baseRoot, source);
    return !resolved.excludedFiles.has(relPath);
  };
  for (const relative of resolved.roots) {
    const full = path.join(baseRoot, relative);
    if (!fs.existsSync(full)) continue;
    for (const file of walkTree(full)) {
      if (collectFilter(file)) relSet.add(normalizeRel(baseRoot, file));
    }
  }
  for (const relative of resolved.files) {
    if (fs.existsSync(path.join(baseRoot, relative))) relSet.add(relative);
  }
  return relSet;
}

// Validate the exact bytes Go will embed. A stale tool presentation can
// otherwise make the whole set of native tools disappear from a conversation.
export function verifyOfficialPayloads(baseRoot = root) {
  const issues = [];
  // The host admits all compiled packages together. A stale Agent resource
  // would otherwise disable unrelated native tools, including Aria's shell.
  for (const [kind, directory] of [['程序', 'Program/official'], ['工具', 'Tool'], ['智能体', 'Agent/official']]) {
    const base = path.join(baseRoot, os, directory);
    const readJsonNoFollow = (ancestor, target, label) => {
      if (hasRedirectedAncestor(ancestor, target)) throw Error(label + ' 路径存在重定向');
      const raw = readRegularNoFollow(target, 4 * 1024 * 1024);
      if (!raw) throw Error(label + ' 不是有效普通文件');
      return JSON.parse(raw.toString('utf8'));
    };
    try {
      const agent = kind === '智能体', program = kind === '程序';
      const catalog = agent
        ? fs.readdirSync(base, {withFileTypes:true}).filter(entry => entry.isDirectory() && !/^[._]/.test(entry.name)).map(entry => entry.name)
        : readJsonNoFollow(base, path.join(base, 'catalog.json'), '官方' + kind + '目录');
      if (agent && !catalog.length) throw Error('缺少官方智能体包');
      for (const row of catalog) {
        try {
          const folder = program || agent ? row : row.folder;
          const valid = agent ? /^[A-Za-z][A-Za-z0-9_-]*$/ : program ? /^[a-z][a-z0-9_-]*$/ : /^(base|toolbox)\/official\/[a-z][a-z0-9_-]*$/;
          if (typeof folder !== 'string' || !valid.test(folder)) throw Error('无效的官方' + kind + '目录');
          const dir = path.join(base, folder);
          const manifest = readJsonNoFollow(base, path.join(dir, 'manifest.json'), '官方' + kind + ' ' + folder + ' 清单');
          if (!manifest?.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) {
            throw Error('官方' + kind + ' ' + folder + ' 缺少有效发行文件清单');
          }
          if (agent) {
            const definition = readJsonNoFollow(dir, path.join(dir, 'definition.json'), '官方智能体 ' + folder + ' 定义');
            if (manifest.kind !== 'agent' || manifest.id !== definition.id || manifest.version !== definition.version || !manifest.files?.['definition.json'])
              issues.push('官方智能体 ' + folder + ' 的定义与发行清单不一致');
            for (const file of fs.readdirSync(dir, {recursive:true, withFileTypes:true})) {
              const relative = path.relative(dir,path.join(file.parentPath ?? file.path,file.name)).split(path.sep).join('/');
              if (file.isSymbolicLink()) {
                issues.push('官方智能体 ' + folder + ' 禁止符号链接 ' + relative);
                continue;
              }
              if (!file.isFile()) continue;
              if (relative === 'manifest.json' || relative.split('/').some(part => part.startsWith('.') || ignoredNames.has(part))) continue;
              if (!Object.hasOwn(manifest.files,relative)) issues.push('官方智能体 ' + folder + ' 未登记文件 ' + relative);
            }
          } else {
            if (!program && manifest.id !== row.id) issues.push('官方工具 ' + folder + ' 与目录声明的标识不同');
            const stack = [dir];
            while (stack.length) {
              const cur = stack.pop();
              for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
                const full = path.join(cur, entry.name);
                const relative = path.relative(dir, full).split(path.sep).join('/');
                if (entry.isSymbolicLink()) {
                  issues.push('官方' + kind + ' ' + folder + ' 禁止符号链接 ' + relative);
                  continue;
                }
                if (entry.name.startsWith('.') || ignoredNames.has(entry.name)) continue;
                if (entry.isDirectory()) {
                  // Skip embedded third-party runtime bundle directory (e.g., Link's Python runtime).
                  if (program && relative === 'product/runtime') continue;
                  stack.push(full);
                  continue;
                }
                if (!entry.isFile()) continue;
                if (relative === 'manifest.json' || relative === 'os-assets.json' || /[.-](?:test|spec)\.[cm]?js$/i.test(entry.name)) continue;
                if (/\.[cm]?js$/i.test(entry.name) && !Object.hasOwn(manifest.files, relative)) {
                  issues.push('官方' + kind + ' ' + folder + ' 未登记运行脚本 ' + relative);
                }
              }
            }
          }
          for (const [entry, declared] of Object.entries(manifest.files)) {
            if (entry.split('/').some(part => !part || part === '.' || part === '..' || /[\\:]/.test(part))) {
              issues.push('官方' + kind + ' ' + folder + ' 包含无效文件名：' + entry);
              continue;
            }
            const target = path.join(dir, entry);
            let redirected = false;
            try {
              redirected = hasRedirectedAncestor(dir, target);
            } catch {
              issues.push('官方' + kind + ' ' + folder + ' 缺少文件 ' + entry);
              continue;
            }
            if (redirected) {
              issues.push('官方' + kind + ' ' + folder + ' 的 ' + entry + ' 不是普通文件');
              continue;
            }
            let bytes;
            try {
              bytes = readRegularNoFollow(target);
            } catch {
              bytes = null;
            }
            if (!bytes) {
              issues.push('官方' + kind + ' ' + folder + ' 的 ' + entry + ' 不是普通文件');
              continue;
            }
            if (bytes.length !== declared?.size || createHash('sha256').update(bytes).digest('hex') !== declared?.sha256)
              issues.push('官方' + kind + ' ' + folder + ' 的 ' + entry + ' 与发行清单不符，请核对版本和摘要');
          }
        } catch (error) {
          issues.push(error.message);
        }
      }
    } catch (error) { issues.push(error.message); }
  }
  return issues;
}

export function verifyEditionIntegrity(baseRoot = root, targetEditions = null) {
  const registry = loadRegistry(path.join(baseRoot, '中枢', 'Core', 'editions'));
  const ids = targetEditions?.length ? targetEditions : listEditions(registry.editionsDir);
  const issues = [];
  const summary = [];
  try {
    assertNoCycles(registry);
  } catch (error) {
    issues.push(error.message);
  }

  issues.push(...verifyOfficialPayloads(baseRoot));

  const sourceHtmlPath = path.join(baseRoot, desktop, 'ui', 'index.html');
  const sourceHtml = fs.existsSync(sourceHtmlPath) ? fs.readFileSync(sourceHtmlPath, 'utf8') : '';
  const markerTokens = [...sourceHtml.matchAll(/<!-- module:([a-z0-9_,-]+):(start|end) -->/g)];
  const markerStack = [];
  for (const m of markerTokens) {
    const [, tagList, kind] = m;
    for (const modId of tagList.split(',').map(s => s.trim()).filter(Boolean)) {
      if (!registry.moduleMap.has(modId)) issues.push(`index.html 引用了未登记模块：${modId}`);
    }
    if (kind === 'start') {
      markerStack.push(tagList);
    } else if (!markerStack.length || markerStack[markerStack.length - 1] !== tagList) {
      issues.push(`index.html 模块结束标记顺序或名称不匹配：${tagList}`);
    } else {
      markerStack.pop();
    }
  }
  if (markerStack.length) {
    issues.push(`index.html 存在未闭合的模块开始标记：${markerStack.join(', ')}`);
  }
  if (/research-only:|user-only:/.test(sourceHtml)) {
    issues.push('index.html 仍存在旧版 research-only / user-only 硬编码标记');
  }

  for (const mod of registry.modules) {
    for (const rootPath of mod.roots || []) {
      const full = path.join(baseRoot, rootPath);
      if (!fs.existsSync(full)) issues.push(`模块 ${mod.id} 的源码目录不存在：${rootPath}`);
    }
    for (const filePath of mod.files || []) {
      const full = path.join(baseRoot, filePath);
      if (!fs.existsSync(full)) issues.push(`模块 ${mod.id} 的声明文件不存在：${filePath}`);
    }
    if (mod.dock?.page) {
      const uiDir = path.resolve(baseRoot, desktop, 'ui');
      const target = path.resolve(uiDir, mod.dock.page);
      let ok = false;
      if (isWithinDir(uiDir, target)) {
        try {
          const st = fs.lstatSync(target);
          ok = st.isFile() && !st.isSymbolicLink();
        } catch {}
      }
      if (!ok) {
        issues.push(`模块 ${mod.id} 的顶栏入口页面不存在或越界：${mod.dock.page}`);
      }
    }
  }

  for (const id of ids) {
    let resolved;
    try {
      resolved = resolveEdition(id, registry.editionsDir);
    } catch (error) {
      issues.push(error.message);
      continue;
    }
    const allowed = buildEditionFileSet(baseRoot, resolved);
    for (const [relative] of runtimeManifests(resolved)) allowed.add(relative);
    const transformedHtml = transformIndexHtml(sourceHtml, resolved, { stripMarkers: true });
    if (/<!--\s*module:/i.test(transformedHtml)) {
      issues.push(`版本 ${id} 裁剪后 index.html 仍残留未剥离的模块标记`);
    }
    const virtualFiles = new Map([[desktop + '/ui/index.html', transformedHtml]]);
    if (!resolved.output || resolved.output === '.') {
      verifyRuntimeFiles(baseRoot, resolved, sourceHtml, issues);
    }
    // Verify files belonging to this edition never statically reference unshipped modules.
    const importProblems = scanStaticImports(baseRoot, allowed, { virtualFiles });
    for (const p of importProblems) {
      issues.push(`版本 ${id} 存在跨模块或缺失静态引用：${p.file}:${p.line} (${p.kind}) -> ${p.target}`);
    }
    summary.push({
      id: resolved.id,
      product: resolved.product,
      modules: resolved.modules.length,
      capabilities: resolved.capabilities.length,
      dockEntries: resolved.dockCatalog.map(d => d.id),
    });
  }

  return { ok: issues.length === 0, issues, editions: summary };
}

export function syncInplace(editionId = 'research', baseRoot = root) {
  const resolved = resolveEdition(editionId, path.join(baseRoot, '中枢', 'Core', 'editions'));
  if (resolved.output && resolved.output !== '.') {
    throw Error(`版本 ${resolved.id} 需要独立装配目录，请使用 stage，禁止原地同步`);
  }
  for (const [relative, content] of runtimeManifests(resolved)) writeIfChanged(path.join(baseRoot, relative), content);
  const indexPath = path.join(baseRoot, desktop, 'ui', 'index.html');
  const current = fs.readFileSync(indexPath, 'utf8');
  const next = updateBodyAttributes(current, resolved);
  if (next !== current) fs.writeFileSync(indexPath, next);
  return resolved;
}

async function* walkFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) throw Error('发布目录禁止包含符号链接：' + file);
    if (entry.isDirectory()) yield* walkFiles(file);
    else if (entry.isFile()) yield file;
    else throw Error('发布目录含有非普通文件：' + file);
  }
}

export async function computeDigest(destination) {
  if (isUnsafeStagePath(destination) || !path.isAbsolute(destination)) {
    throw Error('摘要目标路径无效或不安全');
  }
  const destAbs = path.resolve(destination);
  const destSt = fs.lstatSync(destAbs);
  if (destSt.isSymbolicLink() || !destSt.isDirectory()) {
    throw Error('摘要目标路径不可为符号链接或非常规目录');
  }
  const manifest = [];
  for (const base of publicationRoots) {
    const full = path.join(destAbs, base);
    let baseSt;
    try {
      baseSt = fs.lstatSync(full);
    } catch (err) {
      if (err?.code === 'ENOENT') continue;
      throw err;
    }
    if (baseSt.isSymbolicLink() || !baseSt.isDirectory()) {
      throw Error('发布根目录不可为符号链接或非常规目录：' + full);
    }
    for await (const file of walkFiles(full)) {
      const hash = createHash('sha256');
      for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
      manifest.push(normalizeRel(destAbs, file) + ' ' + hash.digest('hex'));
    }
  }
  return createHash('sha256').update(manifest.sort().join('\n')).digest('hex');
}

export function stageEdition(editionId, destination) {
  if (isUnsafeStagePath(destination) || !path.isAbsolute(destination)) {
    throw Error('暂存目标路径无效或不安全');
  }
  const destAbs = path.resolve(destination);
  let ancestor = path.dirname(destAbs);
  while (true) {
    try {
      const st = fs.lstatSync(ancestor);
      if (st.isSymbolicLink() || !st.isDirectory()) throw Error('暂存目标路径祖先包含符号链接');
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    const next = path.dirname(ancestor);
    if (next === ancestor) break;
    ancestor = next;
  }
  const resolved = resolveEdition(editionId, editionsDir);
  fs.mkdirSync(destAbs);
  copyTree(root, destination, resolved);

  for (const [relative, content] of runtimeManifests(resolved)) writeIfChanged(path.join(destination, relative), content);
  if (!resolved.moduleSet.has('official-programs')) {
    writeIfChanged(path.join(destination, os, 'Program/official/catalog.json'), '[]\n');
    writeIfChanged(
      path.join(destination, os, 'Program/official/navigation.mjs'),
      '// Generated from Program official manifests by catalog.cjs --write-navigation.\nexport const programPages=Object.freeze([].map(Object.freeze));\n',
    );
  }
  if (resolved.config && Object.keys(resolved.config).length) {
    edit(destination, os + '/Config/运行参数.json', raw => {
      const config = JSON.parse(raw);
      if (!config || typeof config !== 'object' || Array.isArray(config)) {
        throw Error('运行参数.json 必须是有效 JSON 对象');
      }
      Object.assign(config, resolved.config);
      return JSON.stringify(config, null, 2) + '\n';
    });
  }
  edit(destination, desktop + '/ui/index.html', raw => transformIndexHtml(raw, resolved, { stripMarkers: true }));

  fs.writeFileSync(
    path.join(destination, '本目录由 Aieyra OS 自动生成.txt'),
    [
      `本目录（${resolved.product} / ${resolved.id}）由源码通过版本配方自动装配生成。`,
      '请勿在此目录直接修改源码；所有代码变更请在 Aieyra OS 中进行后重新运行 build.ps1 发布。',
      `包含模块：${resolved.modules.join(', ')}`,
      '',
    ].join('\r\n'),
  );

  verifyStagedTree(destination, resolved);
  return resolved;
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  const [editionId, action, destination] = process.argv.slice(2);
  if (action === 'sync-inplace') {
    syncInplace(editionId || 'research');
  } else if (action === 'check') {
    const result = verifyEditionIntegrity(root, editionId && editionId !== 'all' ? [editionId] : null);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  } else if (['stage', 'digest'].includes(action) && editionId && destination && path.isAbsolute(destination)) {
    if (action === 'stage') stageEdition(editionId, destination);
    console.log(await computeDigest(destination));
  } else {
    throw Error('用法：stage-edition.mjs <edition> <stage|digest> <绝对暂存路径> | <edition> sync-inplace | all check');
  }
}
