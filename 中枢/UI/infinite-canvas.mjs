// AI-NODE: lib.canvas | 共用无限画布 | createCanvasCamera | center.map, link.entry, link.focus
// AI-SPEC: canvas.coordinates | 缩放以指针所指世界点为锚；DOM 与 SVG 使用同一个世界到视图变换 | 知识库/03-无限画布基建与Link融合执行计划.md
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const same = (a, b) => a.x === b.x && a.y === b.y && a.scale === b.scale;
const mix = (a, b, t) => ({
  x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
  scale: a.scale + (b.scale - a.scale) * t,
});

export const project = ({x, y}, camera) => ({
  x: camera.x + x * camera.scale, y: camera.y + y * camera.scale,
});

export const unproject = ({x, y}, camera) => ({
  x: (x - camera.x) / camera.scale, y: (y - camera.y) / camera.scale,
});

export function zoomAt(camera, anchor, scale) {
  const ratio = scale / camera.scale;
  return {x: anchor.x + (camera.x - anchor.x) * ratio,
    y: anchor.y + (camera.y - anchor.y) * ratio, scale};
}

// Keep the toolbar at screen scale, independent of the camera transform.
// The host supplies the OS icon renderer and owns the zoom anchor and fit bounds.
// Any preceding tools (search, copy, etc.) retain their own handlers and focus.
export function createCanvasToolbar(root,{setControlIcon,zoom,fit,min=0,max=Infinity,fitLabel='适配画布'}){
  const doc=root.ownerDocument, group=doc.createElement('div');
  root.classList.add('canvas-toolbar');
  root.setAttribute('data-local-zoom','');
  group.className='canvas-zoom';
  function control(icon,label,click){
    const button=doc.createElement('button');
    button.type='button';
    setControlIcon(button,icon,label);
    button.onclick=click;
    return button;
  }
  const minus=control('minus','缩小',()=>zoom(.8));
  const plus=control('plus','放大',()=>zoom(1.25));
  const frame=control('fit',fitLabel,fit);
  frame.classList.add('canvas-fit');
  const scale=doc.createElement('output');
  scale.setAttribute('aria-label','画布缩放比例');
  scale.setAttribute('aria-live','off');
  group.append(minus,scale,plus);
  root.append(group,frame);
  // Lazy pages can create a toolbar after the theme was already connected.
  if(doc.defaultView?.CustomEvent)queueMicrotask(()=>{
    if(root.isConnected)doc.dispatchEvent(new doc.defaultView.CustomEvent('canvas-toolbar-ready'));
  });
  let lastPercent;
  function update(value){
    const percent=Math.round(value*100);
    if(percent!==lastPercent){
      // A zoom sweep changes one text run. Keep the node attached so
      // child-list observers don't see a replacement on every frame.
      const text=scale.firstChild;
      if(text?.nodeType===3&&text===scale.lastChild)text.data=percent+'%';
      else scale.textContent=percent+'%';
      lastPercent=percent;
    }
    // A focused Workspace item can override both bounds between updates.
    if(minus.disabled!==(value<=min))minus.disabled=value<=min;
    if(plus.disabled!==(value>=max))plus.disabled=value>=max;
  }
  update(1);
  return {
    controls:{minus,scale,plus,fit:frame},update,
    // Measure both groups independently so a resize can always undo a wrap.
    fitWidth(available){
      const actions=root.querySelector('.canvas-actions');
      if(!actions)return;
      const gap=parseFloat(doc.defaultView.getComputedStyle(root).getPropertyValue('--canvas-gap'))||0;
      root.toggleAttribute('data-stacked',actions.offsetWidth+group.offsetWidth+frame.offsetWidth+gap>available);
    },
    destroy(){
      group.remove();frame.remove();root.removeAttribute('data-stacked');
      minus.onclick=plus.onclick=frame.onclick=null;
    }
  };
}

export function containViewport(rect, width, height) {
  if (!(width > 0) || !(height > 0)) return {x: rect.left, y: rect.top, scale: 1};
  const scale = Math.min(rect.width / width, rect.height / height) || 1;
  return {x: rect.left + (rect.width - width * scale) / 2,
    y: rect.top + (rect.height - height * scale) / 2, scale};
}

