import { el } from './controls.mjs';
import { avatar } from './media.mjs';

const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' });

export function messageRow({ name, source, text = '', author, at, preview = false, extra }) {
  const row = el('article', 'chat-entry');
  row.dataset.author = author;
  const portrait = avatar(el('span', 'chat-portrait'), { name, source });
  const column = el('div', 'chat-copy');
  const heading = el('header', 'chat-identity');
  heading.append(el('strong', 'chat-name', name));
  if (at && !preview) {
    const time = el('time', '', clock.format(at));
    time.dateTime = new Date(at).toISOString();
    heading.append(time);
  }
  column.append(heading);
  if (text) {
    const body = el('div', 'chat-text');
    if (author === 'user') body.textContent = text;
    else renderText(body, text);
    column.append(body);
  }
  if (extra) column.append(extra);
  row.append(portrait, column);
  return row;
}

function inline(root, text) {
  const tokens = /(`+)(.*?)\1|(!?)\[([^\]]+)\]\(([^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let start = 0;
  for (const token of text.matchAll(tokens)) {
    root.append(document.createTextNode(text.slice(start, token.index)));
    if (token[1]) root.append(el('code', '', token[2]));
    else if (token[4]) root.append(document.createTextNode(token[3] ? token[4] : token[4] + ' (' + token[5] + ')'));
    else root.append(el(token[6] ? 'strong' : 'em', '', token[6] || token[7]));
    start = token.index + token[0].length;
  }
  root.append(document.createTextNode(text.slice(start)));
}

const cells = line => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
const ordered = /^\s*\d+[.)]\s+(.*)$/;
const unordered = /^\s*[-+*]\s+(.*)$/;
const tableRule = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function renderText(node, text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length;) {
    const line = lines[i++];
    if (!line.trim()) continue;
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    const heading = line.match(/^ {0,3}(#{1,6})\s+(.*)$/);
    const listRule = ordered.test(line) ? ordered : unordered.test(line) ? unordered : null;
    if (fence) {
      const body = [], end = new RegExp('^ {0,3}' + fence[1][0] + '{' + fence[1].length + ',}\\s*$');
      while (i < lines.length && !end.test(lines[i])) body.push(lines[i++]);
      if (i < lines.length) i++;
      const pre = el('pre');
      pre.append(el('code', '', body.join('\n')));
      node.append(pre);
    } else if (heading) {
      const title = el('h' + Math.min(6, heading[1].length + 2));
      inline(title, heading[2]); node.append(title);
    } else if (line.includes('|') && tableRule.test(lines[i] || '')) {
      i++;
      const outer = el('div', 'chat-table'), table = el('table'), head = table.createTHead(), body = table.createTBody();
      const header = head.insertRow();
      for (const value of cells(line)) { const th = el('th'); th.scope = 'col'; inline(th, value); header.append(th); }
      while (lines[i]?.includes('|')) {
        const row = body.insertRow();
        for (const value of cells(lines[i++])) inline(row.insertCell(), value);
      }
      outer.append(table); node.append(outer);
    } else if (listRule) {
      const list = el(listRule === ordered ? 'ol' : 'ul');
      let next = line;
      do {
        const li = el('li');
        inline(li, next.match(listRule)[1]); list.append(li);
        if (!listRule.test(lines[i] || '')) break;
        next = lines[i++];
      } while (true);
      node.append(list);
    } else if (line.startsWith('>')) {
      const quote = el('blockquote'), group = [line.slice(1).trimStart()];
      while (lines[i]?.startsWith('>')) group.push(lines[i++].slice(1).trimStart());
      inline(quote, group.join('\n')); node.append(quote);
    } else {
      const para = el('p'), group = [line];
      while (i < lines.length && lines[i].trim() && !/^ {0,3}(?:#{1,6}\s|>|[`~]{3})/.test(lines[i]) &&
          !ordered.test(lines[i]) && !unordered.test(lines[i]) && !tableRule.test(lines[i + 1] || '')) group.push(lines[i++]);
      inline(para, group.join('\n')); node.append(para);
    }
  }
}
