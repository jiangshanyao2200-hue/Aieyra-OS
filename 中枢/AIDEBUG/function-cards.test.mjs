import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {functionCards, renderFunctionCard} from './function-cards.mjs';

const catalog = JSON.parse(readFileSync(new URL('./知识库/功能素材库/catalog.json', import.meta.url), 'utf8'));
const nodes = functionCards(catalog);
const get = (type, id) => nodes.find(node => node.id === 'fn-card:' + type + ':' + id);

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attributes = {}; this.textContent = ''; }
  append(child) { this.children.push(child); }
  setAttribute(key, value) { this.attributes[key] = value; }
  walk() { return [this, ...this.children.flatMap(child => child.walk())]; }
}

function render(node) {
  const host = new Element('div');
  const article = renderFunctionCard({createElement: tag => new Element(tag)}, host, node);
  assert.equal(host.children.length, 1);
  assert.equal(article, host.children[0]);
  assert.equal(article.tag, 'article');
  assert.equal(article.attributes['aria-label'], node.label);
  return article.walk();
}

test('one stable, serializable detail per template, role and tool package', t => {
  const identities = new Set(nodes.map(node => node.id));
  assert.equal(identities.size, catalog.components.length + catalog.roles.length + catalog.tools.length);
  assert.equal(nodes.length, identities.size);
  const payload = JSON.stringify(nodes);
  assert.deepEqual(JSON.parse(payload), nodes);
  t.diagnostic(nodes.length + ' cards, ' + Buffer.byteLength(payload) + ' bytes of JSON');
  for (const [type, entries, material] of [
    ['template', catalog.components, '功能模板'], ['role', catalog.roles, '角色'], ['tool', catalog.tools, '工具包']
  ]) {
    for (const item of entries) {
      const node = get(type, item.id);
      assert.equal(node.zone, 'dev.functions');
      assert.equal(node.kind, 'function-card');
      assert.equal(node.label, item.name);
      assert.equal(node.material, material);
      assert.ok(node.materialKeys.includes(item.id));
      assert.equal(node.card.source, item.source);
      assert.ok(node.summary);
      assert.equal(node.docPath, item.guide.replace('中枢/AIDEBUG/知识库/', ''));
      assert.match(node.docPath, /^功能素材库\/.+\.md$/);
    }
  }
});

test('the complete catalog renders as single, read-only articles including evidence', () => {
  for (const node of nodes) {
    const elements = render(node);
    const values = elements.map(element => element.textContent);
    const example = node.card.example;
    assert.ok(example, node.id);
    assert.ok(!elements.some(el => ['a','button','details','input','h1','h2'].includes(el.tag)));
    assert.ok(!elements.some(el => el.tag === 'h3' && el.textContent === node.label));
    assert.ok(elements.every(el => !('innerHTML' in el)));
    for (const text of [node.summary, node.card.source, example.source, example.input, example.output,
      ...example.steps, example.access, example.boundary, example.verify, ...example.tests,
      ...example.calls.map(call => call.file)]) {
      assert.ok(text && values.includes(text), node.id + ' missing ' + text);
    }
    for (const symbol of [...example.symbols, ...example.calls.map(call => call.symbol)]) {
      assert.ok(values.some(text => text.includes(symbol)), node.id + ' missing ' + symbol);
    }
    for (const ref of [...node.card.related, ...(node.card.roles || []), ...(node.card.tools || [])]) {
      assert.ok(values.includes(ref.name) && values.includes(ref.source));
    }
  }
});

test('role examples stay within the declared references and distinguish tool declarations from grants', () => {
  for (const role of catalog.roles) {
    const node = get('role', role.id);
    const example = node.card.example;
    assert.ok(role.related.includes(example.id));
    assert.deepEqual(node.card.names, role.tools);
    assert.ok(render(node).some(el => el.textContent === '复用示例 · ' + example.name));
    for (const tool of catalog.tools) {
      const match = role.tools.some(name => [tool.name, ...tool.aliases].includes(name));
      assert.equal(node.card.tools.some(entry => entry.id === tool.id), match);
      assert.equal(get('tool', tool.id).card.roles.some(entry => entry.id === role.id), match);
    }
  }
  assert.equal(get('role', 'center').card.example.id, 'fn.center-tools');
  assert.equal(get('role', 'center_lab').card.owner, 'Nova');
  assert.equal(get('role', 'iris').card.tools.length, 0);
  assert.ok(get('template', 'fn.picker').card.roles.some(item => item.id === 'center'));
});

test('tool contracts come from the specific atomic template, independent of related order', () => {
  for (const tool of catalog.tools) {
    const node = get('tool', tool.id);
    const expected = catalog.components.find(item => item.category === 'atomic' && tool.related.includes(item.id));
    assert.equal(node.card.example.id, expected.id);
    assert.equal(node.card.example.input, expected.input);
    assert.equal(node.card.example.output, expected.output);
  }
  const terminal = get('tool', 'aieyra.tool.terminal');
  assert.ok(terminal.materialKeys.includes('exec_command'));
  const article = render(terminal);
  for (const file of new Set(terminal.card.roles.map(role => role.source))) {
    assert.equal(article.filter(el => el.textContent === file).length, 1);
  }
  const swapped = functionCards({...catalog, tools: catalog.tools.map(tool => ({...tool, related: [...tool.related].reverse()}))});
  assert.deepEqual(swapped.find(node => node.id === terminal.id).card.example, terminal.card.example);
});

test('partial data never triggers navigation or markup and unknown fields are excluded', () => {
  assert.deepEqual(functionCards(null), []);
  const name = '<img src=x>';
  const row = {id:'custom', name, scope:name, guide:'功能素材库/../outside.md',
    related:['missing'], config:'never-copy', tools:['alias']};
  const partial = functionCards({roles:[null, row, row], tools:[{id:'custom', name:'tool', aliases:['alias']}]});
  assert.equal(partial.length, 2);
  assert.equal(partial[0].docPath, '');
  assert.equal(partial[0].card.example, null);
  assert.equal(partial[0].card.tools.length, 1);
  assert.equal(partial[1].card.roles.length, 1);
  assert.ok(!JSON.stringify(partial).includes('never-copy'));
  const elements = render(partial[0]);
  assert.ok(elements.some(el => el.textContent === name));
  assert.ok(!elements.some(el => el.tag === 'img' || 'innerHTML' in el));
  render(partial[1]);
});