export function frameBounds(bounds, viewport, {min = 0, max = Infinity} = {}) {
  const {left, top, right, bottom} = bounds;
  const scale = clamp(Math.min(viewport.width / Math.max(1, right - left),
    viewport.height / Math.max(1, bottom - top)), min, max);
  return {x: (viewport.left ?? 0) + (viewport.width - (left + right) * scale) / 2,
    y: (viewport.top ?? 0) + (viewport.height - (top + bottom) * scale) / 2, scale};
}

// Ordered far to near. The lower threshold of a boundary can differ from its
// upper threshold; a single large gesture can cross several boundaries.
// AI-SPEC: canvas.hysteresis | 进入与退出阈值成对保留，微小往返不能切层 | 知识库/素材库/元件/box.infinite-canvas.md
export function levelAt(scale, current, levels) {
  while (current > 0 && scale < levels[current - 1][0]) current--;
  while (current < levels.length && scale >= levels[current][1]) current++;
  return current;
}

// Animate the artwork once per level crossing. Camera transforms stay on the parent.
// Both the hub and Link call stop on hide, even when Chromium suspends frame callbacks.
export function createLevelReveal(reduced = () => false) {
  const playing = new Set();
  function stop() {
    for (const motion of playing) motion.cancel();
    playing.clear();
  }
  function enter(elements, expanding = false, offsetFor = null) {
    stop();
    if (reduced()) return;
    let index = 0;
    for (const element of elements) {
      if (!element?.isConnected || element.ownerDocument?.hidden || element.ownerDocument?.body?.dataset?.visible === 'false' || !element.animate) continue;
      // A projected group moves as one. Bound the travel on large boards and
      // keep the incoming labels readable when another wheel event interrupts.
      const offset = offsetFor?.(element);
      const projected = Number.isFinite(offset?.x) && Number.isFinite(offset?.y);
      const ratio = projected ? Math.min(.28, 32 / Math.max(1, Math.hypot(offset.x, offset.y))) : 0;
      const from = projected
        ? {opacity:.68, scale:expanding ? '.90' : '1.07', translate:`${offset.x*ratio}px ${offset.y*ratio}px`}
        : {opacity:.08, scale:expanding ? '1.06' : '.84', translate:expanding ? '0 -4px' : '0 6px'};
      const motion = element.animate([
        from, {opacity: 1, scale: '1', translate: '0 0'}
      ], {id: 'canvas-level-reveal', duration: projected ? 180 : 320, delay: projected ? 0 : Math.min(index++, 4) * 22,
        fill: 'backwards', easing: 'cubic-bezier(.16,.78,.18,1)'});
      playing.add(motion);
      motion.onfinish = motion.oncancel = () => playing.delete(motion);
    }
  }
  return {enter, stop};
}

export function wheelPixels(event, pageHeight) {
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageHeight : 1);
}

export function canvasWheelFactor(event, pageHeight = event.view?.innerHeight || 800) {
  const dy = wheelPixels(event, pageHeight);
  return Number.isFinite(dy) ? Math.exp(-clamp(dy, -320, 320) * .002) : 1;
}

