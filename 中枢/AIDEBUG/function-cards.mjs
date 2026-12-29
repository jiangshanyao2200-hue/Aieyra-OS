// Shared by the Node catalog reader and the read-only map detail view.
// A role is illustrated by one declared, related workflow. It is not itself an API.
const roleExamples = new Map([
  ['matrix', 'fn.session-profile'], ['project', 'fn.team'], ['execution', 'fn.team'],
  ['executor', 'fn.route'], ['workstation', 'fn.computer'], ['operations', 'fn.program'],
  ['workspace', 'fn.review'], ['iris', 'fn.canvas'], ['settings', 'fn.settings'],
  ['center', 'fn.center-tools'], ['center_lab', 'fn.route'],
  ['browser', 'fn.browser'], ['link', 'fn.office']
]);

const string = value => typeof value === 'string' ? value.trim() : '';
const list = value => Array.isArray(value) ? value : [];
const strings = values => [...new Set(list(values).map(string).filter(Boolean))];
const index = values => new Map(list(values).filter(item => string(item?.id) && string(item.name))
  .map(item => [string(item.id), item]));

function guidePath(value) {
  const path = string(value).replaceAll('\\', '/').replace(/^中枢\/AIDEBUG\/知识库\//, '');
  return path.startsWith('功能素材库/') && path.endsWith('.md') &&
    !path.split('/').some(part => !part || part === '.' || part === '..') ? path : '';
}

function reference(item) {
  return {
    id: string(item.id), name: string(item.name), source: string(item.source),
    symbols: strings(item.exports)
  };
}

function exampleData(item) {
  return {
    ...reference(item),
    input: string(item.input), output: string(item.output), steps: strings(item.steps),
    access: string(item.access), boundary: string(item.boundary), verify: string(item.verify),
    tests: strings(item.tests),
    calls: list(item.calls).filter(call => string(call?.file) && string(call.symbol))
      .map(call => ({file: string(call.file), symbol: string(call.symbol)}))
  };
}

// Only copy public catalog fields. In particular, never carry runtime settings into map nodes.
export function functionCards(catalog) {
  const categories = new Map(list(catalog?.categories).map(row => [string(row?.id), string(row?.label)]));
  const templates = index(catalog?.components);
  const roles = [...index(catalog?.roles).values()];
  const tools = [...index(catalog?.tools).values()];
  const nodes = [];
  const related = item => strings(item.related).map(id => templates.get(id)).filter(Boolean);
  const declared = (role, tool) => strings([tool.name, ...list(tool.aliases)])
    .some(alias => strings(role.tools).includes(alias));

  function add(type, material, item, group, summary, example, extra, keywords) {
    const id = string(item.id);
    const label = string(item.name);
    const source = string(item.source);
    const card = {
      type, id, group, source, ...extra,
      example: example ? exampleData(example) : null,
      related: related(item).filter(entry => entry !== example).map(reference)
    };
    nodes.push({
      id: 'fn-card:' + type + ':' + id, label, zone: 'dev.functions', kind: 'function-card',
      material, materialKeys: strings([id, label, group, source, ...keywords]),
      summary, card, docPath: guidePath(item.guide)
    });
  }

  for (const entry of templates.values()) {
    const group = categories.get(entry.category) || string(entry.category);
    add('template', '功能模板', entry, group, string(entry.purpose), entry, {
      roles: roles.filter(role => strings(role.related).includes(entry.id)).map(reference),
      tools: tools.filter(tool => strings(tool.related).includes(entry.id)).map(reference)
    }, strings(entry.exports));
  }
  for (const role of roles) {
    const workflows = related(role);
    const example = workflows.find(entry => entry.id === roleExamples.get(role.id)) || workflows[0];
    const owner = string(role.owner);
    const module = string(role.module);
    const pages = strings(role.pages);
    const names = strings(role.tools);
    add('role', '角色', role, string(role.kind), string(role.scope), example, {
      owner, module, pages, names,
      tools: tools.filter(tool => declared(role, tool)).map(reference)
    }, [owner, module, ...pages, ...names]);
  }
  for (const tool of tools) {
    const example = related(tool).find(entry => entry.category === 'atomic');
    const path = string(tool.source);
    const group = path.includes('/toolbox/') ? '工具箱' : path.includes('/base/') ? '基础工具' : '';
    const aliases = strings(tool.aliases).filter(name => name !== tool.name);
    add('tool', '工具包', tool, group, string(example?.purpose) || string(tool.purpose), example, {
      aliases, roles: roles.filter(role => declared(role, tool)).map(reference)
    }, [...aliases, ...strings(example?.exports)]);
  }
  return nodes;
}

// The host supplies the title and the only scroll surface, including keyboard scrolling.
export function renderFunctionCard(doc, parent, node) {
  const card = node?.card;
  if (!card) return;
  function element(container, tag, className, value) {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    if (value) el.textContent = value;
    container.append(el);
    return el;
  }
  const article = element(parent, 'article', 'hub-function-card');
  article.setAttribute('aria-label', node.label);
  function section(title) {
    const block = element(article, 'section');
    element(block, 'h3', '', title);
    return block;
  }
  function field(fields, title, value, code = false) {
    if (!value) return;
    const pair = element(fields, 'div');
    element(pair, 'dt', '', title);
    const description = element(pair, 'dd');
    element(description, code ? 'code' : 'span', '', value);
  }
  function source(parent, file, symbols = []) {
    if (!file) return;
    const row = element(parent, 'div', 'fn-source');
    element(row, 'code', 'fn-path', file);
    if (symbols.length) element(row, 'code', 'fn-symbols', symbols.join(' · '));
  }
  function references(title, refs, groupRoles = false) {
    if (!refs?.length) return;
    const rows = element(section(title), 'ul', 'fn-references');
    const grouped = new Map();
    for (const ref of refs) {
      const key = groupRoles ? ref.source : ref.id;
      if (grouped.has(key)) {
        element(grouped.get(key), 'strong', '', ref.name);
        continue;
      }
      const row = element(rows, 'li');
      const names = element(row, 'div', 'fn-ref-names');
      grouped.set(key, names);
      element(names, 'strong', '', ref.name);
      source(row, ref.source, ref.symbols);
    }
  }

  const header = element(article, 'header', 'fn-context');
  element(header, 'span', '', [node.material, card.group].filter(Boolean).join(' / '));
  element(header, 'code', '', card.id);
  if (node.summary) element(article, 'p', 'fn-summary', node.summary);

  const isRole = card.type === 'role';
  const isTool = card.type === 'tool';
  if (isRole) {
    const identity = element(article, 'dl', 'fn-identity');
    if (card.owner !== node.label) field(identity, '主角色', card.owner);
    field(identity, '所属模块', card.module, true);
    field(identity, '关联页面', card.pages.join(' · '), true);
  }
  if (isTool && card.aliases.length) {
    const aliases = element(article, 'dl', 'fn-identity');
    field(aliases, '兼容名称', card.aliases.join(' · '), true);
  }

  const example = card.example;
  if (example) {
    const detail = isRole ? section('复用示例 · ' + example.name) : article;
    const io = element(detail, 'dl', 'fn-io');
    field(io, '输入', example.input);
    field(io, '输出', example.output);
    if (example.steps.length) {
      const steps = element(section('复用步骤'), 'ol', 'fn-steps');
      for (const step of example.steps) element(steps, 'li', '', step);
    }
    const checks = element(article, 'dl', 'fn-checks');
    field(checks, '调用范围', example.access);
    field(checks, '使用边界', example.boundary);
    field(checks, '验证方法', example.verify);
  }

  if (isRole) {
    const declared = section('默认工具声明');
    if (card.names.length) {
      const names = element(declared, 'ul', 'fn-names');
      for (const name of card.names) element(names, 'li', '', name);
      element(declared, 'p', 'fn-note', '本次能否调用由宿主按当前身份与授权决定。');
    } else {
      element(declared, 'p', 'fn-note', '角色定义未列出默认工具。');
    }
  }

  if (isTool || isRole) source(section(isRole ? '角色定义' : '工具清单'), card.source);
  if (example) {
    const sourceTitle = isRole ? '示例源码' : isTool ? '执行源码 · ' + example.name : '源码与符号';
    source(section(sourceTitle), example.source, example.symbols);
    if (example.calls.length) {
      const callers = section('调用位置');
      const byFile = new Map();
      for (const {file, symbol} of example.calls) {
        if (!byFile.has(file)) byFile.set(file, new Set());
        byFile.get(file).add(symbol);
      }
      for (const [file, symbols] of byFile) source(callers, file, [...symbols]);
    }
    if (example.tests.length) {
      const tests = section('验证文件');
      for (const file of example.tests) source(tests, file);
    }
  }
  references(isTool ? '声明该工具的角色' : '关联角色', card.roles, true);
  references(isRole ? '声明中对应的工具包' : '关联工具包', card.tools);
  references('相关模板', card.related);
  return article;
}
