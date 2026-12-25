import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './依赖/acorn.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const lib = name => '中枢/库/' + name + '.mjs';
const keyOf = (file, name) => file + ':' + name;
const components = {
  iconButton: 'controls', actionButton: 'controls', tabBar: 'controls', menuFor: 'controls',
  installTips: 'controls', rangeField: 'controls', createDialog: 'controls',
  avatar: 'media', mediaField: 'media', applyLook: 'media', messageRow: 'conversation',
};

const entries = {
  '程序/desktop.mjs': ['桌面顶栏', '从研发启动；点汉堡、OS、设置和模型，检查焦点、悬停和收起。'],
  '程序/home.mjs': ['OS 首页', '从 OS 进入；发消息、翻阅、折叠再展开输入。'],
  '程序/inbox.mjs': ['汉堡侧栏', '从左上角打开；切页签、新建、编辑与打开会话，检查窄窗和 Esc。'],
  '程序/settings.mjs': ['设置', '从顶栏打开受影响分类；改值、保存、返回首页并重开。'],
};

function sources(dir) {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = dir + '/' + entry.name;
    return entry.isDirectory() ? sources(file) : entry.isFile() && file.endsWith('.mjs') ? [file] : [];
  });
}

function walk(node, visit) {
  if (!node?.type) return;
  visit(node);
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) for (const item of child) walk(item, visit);
    else if (child?.type) walk(child, visit);
  }
}

function buildGraph(files) {
  const callers = new Map(), exports = new Set();
  for (const file of files) {
    const ast = parse(readFileSync(path.join(root, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const locals = new Map();
    for (const statement of ast.body) {
      if (statement.type === 'ImportDeclaration' && statement.source.value.startsWith('.')) {
        const imported = path.posix.normalize(path.posix.join(path.posix.dirname(file), statement.source.value));
        for (const specifier of statement.specifiers) if (specifier.type === 'ImportSpecifier') {
          locals.set(specifier.local.name, keyOf(imported, specifier.imported.name));
        }
      }
      const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
      if (node?.type === 'FunctionDeclaration') {
        const key = keyOf(file, node.id.name);
        locals.set(node.id.name, key);
        if (statement.type === 'ExportNamedDeclaration') exports.add(key);
      }
    }
    for (const statement of ast.body) {
      const node = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
      const owner = node?.type === 'FunctionDeclaration' ? node.id.name : null;
      walk(node, part => {
        if (part.type !== 'CallExpression' || part.callee.type !== 'Identifier') return;
        const target = locals.get(part.callee.name);
        if (!target) return;
        const calls = callers.get(target) || [];
        calls.push({ file, owner, line: part.loc.start.line, column: part.loc.start.column + 1 });
        callers.set(target, calls);
      });
    }
  }
  return { callers, exports };
}

function trace(target, graph, seen = new Set()) {
  if (seen.has(target)) return [];
  seen.add(target);
  const rows = graph.get(target) || [];
  return rows.flatMap(call => [call, ...(call.owner && !entries[call.file] ? trace(keyOf(call.file, call.owner), graph, seen) : [])]);
}

const name = process.argv[2];
if (!name || name === '--list') {
  console.log('用法：node .\\中枢\\impact.mjs <元件名>');
  console.log(Object.keys(components).join('  '));
} else if (!Object.hasOwn(components, name)) {
  console.error('未登记元件。用 --list 查看；未登记不等于没有引用。');
  process.exitCode = 1;
} else {
  const file = lib(components[name]), target = keyOf(file, name);
  const graph = buildGraph([...sources('程序'), ...sources('中枢/库')]);
  if (!graph.exports.has(target)) throw Error('已登记的导出不存在：' + target);
  const direct = graph.callers.get(target) || [];
  const affected = new Set(trace(target, graph.callers).map(row => row.file).filter(file => entries[file]));
  console.log(target);
  console.log('静态直调：' + direct.length + ' 处，' + new Set(direct.map(row => row.file)).size + ' 个文件');
  for (const { file, line, column, owner } of direct) console.log('  ' + file + ':' + line + ':' + column + (owner ? ' · ' + owner : ''));
  console.log('追到的使用入口：' + affected.size + ' 处');
  for (const file of affected) console.log('  ' + entries[file][0] + ' · ' + entries[file][1]);
  console.log('范围：程序与中枢库的命名调用；CSS 选择器、动态调用和运行表现需另查。');
}