// A wheel owner is independent of keyboard focus and never moves the caret.
// null means background, undefined means a control with its own click action.
export function bindCanvasFocus(surface, {resolve, active = () => true, onChange, onZoom,
  signal, idleMs = 6000, clock = globalThis}) {
  const doc = surface.ownerDocument, win = doc?.defaultView;
  const events = new AbortController(), options = {capture:true, signal:events.signal};
  const scaled = new Map();
  let current = null, timer, press;
  function arm() {
    clock.clearTimeout(timer);
    if (current) timer = clock.setTimeout(clear, idleMs);
  }
  function select(node) {
    if (node && (events.signal.aborted || !active() || !surface.contains(node))) return;
    const previous = current;
    current = node || null;
    arm();
    if (previous === current) return;
    previous?.removeAttribute('data-canvas-focus');
    current?.setAttribute('data-canvas-focus', '');
    onChange?.(current, previous);
  }
  function clear() { select(null); }
  function target() {
    if (current && (!active() || !surface.contains(current) || current.closest?.('[hidden],[inert]'))) clear();
    return current;
  }
  function zoom(factor, event) {
    const node = target();
    if (!node || !Number.isFinite(factor) || factor <= 0) return false;
    arm();
    if (onZoom) onZoom(node, factor, event);
    else {
      // Leave translate and the program's own transform intact. A remount
      // replaces the view, so disconnected entries can be dropped.
      if (!scaled.has(node)) {
        for (const old of scaled.keys()) if (!surface.contains(old)) scaled.delete(old);
        scaled.set(node, node.style.scale);
      }
      const value = clamp((Number(node.style.scale) || 1) * factor, .55, 2.3);
      node.style.scale = Math.abs(value - 1) < 1e-8 ? scaled.get(node) : String(value);
    }
    return true;
  }
  function reset() {
    clear();
    for (const [node, scale] of scaled) node.style.scale = scale;
    scaled.clear();
  }
  function interrupt() { press = null; clear(); }
  function destroy() {
    events.abort();
    signal?.removeEventListener('abort', destroy);
    reset();
  }
  surface.addEventListener('pointerdown', e => {
    press = e.button === 0 && e.isPrimary !== false
      ? {id:e.pointerId, x:e.clientX, y:e.clientY, moved:false} : null;
    if (current?.contains(e.target)) arm();
  }, options);
  const track = e => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4)
      press.moved = true;
  };
  surface.addEventListener('pointermove', track, options);
  surface.addEventListener('pointerup', track, options);
  surface.addEventListener('pointercancel', () => { press = null; }, options);
  surface.addEventListener('click', e => {
    const down = press;
    press = null;
    if (e.defaultPrevented || e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        !active() || (e.detail && (!down || down.moved))) return;
    const node = resolve(e.target, e);
    if (node === undefined) {
      if (current && !current.contains(e.target)) clear();
      return;
    }
    select(node === current ? null : node);
  }, options);
  doc?.addEventListener('keydown', e => {
    if (!current || e.isComposing) return;
    if (e.key === 'Escape') clear();
    else if (current.contains(e.target)) arm();
  }, options);
  doc?.addEventListener('pointerdown', e => {
    if (current && !surface.contains(e.target)) interrupt();
  }, options);
  doc?.addEventListener('visibilitychange', () => { if (doc.hidden) interrupt(); }, options);
  doc?.addEventListener('workspace-view-before-change', interrupt, options);
  win?.addEventListener('blur', interrupt, {signal:events.signal});
  win?.addEventListener('pagehide', interrupt, options);
  if (signal?.aborted) destroy();
  else signal?.addEventListener('abort', destroy, {once:true});
  return {get target() { return target(); }, zoom, select, clear, reset, destroy};
}

