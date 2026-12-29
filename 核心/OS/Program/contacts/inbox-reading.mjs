// Only the OS home owns this list. Remember nearby rows as well as the
// reading row so deleting a conversation while the OS is closed is harmless.
export function bindInboxReading(list, preference, {ready, rows, onError}) {
  const win = list.ownerDocument.defaultView;
  let pending, settled = false, closed = false, timer, dirty, saved = '', writing, restoreFrame = 0;
  const cancelRestoreFrame = () => { if (restoreFrame) { win.cancelAnimationFrame?.(restoreFrame); restoreFrame = 0; } };
  const scheduleRestore = () => {
    if (closed || settled) return;
    if (typeof win.requestAnimationFrame !== 'function') { restore(); return; }
    if (!restoreFrame) restoreFrame = win.requestAnimationFrame(() => { restoreFrame = 0; restore(); });
  };
  const sizes = win.ResizeObserver ? new win.ResizeObserver(scheduleRestore) : null;
  function finishRestoring() {
    pending = undefined;
    settled = true;
    cancelRestoreFrame();
    sizes?.disconnect();
  }
  function bookmark() {
    if (list.scrollTop <= 1) return [];
    const entries = rows(), top = list.getBoundingClientRect().top;
    let low = 0, high = entries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (entries[mid].node.getBoundingClientRect().top < top) low = mid + 1;
      else high = mid;
    }
    return [entries[low], entries[low + 1], entries[low - 1]].filter(Boolean)
      .map(({node}) => ({key:node.dataset.key, y:node.getBoundingClientRect().top - top}));
  }
  async function flush() {
    win.clearTimeout(timer);
    if (writing) { await writing; if (dirty !== undefined) await flush(); return; }
    if (dirty === undefined) return;
    const value = dirty, signature = JSON.stringify(value);
    dirty = undefined;
    if (signature === saved) return;
    writing = Promise.resolve().then(() => preference({rows:value})).then(() => { saved = signature; })
      .catch(error => { if (!closed) onError(error); }).finally(() => { writing = undefined; });
    await writing;
  }
  function scrolled() {
    if (!settled || !ready() || !list.clientHeight) return;
    dirty = bookmark();
    win.clearTimeout(timer);
    timer = win.setTimeout(flush, 180);
  }
  function interact(event) {
    if (event.type === 'keydown' && !['ArrowUp','ArrowDown','Home','End','PageDown','PageUp',' '].includes(event.key)) return;
    if (event.type === 'pointerdown' && event.pointerType === 'mouse' && event.target !== list) return;
    finishRestoring();
  }
  function restore() {
    if (closed || settled || pending === undefined || !ready() || !list.clientHeight) return;
    const entries = rows();
    for (const item of pending) {
      const key = item?.key, y = item?.y;
      if (typeof key !== 'string' || !Number.isFinite(y)) continue;
      const entry = entries.find(({node}) => node.dataset.key === key);
      if (!entry) continue;
      list.scrollTop += entry.node.getBoundingClientRect().top - list.getBoundingClientRect().top - y;
      // Profile zoom, theme fonts and responsive avatar sizes can settle
      // after the first contact snapshot. Track layout until the user acts.
      if (sizes) {
        sizes.disconnect();
        sizes.observe(list);
        sizes.observe(entry.node);
        return;
      }
      break;
    }
    finishRestoring();
  }
  for (const type of ['wheel','pointerdown','keydown']) list.addEventListener(type, interact, {passive:true});
  list.addEventListener('scroll', scrolled, {passive:true});
  void preference({}).then(value => {
    if (closed || settled) return;
    pending = Array.isArray(value?.rows) ? value.rows : []; saved = JSON.stringify(pending); restore();
  }).catch(error => { if (!closed) { settled = true; onError(error); } });
  return {restore, flush, close() {
    closed = true;
    cancelRestoreFrame();
    sizes?.disconnect();
    for (const type of ['wheel','pointerdown','keydown']) list.removeEventListener(type, interact);
    list.removeEventListener('scroll', scrolled);
    void flush();
  }};
}
