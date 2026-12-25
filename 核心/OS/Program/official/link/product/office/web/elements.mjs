export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function icon(name) {
  const node = element('i');
  node.dataset.icon = name;
  node.setAttribute('aria-hidden', 'true');
  return node;
}

export function disclosure(title, className) {
  const row = element('details', null, className);
  const summary = element('summary', null, 'disclosure');
  summary.append(title, icon('chevron-right'));
  const body = element('div', null, 'disclosure-body');
  row.append(summary, body);
  return {row, summary, body};
}