// AI-SPEC: canvas.interruption | 同一相机只有当前一段动效；新输入从当前帧接管，旧目标不得迟到 | 知识库/03-无限画布基建与Link融合执行计划.md
export function createCanvasCamera({min, max, paint, constrain = value => value,
  reduced = () => false, clock = globalThis}) {
  let state = {x: 0, y: 0, scale: clamp(1, min, max)}, motion = null;
  const limit = value => clamp(value, min, max);
  function normalize(value) {
    if (!Number.isFinite(value.x) || !Number.isFinite(value.y) ||
        !Number.isFinite(value.scale) || value.scale <= 0) return null;
    return constrain({...value, scale: limit(value.scale)});
  }
  function commit(value) {
    state = value;
    paint(value);
  }
  function cancel() {
    if (!motion) return;
    clock.cancelAnimationFrame(motion.frame);
    motion = null;
  }
  function set(value) {
    const next = normalize(value);
    if (!next) return;
    cancel();
    if (!same(next, state)) commit(next);
  }
  function schedule(animation) {
    if (motion !== animation) return;
    animation.frame = clock.requestAnimationFrame(animation.tick);
  }
  function advance(animation, now) {
    if (motion !== animation) return;
    // A pending rAF timestamp may predate the synchronous first paint.
    // A busy renderer may deliver the next rAF with a timestamp from
    // before the wheel step. Repeated input would then restart at t=0.
    // Use only actual elapsed time, capped to one frame for this correction.
    const first = animation.zoom && animation.elapsed === 0
      ? Math.min(1000 / 60, clock.performance.now() - animation.start) : 0;
    const elapsed = Math.max(animation.elapsed, now - animation.start, first);
    // The last input of a short counter-sweep may cancel at the origin
    // while the previous sweep is still settling on the other side.
    // Brake for one frame before returning, unless another input takes over.
    if (animation.zoom?.brake && elapsed < animation.duration && !reduced()) {
      animation.zoom.brake = false;
      animation.start = clock.performance.now();
      schedule(animation);
      return;
    }
    // A synchronous lead can already have painted beyond the timestamp
    // of the next frame. Keep that frame scheduled without repainting the
    // same world. First and final paints still report the motion state.
    const repeated = elapsed > 0 && elapsed === animation.elapsed;
    animation.elapsed = elapsed;
    const t = Math.min(1, elapsed / animation.duration);
    if (t === 1 || reduced()) {
      motion = null;
      commit(animation.to);
      return;
    }
    if (!repeated) commit(mix(animation.from, animation.to, 1 - (1 - t) ** 3));
    schedule(animation);
  }
  function fly(value, duration, startedAt, zoom) {
    const to = normalize(value);
    if (!to) return;
    if (same(to, state)) { cancel(); return; }
    if (reduced() || !(duration > 0)) {
      cancel();
      commit(to);
      return;
    }
    const now = clock.performance.now();
    // Wheel events often arrive faster than paints. Keep the pending rAF
    // and the time since the last visible step. Restarting the clock for
    // every sample can keep a whole trackpad sweep stuck at t=0.
    if (zoom && motion?.zoom) {
      const since = motion.start + motion.elapsed;
      motion.start = clamp(since, now - 1000 / 60, now);
      motion.from = state;
      motion.to = to;
      motion.duration = duration;
      motion.elapsed = 0;
      motion.zoom = zoom;
      return;
    }
    cancel();
    // A return gesture can force layout while releasing the card and focus.
    // Carry at most one frame of that work into the first paint, so a slow
    // layout cannot skip the transition. Wheel input still starts at rest.
    const lead = Number.isFinite(startedAt)
      ? Math.min(1000 / 60, duration / 8, Math.max(0, now - startedAt)) : 0;
    const animation = motion = {from: state, to, duration, start: now - lead, elapsed: 0, frame: 0, zoom};
    animation.tick = timestamp => advance(animation, timestamp);
    if (lead) advance(animation, now);
    else schedule(animation);
  }
  function go(value, duration, startedAt) {
    fly(value, duration, startedAt);
  }
  function zoom(factor, anchor, duration = 0) {
    // Keep queued distance for a burst, but anchor to what is actually under
    // the pointer this frame. A pending translation belongs to the old pointer.
    if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return;
    const prior = motion?.zoom;
    const base = prior ? motion.to.scale : state.scale;
    const fixed = prior && prior.x === anchor.x && prior.y === anchor.y;
    const start = fixed ? prior.start : base;
    // Track wheel distance separately from the animated endpoint. When a
    // second sweep starts during the return, the endpoint may still trail
    // the displayed scale. Counting that residual distance again causes drift.
    const queued = fixed ? prior.requested : base;
    let requested = limit(queued * factor);
    // At a limit a moving pointer can still steer the unpainted distance.
    if (requested === queued && (!prior || fixed || requested === state.scale)) return;
    let scale = requested;
    // Map the return journey onto the part of the sweep already visible.
    if (fixed && (start - queued) * (factor - 1) > 0) {
      const from = factor > 1 ? Math.max(base, state.scale) : Math.min(base, state.scale);
      if ((start - from) * (start - queued) > 0) {
        const remaining = Math.log(requested / start) / Math.log(queued / start);
        if (remaining > 0) scale = start * (from / start) ** remaining;
      }
    }
    // Reverse immediately, preserving the accumulated input at a fixed point.
    const returning = fixed && Math.abs(requested / start - 1) < 1e-12;
    if (returning) requested = scale = start;
    const behind = (scale - state.scale) * (factor - 1) < 0;
    if (behind && !returning) {
      scale = limit(state.scale * factor);
      if (!fixed) requested = scale;
    }
    fly(zoomAt(state, anchor, scale), duration, undefined,
      {x: anchor.x, y: anchor.y, start, requested, brake: returning && behind});
  }
  return {get state() { return state; }, get moving() { return motion !== null; },
    get zoomScale() { return motion?.zoom ? motion.to.scale : state.scale; },
    cancel, set, go, zoom, limit, repaint: () => paint(state)};
}

// Pointer ownership is decided once, on press. A large label, panel or
// message list is not itself an editor. Actual reading and editing targets win.
const actionSelector='button,a[href],input,textarea,select,summary,option,[contenteditable]:not([contenteditable=false]),[role=slider],[role=switch],[role=button],[role=checkbox],[role=radio],[role=tab],[role=combobox],[role=option],[role=menu],[role=menuitem],[role=listbox],[popover],[data-canvas-control],[data-canvas-modal],.glass-select,.glass-select-list,.chat-text,.work-transcript-text,.raw-receipt pre';
export function canvasControl(target){
 const node=target?.nodeType&&target.nodeType!==1?target.parentElement:target;
 return !!node?.closest?.(actionSelector);
}
// Test actual scroll range, not just an overflow:auto declaration. A list at
// either end still owns its wheel. Horizontal-only lists keep horizontal input.
export function canvasScrollOwner(target,surface,event){
 const horizontal=event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY);
 const axis=horizontal?'X':'Y';
 const start=target?.nodeType&&target.nodeType!==1?target.parentElement:target;
 for(let node=start;node&&node!==surface;node=node.parentElement){
  const client=horizontal?node.clientWidth:node.clientHeight,scroll=horizontal?node.scrollWidth:node.scrollHeight;
  if(!(client>0&&scroll>client))continue;
  const overflow=node.ownerDocument.defaultView.getComputedStyle(node)['overflow'+axis];
  if(overflow==='auto'||overflow==='scroll'||overflow==='overlay')return node;
 }
 return null;
}
export function onCanvasScrollbar(event){
 const node=event.target;
 if(!node?.offsetWidth||!node.offsetHeight)return false;
 const y=node.scrollHeight>node.clientHeight&&node.offsetWidth>node.clientWidth;
 const x=node.scrollWidth>node.clientWidth&&node.offsetHeight>node.clientHeight;
 if(!x&&!y)return false;
 const rect=node.getBoundingClientRect();
 if(!rect.width||!rect.height)return false;
 const dx=(event.clientX-rect.left)*node.offsetWidth/rect.width,dy=(event.clientY-rect.top)*node.offsetHeight/rect.height;
 const vertical=y&&(dx<node.clientLeft||dx>=node.clientLeft+node.clientWidth);
 const horizontal=x&&(dy<node.clientTop||dy>=node.clientTop+node.clientHeight);
 if(!vertical&&!horizontal)return false;
 // A panel's border can account for the entire offset/client difference.
 // Inspect styles only on the edge, never during a drag.
 const style=node.ownerDocument.defaultView.getComputedStyle(node);
 const border=side=>parseFloat(style['border'+side+'Width'])||0;
 return vertical&&/^(auto|scroll|overlay)$/.test(style.overflowY)&&dx>=border('Left')&&dx<node.offsetWidth-border('Right')||
  horizontal&&/^(auto|scroll|overlay)$/.test(style.overflowX)&&dy>=border('Top')&&dy<node.offsetHeight-border('Bottom');
}

// Capture only after a drag/pinch. Capturing on pointerdown steals the real
// click from SVG nodes and DOM buttons even when the pointer never moved.
// AI-SPEC: canvas.real-click | 超过拖动阈值才捕获指针，原生节点点击不能被手势吞掉 | 知识库/素材库/元件/box.infinite-canvas.md
export function bindCanvasPan(surface, camera, {point, blocked = () => false, screenPixels = false,
  accept = event => event.button === 0,
  onStart = () => {}, onMove = () => {}, onEnd = () => {}}) {
  const doc = surface.ownerDocument, win = doc?.defaultView;
  const pointers = new Map(), controller = new (win?.AbortController || AbortController)();
  const listen = (type, handler, options) => surface.addEventListener(type, handler,
    {...options, signal:controller.signal});
  let baseline = null, moved = false, needsCapture = false, suppressClick = false, suppressTimer = 0;
  const clearSuppress = () => {
    suppressClick = false;
    if (suppressTimer) {
      (win?.clearTimeout || clearTimeout)(suppressTimer);
      suppressTimer = 0;
    }
  };
  const armSuppress = () => {
    clearSuppress();
    suppressClick = true;
    suppressTimer = (win?.setTimeout || setTimeout)(() => {
      suppressTimer = 0;
      suppressClick = false;
    }, 0);
  };
  const client = event => ({x:event.clientX, y:event.clientY});
  const measure = () => {
    const [a, b] = pointers.values();
    if (!b) return {center:a, distance:0};
    return {center:{x:(a.x+b.x)/2, y:(a.y+b.y)/2}, distance:Math.hypot(a.x-b.x,a.y-b.y)};
  };
  function markMoving() {
    if (moved) return;
    moved = true;
    onMove();
  }
  function capture() {
    // A confirmed capture lasts until release or lostpointercapture.
    // Recheck a new finger and retry transient or unverifiable captures.
    if (!needsCapture) return;
    needsCapture = false;
    for (const id of pointers.keys()) {
      try {
        if (surface.hasPointerCapture?.(id)) continue;
        surface.setPointerCapture?.(id);
        if (!surface.hasPointerCapture?.(id)) needsCapture = true;
      } catch { needsCapture = true; }
    }
  }
  function rebase() {
    const measureNow = measure();
    baseline = {...measureNow, anchor:point(measureNow.center), camera:camera.state};
  }
  listen('pointerdown', event => {
    // An uncaptured press whose release was swallowed by an overlay must never
    // permanently block subsequent non-touch drags on the canvas.
    if (pointers.size && (event.pointerType !== 'touch' || pointers.has(event.pointerId))) reset();
    if (!pointers.size) clearSuppress();
    if (event.defaultPrevented || !accept(event) || pointers.size >= 2 || blocked(event) ||
        (pointers.size && event.pointerType !== 'touch')) return;
    if (!pointers.size) {
      moved = false;
      clearSuppress();
      camera.cancel();
      onStart(event);
    }
    pointers.set(event.pointerId, client(event));
    needsCapture = true;
    rebase();
    if (pointers.size === 2) {
      markMoving();
      capture();
    }
  });
  listen('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    // A native menu or another window may consume pointerup. Pure hover
    // after that must neither take capture nor move the world under a click.
    if ((event.pointerType === 'mouse' || event.pointerType === 'pen') && event.buttons === 0) {
      reset();
      return;
    }
    if (previous.x === event.clientX && previous.y === event.clientY) return;
    const current = client(event);
    pointers.set(event.pointerId, current);
    const pair = pointers.size === 2 ? measure() : null;
    const next = pair ? pair.center : current;
    const {center, distance, anchor, camera:from} = baseline;
    if (!moved && Math.hypot(next.x-center.x,next.y-center.y) <= 4) return;
    markMoving();
    capture();
    // The screen-space camera uses CSS pixels. Its origin cancels out in
    // a translation, so a move need not synchronously lay out the last paint.
    const target = screenPixels ? next : point(next);
    const start = screenPixels ? center : anchor;
    const pose = distance ? zoomAt(from, anchor, camera.limit(from.scale * pair.distance / distance)) : from;
    camera.set({x:pose.x+target.x-start.x, y:pose.y+target.y-start.y, scale:pose.scale});
  });
  function finish(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (pointers.size) {
      rebase();
      return;
    }
    baseline = null;
    if (moved && event.button === 0 && event.type !== 'pointercancel') armSuppress();
    else clearSuppress();
    onEnd(event, moved);
    moved = false;
  }
  listen('pointerup', finish);
  listen('pointercancel', finish);
  listen('lostpointercapture', event => {
    // Touch can implicitly capture a child on press. Its loss bubbles when
    // the surface takes over, and must not end a newly captured pinch.
    if (event.target === surface || !surface.hasPointerCapture?.(event.pointerId)) finish(event);
  });
  listen('pointerleave', event => {
    if (!surface.hasPointerCapture?.(event.pointerId)) finish(event);
  });
  listen('click', event => {
    if (!suppressClick || event.detail === 0) return;
    clearSuppress();
    event.preventDefault();
    event.stopImmediatePropagation();
  }, {capture:true});
  function reset() {
    const ids = [...pointers.keys()], wasMoving = moved;
    // Release can synchronously emit lostpointercapture in embedded views.
    // Clear ownership first so a gesture cannot finish twice.
    pointers.clear();
    baseline = null;
    moved = false;
    clearSuppress();
    for (const id of ids) {
      try { if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture?.(id); } catch {}
    }
    if (ids.length) onEnd(null,wasMoving);
  }
  win?.addEventListener?.('blur',reset,{signal:controller.signal});
  win?.addEventListener?.('pagehide',reset,{signal:controller.signal});
  doc?.addEventListener?.('visibilitychange',()=>{if(doc.hidden)reset();},{signal:controller.signal});
  doc?.addEventListener?.('workspace-view-before-change',reset,{signal:controller.signal});
  return {get active(){return pointers.size>0;},get moved() { return moved; }, reset,
    destroy() { controller.abort(); reset(); }};
}
