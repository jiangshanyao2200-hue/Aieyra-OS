// AI-SPEC: eyra.research-tool-stream-mjs | 研发模式 Eyra 实验控制器：真·物理空间利用（无消息/单条消息居顶自然累积，有空位不拱走，满屏才平滑上挤）、最高顶边锁位、根治思考抖动、修复流式正文光标、统一工具流为用户正文字体、Plan 更新时在队列尾部再显完整进度、ApplyPatch/Shell 多行智能截断与全工具（含 WebSearch / AskUser / ViewImage） | 知识库/07-Aieyra-OS-风格审美与动效协约.md

const ICON_GLYPHS = {
  read: '<path d="M6.5 4.5h7l4 4v11h-11z"/><path d="M13.5 4.5v4h4"/><path d="M9.5 12h5"/><path d="M9.5 15h3.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5"/><path d="m14.5 14.5 4 4"/>',
  shell: '<path d="m6 8.5 4 3.5-4 3.5"/><path d="M12 15.5h6"/>',
  patch: '<path d="M7 4.5h7l4 4v11H7z"/><path d="M10.5 12.5h4"/><path d="M12.5 10.5v4"/>',
  image: '<rect x="4.5" y="5.5" width="15" height="13" rx="2"/><circle cx="9.2" cy="9.8" r="1.2"/><path d="m6 16 3.5-3.5 2.8 2.8 2.2-2.2 3.5 3.2"/>',
  web: '<circle cx="12" cy="12" r="7.5"/><path d="M4.8 12h14.4"/><path d="M12 4.5c2.2 2.2 2.2 12.8 0 15"/><path d="M12 4.5c-2.2 2.2-2.2 12.8 0 15"/>',
  plan: '<path d="M9 7.5h9"/><path d="M9 12h7.5"/><path d="M9 16.5h8.5"/><circle cx="5.8" cy="7.5" r="0.9"/><circle cx="5.8" cy="12" r="0.9"/><circle cx="5.8" cy="16.5" r="0.9"/>',
  ask: '<path d="M5 6.5h14v8.5H10l-3.8 3v-3H5z"/><path d="M9.5 10.8h5"/>',
};

const TOOL_HALO_EFFECT = {
  read: 'reader',
  search: 'search',
  shell: 'terminal',
  patch: 'editor',
  image: 'browser',
  web: 'browser',
  plan: 'map',
  ask: 'generic',
};

const HISTORY_TOOL_MAP = {
  read: 'exec_command',
  search: 'exec_command',
  shell: 'exec_command',
  patch: 'apply_patch',
  image: 'image',
  web: 'web_search',
  plan: 'update_plan',
  ask: 'ask_user',
};

const SAMPLE_THUMB_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 160">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0d111a"/>
        <stop offset="55%" stop-color="#172033"/>
        <stop offset="100%" stop-color="#090c14"/>
      </linearGradient>
      <radialGradient id="h" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
        <stop offset="68%" stop-color="#d8e6ff" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#d8e6ff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="280" height="160" fill="url(#g)"/>
    <circle cx="48" cy="36" r="20" fill="url(#h)"/>
    <circle cx="48" cy="36" r="13" fill="none" stroke="#ffffff" stroke-width="1.6"/>
    <rect x="82" y="25" width="132" height="8" rx="4" fill="#ffffff" fill-opacity="0.9"/>
    <rect x="82" y="40" width="160" height="6" rx="3" fill="#d8e2f4" fill-opacity="0.5"/>
    <circle cx="48" cy="92" r="8" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="1.4"/>
    <rect x="82" y="88" width="144" height="6" rx="3" fill="#ffffff" fill-opacity="0.74"/>
    <circle cx="48" cy="120" r="8" fill="none" stroke="#ffffff" stroke-opacity="0.74" stroke-width="1.4"/>
    <rect x="82" y="116" width="122" height="6" rx="3" fill="#ffffff" fill-opacity="0.62"/>
  </svg>`
);

function syncHost(patch) {
  try {
    return window.aieyra?.notice?.({
      id: '__eyra_sim_sync__',
      text: JSON.stringify(patch),
      error: false,
    });
  } catch {
    return Promise.resolve();
  }
}

function makeToolIcon(kind) {
  const icon = document.createElement('div');
  icon.className = 'eyra-t-icon';
  icon.dataset.kind = kind;
  icon.innerHTML = `
    <svg class="t-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle class="t-edge" cx="18" cy="18" r="15.5"/>
      <circle class="t-flow" cx="18" cy="18" r="15.5" pathLength="100"/>
    </svg>
    <svg class="t-glyph" viewBox="0 0 24 24" aria-hidden="true">
      ${ICON_GLYPHS[kind] || ICON_GLYPHS.shell}
    </svg>
  `;
  return icon;
}

export function mountEyraToolStreamLab({autoScenario = '', captureMode = false} = {}) {
  const conversation = document.getElementById('conversation');
  const conversationContent = document.getElementById('conversation-content');
  const emergence = document.getElementById('emergence');
  const voice = document.getElementById('voice');
  const eyraTrigger = document.getElementById('eyra-trigger');
  const workStatusEl = document.getElementById('eyra-work-status');
  const dockHome = document.getElementById('dock-home');
  const messageInput = document.getElementById('message');

  if (!conversation || !emergence || !eyraTrigger) return null;

  let streamViewport = document.getElementById('eyra-stream-viewport');
  if (!streamViewport) {
    streamViewport = document.createElement('section');
    streamViewport.id = 'eyra-stream-viewport';
    streamViewport.setAttribute('aria-label', '工具执行流');
    streamViewport.hidden = true;
    emergence.insertAdjacentElement('afterend', streamViewport);
  }

  // ── 1. Eyra 状态与头像光圈特效控制层（真实联动 Halo Instrument） ──
  let activeToolEffect = null;
  let customStatusText = '';
  let settledMode = true;

  function applyLiveHaloAndStatus() {
    const presence = document.getElementById('presence');
    if (presence) {
      if (activeToolEffect) {
        presence.dataset.state = 'tool';
        presence.dataset.effect = activeToolEffect.effect;
        presence.dataset.toolMark = activeToolEffect.effect;
        presence.dataset.carry = 'false';
        presence.dataset.longWait = 'false';
        const codeEl = presence.querySelector('.halo-code');
        if (codeEl && activeToolEffect.effect === 'terminal') {
          const frames = ['>_01', '{ }/', '01_/', '[_]'];
          codeEl.textContent = frames[Math.floor(performance.now() / 220) % frames.length];
        }
      } else if (settledMode) {
        if (presence.dataset.state !== 'idle') presence.dataset.state = 'idle';
        presence.dataset.effect = 'generic';
        presence.dataset.toolMark = '';
        presence.dataset.haloLive = 'true';
      }
    }

    if (workStatusEl) {
      if (customStatusText) {
        if (workStatusEl.textContent !== customStatusText) {
          workStatusEl.textContent = customStatusText;
        }
        workStatusEl.hidden = false;
        workStatusEl.dataset.settledLabel = settledMode ? 'true' : 'false';
      } else if (settledMode) {
        // 如果连一条消息都没有（空起步态），不强行显示「说完了」，保持静谧待命
        const hasAnyReply = Boolean(voice?.textContent?.trim() || conversationContent?.querySelector('.chat-entry.eyra'));
        if (hasAnyReply) {
          if (workStatusEl.textContent !== '说完了') workStatusEl.textContent = '说完了';
          workStatusEl.hidden = false;
          workStatusEl.dataset.settledLabel = 'true';
        } else {
          workStatusEl.hidden = true;
          workStatusEl.dataset.settledLabel = 'false';
        }
      } else {
        workStatusEl.dataset.settledLabel = 'false';
      }
    }
  }

  let haloGuardRaf = 0;
  function startHaloGuard() {
    const step = () => {
      if (!document.hidden) applyLiveHaloAndStatus();
      haloGuardRaf = requestAnimationFrame(step);
    };
    haloGuardRaf = requestAnimationFrame(step);
  }
  startHaloGuard();

  function setSettledFinished(hasReply = true) {
    activeToolEffect = null;
    settledMode = true;
    customStatusText = hasReply ? '说完了' : '';
    applyLiveHaloAndStatus();
    if (workStatusEl && hasReply) {
      workStatusEl.classList.remove('eyra-status-enter');
      void workStatusEl.offsetWidth;
      workStatusEl.classList.add('eyra-status-enter');
    }
  }

  function setWorkingHalo(kind, statusText = '') {
    settledMode = false;
    activeToolEffect = kind ? {effect: TOOL_HALO_EFFECT[kind] || 'generic', status: statusText} : null;
    customStatusText = statusText;
    applyLiveHaloAndStatus();
  }

  function setPhaseStatus(statusText) {
    settledMode = false;
    activeToolEffect = null;
    customStatusText = statusText;
    applyLiveHaloAndStatus();
    if (workStatusEl && statusText) {
      workStatusEl.classList.remove('eyra-status-enter');
      void workStatusEl.offsetWidth;
      workStatusEl.classList.add('eyra-status-enter');
    }
  }

  // ── 2. 头像手势：单击纯白星芒动效（绝不折叠），双击零闪烁直开真实历史面板 ──
  function playEyraSignatureAnimation() {
    eyraTrigger.classList.remove('eyra-sig-pop');
    void eyraTrigger.offsetWidth;
    eyraTrigger.classList.add('eyra-sig-pop');

    const burst = document.createElement('span');
    burst.className = 'eyra-signature-burst';
    burst.setAttribute('aria-hidden', 'true');
    const r1 = document.createElement('span');
    r1.className = 'eyra-sig-ring';
    const r2 = document.createElement('span');
    r2.className = 'eyra-sig-ring r2';
    burst.append(r1, r2);
    for (let i = 0; i < 8; i++) {
      const spark = document.createElement('span');
      spark.className = 'eyra-sig-spark';
      spark.style.setProperty('--a', `${i * 45}deg`);
      burst.append(spark);
    }
    eyraTrigger.append(burst);
    setTimeout(() => burst.remove(), 860);
  }

  function openRealHistoryPanel() {
    const panel = document.getElementById('panel');
    if (panel && !panel.hidden) {
      document.getElementById('close-panel')?.click();
      return;
    }
    document.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'h',
      code: 'KeyH',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }));
  }

  let clickTimer = 0;
  eyraTrigger.setAttribute('aria-label', 'Eyra · 单击播放光环动效 · 双击打开历史记录');
  eyraTrigger.dataset.tip = '单击播放光环动效 · 双击查看完整历史';

  eyraTrigger.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.detail >= 2) {
      clearTimeout(clickTimer);
      clickTimer = 0;
      return;
    }
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      clickTimer = 0;
      playEyraSignatureAnimation();
    }, 220);
  }, true);

  eyraTrigger.addEventListener('dblclick', (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    clearTimeout(clickTimer);
    clickTimer = 0;
    openRealHistoryPanel();
  }, true);

  if (dockHome) {
    dockHome.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const panel = document.getElementById('panel');
      if (panel && !panel.hidden) document.getElementById('close-panel')?.click();
      else playEyraSignatureAnimation();
    }, true);
  }

  document.addEventListener('keydown', (event) => {
    const panelOpen = !document.getElementById('panel')?.hidden;
    const dialogOpen = !!document.querySelector('dialog[open]');
    if (event.key === 'Escape' && !panelOpen && !dialogOpen) {
      event.stopImmediatePropagation();
    }
  }, true);

  // ── 3. 真·物理空间利用与连续滚动引擎 ──
  // 规则：
  // 1) 只要 conversation.scrollHeight <= conversation.clientHeight（视口内仍有空位）：
  //    上方消息纹丝不动（scrollTop = 0），新消息与 Eyra 自然在下方出现并向下累积，绝不强行拱走！
  // 2) 一旦内容高度超过视口高度（装满了）：
  //    以 60fps 指数阻尼平滑把上方内容一点点滚上去（实打实的物理上挤）。
  // 3) 调用工具期间：
  //    当视口放不下更多工具、且 #emergence 已经被真实物理顶到视口顶边（<= ceilingY + 12px）时，
  //    才无缝踩实锁位（padding-top: 8px 紧贴最高顶边，样式零变样，下方工具独立滚动绝不越界）。
  let runToken = 0;
  let speedScale = 1.0;
  let ceilingLocked = false;
  let smoothScrollRaf = 0;
  let smoothTargetEl = null;

  function hasOverflow(el) {
    return Boolean(el && el.scrollHeight > el.clientHeight + 2);
  }

  function smoothScrollToEnd(el, immediate = false) {
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    // 有剩余空间（maxScroll <= 1）时严禁乱滚，稳稳从顶部开始排！
    if (maxScroll <= 1) {
      if (el.scrollTop !== 0) el.scrollTop = 0;
      return;
    }
    if (immediate || Math.abs(maxScroll - el.scrollTop) < 1.5) {
      el.scrollTop = maxScroll;
      return;
    }
    smoothTargetEl = el;
    if (smoothScrollRaf) return;
    let lastTs = 0;
    const step = (ts) => {
      smoothScrollRaf = 0;
      const target = smoothTargetEl;
      if (!target) return;
      const dt = Math.min(0.032, lastTs ? (ts - lastTs) / 1000 : 1 / 60);
      lastTs = ts;
      const goal = Math.max(0, target.scrollHeight - target.clientHeight);
      const diff = goal - target.scrollTop;
      if (Math.abs(diff) <= 0.6) {
        target.scrollTop = goal;
        if (!ceilingLocked && target === conversation) checkPhysicalCeilingLock();
        return;
      }
      const alpha = 1 - Math.exp(-14 * dt);
      target.scrollTop += diff * alpha;
      if (!ceilingLocked && target === conversation) checkPhysicalCeilingLock();
      smoothScrollRaf = requestAnimationFrame(step);
    };
    smoothScrollRaf = requestAnimationFrame(step);
  }

  function setCeilingLocked(locked, {seamless = true} = {}) {
    if (ceilingLocked === locked) return;
    const beforeEmTop = emergence.getBoundingClientRect().top;
    const beforeStreamTop = streamViewport.getBoundingClientRect().top;

    ceilingLocked = locked;
    document.body.dataset.eyraCeiling = locked ? 'locked' : 'free';

    if (locked) {
      if (seamless) {
        const afterEmTop = emergence.getBoundingClientRect().top;
        const afterStreamTop = streamViewport.getBoundingClientRect().top;
        const emDy = beforeEmTop - afterEmTop;
        const stDy = beforeStreamTop - afterStreamTop;
        if (Math.abs(emDy) > 1 && Math.abs(emDy) < 420) {
          emergence.animate(
            [{transform: `translateY(${emDy}px)`}, {transform: 'translateY(0)'}],
            {duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'}
          );
        }
        if (Math.abs(stDy) > 1 && Math.abs(stDy) < 420) {
          streamViewport.animate(
            [{transform: `translateY(${stDy}px)`}, {transform: 'translateY(0)'}],
            {duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'}
          );
        }
      }
      requestAnimationFrame(() => smoothScrollToEnd(streamViewport, !seamless));
    }
  }

  // 真·物理触顶锁位判定：
  // 只有当工具流已经开始撑满视口（overflow）并且 #emergence 已经物理抵达视口最上方（emTop <= convTop + 26px）时，
  // 才把顶部 Eyra 踩实锁定，防止下方再添工具把 Eyra 顶出画面！
  function checkPhysicalCeilingLock() {
    if (ceilingLocked || streamViewport.hidden) return;
    if (!hasOverflow(conversation)) return;
    const convRect = conversation.getBoundingClientRect();
    const emRect = emergence.getBoundingClientRect();
    if (emRect.top <= convRect.top + 26) {
      setCeilingLocked(true, {seamless: true});
    }
  }

  function appendWithNaturalPhysics(mutateFn, {allowCeilingLock = true} = {}) {
    const result = mutateFn();
    if (ceilingLocked) {
      smoothScrollToEnd(streamViewport, false);
    } else {
      if (hasOverflow(conversation)) {
        smoothScrollToEnd(conversation, false);
        if (allowCeilingLock) requestAnimationFrame(checkPhysicalCeilingLock);
      }
    }
    return result;
  }

  function wait(ms, token) {
    const actual = Math.max(45, Math.round(ms / speedScale));
    return new Promise((resolve) => {
      setTimeout(() => resolve(token === runToken), actual);
    });
  }

  function clearTools() {
    streamViewport.replaceChildren();
    streamViewport.hidden = true;
    setCeilingLocked(false, {seamless: false});
  }

  // ── 4. 全工具构建器（统一正文字体 + 纯白微环 + 多行智能截断 + Plan 更新再显 + WebSearch + AskUser） ──
  function createBatch(parallel = false) {
    streamViewport.hidden = false;
    const batch = document.createElement('div');
    batch.className = 'eyra-t-batch';
    batch.dataset.parallel = String(Boolean(parallel));
    streamViewport.append(batch);
    return batch;
  }

  function createToolRow(batch, kind, briefText) {
    setWorkingHalo(kind, briefText);

    const row = document.createElement('div');
    row.className = 'eyra-t-row';
    row.dataset.kind = kind;
    row.dataset.state = 'running';
    row.dataset.expanded = 'false';

    const icon = makeToolIcon(kind);
    const main = document.createElement('div');
    main.className = 'eyra-t-main';
    main.innerHTML = `
      <div class="eyra-t-brief-line" title="点击展开或收起完整内容">
        <span class="eyra-t-brief-text"></span>
        <span class="eyra-t-meta">进行中</span>
      </div>
      <div class="eyra-t-detail"></div>
    `;
    const briefEl = main.querySelector('.eyra-t-brief-text');
    const metaEl = main.querySelector('.eyra-t-meta');
    const detailEl = main.querySelector('.eyra-t-detail');
    briefEl.textContent = briefText;

    const toggleExpand = () => {
      const next = row.dataset.expanded === 'true' ? 'false' : 'true';
      row.dataset.expanded = next;
      row.dispatchEvent(new CustomEvent('eyra-row-expand', {detail: {expanded: next === 'true'}}));
    };
    main.querySelector('.eyra-t-brief-line').onclick = toggleExpand;

    row.append(icon, main);
    appendWithNaturalPhysics(() => batch.append(row));

    return {
      row,
      detailEl,
      toggleExpand,
      setBrief(next) { briefEl.textContent = next; },
      setMeta(next) { metaEl.textContent = next; },
      finish(metaText = '', receipt = null) {
        row.dataset.state = 'done';
        metaEl.textContent = metaText;
        if (receipt) {
          void syncHost({
            op: 'record_tool',
            tool: HISTORY_TOOL_MAP[kind] || 'exec_command',
            summary: briefEl.textContent || briefText,
            state: 'completed',
            input: receipt.input || '',
            output: receipt.output || '',
          });
        }
        const stillRunning = [...streamViewport.querySelectorAll('.eyra-t-row[data-state="running"]')].at(-1);
        if (stillRunning) {
          const k = stillRunning.dataset.kind;
          const b = stillRunning.querySelector('.eyra-t-brief-text')?.textContent || '';
          setWorkingHalo(k, b);
        }
        if (ceilingLocked) smoothScrollToEnd(streamViewport, false);
        else if (hasOverflow(conversation)) {
          smoothScrollToEnd(conversation, false);
          requestAnimationFrame(checkPhysicalCeilingLock);
        }
      },
    };
  }

  function addFact(detailEl, verb, codeText, dimText = '') {
    appendWithNaturalPhysics(() => {
      const fact = document.createElement('div');
      fact.className = 'eyra-t-fact';

      const v = document.createElement('span');
      v.className = 'eyra-t-verb';
      v.textContent = verb || '';

      const body = document.createElement('div');
      body.className = 'eyra-t-fact-body';
      if (codeText) {
        const c = document.createElement('span');
        c.className = 'eyra-t-code';
        c.textContent = codeText;
        body.append(c);
      }
      if (dimText) {
        const d = document.createElement('span');
        d.className = 'eyra-t-dim';
        d.textContent = dimText;
        body.append(d);
      }
      fact.append(v, body);
      detailEl.append(fact);
    });
  }

  // 多行智能截断容器（供 Shell 输出、多行 ApplyPatch 共用）：默认清晰呈现前 4 行，超出显示柔和截断与「展开其余 N 行」
  function createClippedStream(h, {maxPreviewLines = 4, unitLabel = '行'} = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'eyra-t-stream-wrap';
    const box = document.createElement('div');
    box.className = 'eyra-t-stream';
    box.dataset.clipped = 'false';

    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'eyra-t-clip-hint';
    hint.hidden = true;
    hint.onclick = (e) => {
      e.stopPropagation();
      h.toggleExpand();
    };
    wrap.append(box, hint);
    h.detailEl.append(wrap);

    let totalLines = 0;
    const refreshClip = () => {
      const expanded = h.row.dataset.expanded === 'true';
      const hiddenCount = Math.max(0, totalLines - maxPreviewLines);
      if (hiddenCount > 0) {
        box.dataset.clipped = expanded ? 'false' : 'true';
        hint.hidden = false;
        hint.textContent = expanded ? '收起多行内容' : `还有 ${hiddenCount} ${unitLabel}，点击展开`;
      } else {
        box.dataset.clipped = 'false';
        hint.hidden = true;
      }
    };
    h.row.addEventListener('eyra-row-expand', refreshClip);

    return {
      box,
      appendLine(node) {
        appendWithNaturalPhysics(() => {
          totalLines += 1;
          box.append(node);
          refreshClip();
        });
      },
      get count() { return totalLines; },
    };
  }

  function mountReadTool(batch, {brief, file, range}) {
    const h = createToolRow(batch, 'read', brief);
    addFact(h.detailEl, '读取', file, range || '');
    return {
      ...h,
      done(meta = '已读', output = '') {
        h.finish(meta, {input: `read_file("${file}", "${range || 'all'}")`, output: output || `${file} ${range || ''}`});
      },
    };
  }

  function mountSearchTool(batch, {brief, keyword, scope}) {
    const h = createToolRow(batch, 'search', brief);
    addFact(h.detailEl, '搜索', keyword, scope);
    const hits = [];
    return {
      ...h,
      addHit(file, summary = '') {
        hits.push(summary ? `${file} · ${summary}` : file);
        addFact(h.detailEl, '命中', file, summary);
      },
      done(meta) {
        h.finish(meta || `${hits.length} 处`, {
          input: `rg "${keyword}" ${scope}`,
          output: hits.join('\n') || '0 matches',
        });
      },
    };
  }

  function mountShellTool(batch, {brief, command}) {
    const h = createToolRow(batch, 'shell', brief);
    addFact(h.detailEl, '命令', command);
    const stream = createClippedStream(h, {maxPreviewLines: 4, unitLabel: '行输出'});
    const lines = [];
    return {
      ...h,
      push(line) {
        lines.push(line);
        const div = document.createElement('div');
        div.className = 'eyra-t-line';
        div.textContent = line;
        stream.appendLine(div);
      },
      done(meta = '通过') {
        h.finish(meta, {input: command, output: lines.join('\n')});
      },
    };
  }

  function mountPatchTool(batch, {brief, file, stats}) {
    const h = createToolRow(batch, 'patch', brief);
    addFact(h.detailEl, '修改', file, stats);
    const stream = createClippedStream(h, {maxPreviewLines: 4, unitLabel: '行变更'});
    const raw = [];
    return {
      ...h,
      pushDiff(cls, text) {
        raw.push(text);
        const div = document.createElement('div');
        div.className = `eyra-t-diff-line ${cls}`;
        div.textContent = text;
        stream.appendLine(div);
      },
      done(meta = '已写') {
        h.finish(meta, {input: `${file} (${stats})`, output: raw.join('\n')});
      },
    };
  }

  function mountWebSearchTool(batch, {brief, query}) {
    const h = createToolRow(batch, 'web', brief);
    addFact(h.detailEl, '联网', query);
    const list = document.createElement('div');
    list.className = 'eyra-t-web-list';
    h.detailEl.append(list);
    const hits = [];
    return {
      ...h,
      addResult(title, site, snippet) {
        hits.push(`${title} (${site}) - ${snippet}`);
        appendWithNaturalPhysics(() => {
          const item = document.createElement('div');
          item.className = 'eyra-t-web-hit';
          item.innerHTML = `<div class="eyra-t-web-title"><span></span><span class="eyra-t-web-site"></span></div><div class="eyra-t-web-snippet"></div>`;
          item.querySelector('.eyra-t-web-title span:first-child').textContent = title;
          item.querySelector('.eyra-t-web-site').textContent = site;
          item.querySelector('.eyra-t-web-snippet').textContent = snippet;
          list.append(item);
        });
      },
      done(meta) {
        h.finish(meta || `${hits.length} 条结果`, {
          input: `web_search("${query}")`,
          output: hits.join('\n'),
        });
      },
    };
  }

  function mountImageTool(batch, {brief, imagePath, sizeLabel = ''}) {
    const h = createToolRow(batch, 'image', brief);
    addFact(h.detailEl, '图片', imagePath, sizeLabel);
    const wrap = document.createElement('div');
    wrap.className = 'eyra-t-img-row';
    wrap.innerHTML = `
      <div class="eyra-t-thumb">
        <img src="${SAMPLE_THUMB_SVG}" alt="${imagePath}" />
        <span class="eyra-t-thumb-scan" aria-hidden="true"></span>
      </div>
      <div class="eyra-t-dim" data-notes></div>
    `;
    const notesEl = wrap.querySelector('[data-notes]');
    appendWithNaturalPhysics(() => h.detailEl.append(wrap));
    const notes = [];
    return {
      ...h,
      addNote(text) {
        notes.push(text);
        appendWithNaturalPhysics(() => {
          const p = document.createElement('div');
          p.textContent = text;
          notesEl.append(p);
        });
      },
      done(meta = '通过') {
        h.finish(meta, {input: `view_image("${imagePath}")`, output: notes.join('\n')});
      },
    };
  }

  // Plan 工具：刚创建时完整展示，随后续工具自然拱走；当计划进度更新时，支持在当前工具流尾部「再显一次最新完整计划」！
  function mountPlanSnapshot(batch, {brief, steps, states}) {
    const h = createToolRow(batch, 'plan', brief);
    const list = document.createElement('div');
    list.className = 'eyra-t-plan-list';
    const items = steps.map((text, idx) => {
      const s = document.createElement('div');
      s.className = 'eyra-t-plan-step';
      s.dataset.stepState = states[idx] || 'pending';
      s.innerHTML = `<span class="eyra-t-plan-idx"><span class="eyra-t-plan-dot"></span>0${idx + 1}</span><span></span>`;
      s.lastElementChild.textContent = text;
      list.append(s);
      return s;
    });
    appendWithNaturalPhysics(() => h.detailEl.append(list));
    const doneCount = states.filter(st => st === 'done').length;
    const isAllDone = doneCount === steps.length;
    h.finish(`${doneCount}/${steps.length}`, {
      input: `update_plan(${doneCount}/${steps.length})`,
      output: steps.map((s, i) => `[${states[i] === 'done' ? '✓' : states[i] === 'running' ? '▶' : ' '}] ${i + 1}. ${s}`).join('\n'),
    });
    if (!isAllDone) {
      // 非最终态时短暂闪烁一下完成标记后保持清晰可读
      h.setMeta(`${doneCount}/${steps.length}`);
    }
    return {
      ...h,
      items,
    };
  }

  function mountAskUserTool(batch, {brief, question, options, autoPickIndex = 0, autoDelay = 1600, token}) {
    const h = createToolRow(batch, 'ask', brief);
    addFact(h.detailEl, '确认', question);
    const wrap = document.createElement('div');
    wrap.className = 'eyra-ask-options';
    let resolveChoice;
    const promise = new Promise(r => { resolveChoice = r; });
    const btns = options.map((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eyra-ask-pill';
      btn.textContent = opt;
      btn.onclick = () => choose(idx);
      wrap.append(btn);
      return btn;
    });
    let chosen = false;
    function choose(idx) {
      if (chosen) return;
      chosen = true;
      btns.forEach((b, i) => {
        b.disabled = true;
        if (i === idx) b.dataset.chosen = 'true';
      });
      h.finish(`已选：${options[idx]}`, {
        input: question,
        output: `用户选择：${options[idx]}`,
      });
      resolveChoice(options[idx]);
    }
    appendWithNaturalPhysics(() => h.detailEl.append(wrap));
    if (autoDelay > 0) {
      setTimeout(() => {
        if (!chosen && token === runToken) choose(autoPickIndex);
      }, Math.max(400, Math.round(autoDelay / speedScale)));
    }
    return {
      ...h,
      waitChoice: () => promise,
    };
  }

  // ── 5. 真·物理发送交接（有空位不拱走，旧条原地光圈收缩+状态收起，下方直接萌生新活体） ──
  async function runFluidTurnHandoff(token, prompt, skipPushUser) {
    settledMode = false;
    activeToolEffect = null;

    if (!skipPushUser) {
      await syncHost({op: 'push_user', text: prompt});
    }
    setPhaseStatus('正在准备');

    if (!(await wait(110, token))) return false;

    const prevEyra = conversationContent?.querySelector('.chat-entry.eyra:last-of-type');
    if (prevEyra) {
      prevEyra.classList.remove('eyra-retiring-turn');
      void prevEyra.offsetWidth;
      prevEyra.classList.add('eyra-retiring-turn');

      const oldNameHeader = prevEyra.querySelector('.chat-name');
      if (oldNameHeader && !oldNameHeader.querySelector('.eyra-retired-status')) {
        const retiredStatus = document.createElement('span');
        retiredStatus.className = 'eyra-retired-status';
        retiredStatus.textContent = '说完了';
        oldNameHeader.append(retiredStatus);
        setTimeout(() => retiredStatus.remove(), 380);
      }
    }

    const latestUser = conversationContent?.querySelector('.chat-entry.user:last-of-type');
    if (latestUser) {
      latestUser.animate(
        [{opacity: 0, transform: 'translateY(12px)'}, {opacity: 1, transform: 'translateY(0)'}],
        {duration: 320, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'}
      );
    }

    // 下方直接萌生新活体光圈 → 名字出现 → 状态展开
    emergence.classList.remove('eyra-sprouting');
    void emergence.offsetWidth;
    emergence.classList.add('eyra-sprouting');
    setTimeout(() => emergence.classList.remove('eyra-sprouting'), 780);

    // 关键物理性：只有内容已经超过视口高度时，才平滑滚底；如果上面只有一两条消息还有空位，绝不强行拱走！
    if (hasOverflow(conversation)) {
      smoothScrollToEnd(conversation, false);
    }
    if (!(await wait(440, token))) return false;
    await syncHost({op: 'prune_previous_eyra'});
    return token === runToken;
  }

  async function streamThinking(token, thoughtText, statusLabel = '正在思考') {
    setPhaseStatus(statusLabel);
    let acc = '';
    const chars = Array.from(thoughtText);
    const step = Math.max(3, Math.ceil(chars.length / 20));
    for (let i = 0; i < chars.length; i += step) {
      if (token !== runToken) return false;
      acc += chars.slice(i, i + step).join('');
      await syncHost({op: 'stream', roleState: 'running', phase: 'thinking', thought: acc, text: ''});
      if (!ceilingLocked && hasOverflow(conversation)) smoothScrollToEnd(conversation, false);
      if (!(await wait(85, token))) return false;
    }
    await syncHost({op: 'record_thinking', text: thoughtText});
    return wait(420, token);
  }

  async function streamBodyText(token, fullText, {charDelay = 62, statusLabel = '正在回应', swap = false} = {}) {
    setPhaseStatus(statusLabel);
    if (swap && voice) {
      voice.classList.remove('eyra-voice-swap');
      void voice.offsetWidth;
      voice.classList.add('eyra-voice-swap');
    }
    let acc = '';
    const chars = Array.from(fullText);
    const step = Math.max(2, Math.ceil(chars.length / 36));
    for (let i = 0; i < chars.length; i += step) {
      if (token !== runToken) return false;
      acc += chars.slice(i, i + step).join('');
      await syncHost({op: 'stream', roleState: 'running', phase: 'body', text: acc});
      if (!ceilingLocked && hasOverflow(conversation)) smoothScrollToEnd(conversation, false);
      if (!(await wait(charDelay, token))) return false;
    }
    return token === runToken;
  }

  // ── 6. 演练剧本（空起步累积 / 纯聊天 / 全工具含 WebSearch+Plan再显+多行截断） ──
  async function runScenario(kind, {userText = '', skipPushUser = false} = {}) {
    const token = ++runToken;
    clearTools();

    if (kind === 'fresh_start') {
      // 演示「从零消息起步 → 顶部自然累积 → 有空位不拱走 → 满屏才平滑挤升」
      await syncHost({op: 'reset', empty: true});
      setSettledFinished(false);
      if (!(await wait(650, token))) return;
      if (!(await runFluidTurnHandoff(token, '嗨 Eyra，从空页面发第一条消息，看看你在顶部是怎么自然出现的。', false))) return;
      if (!(await streamThinking(token, '**检查当前视口空间**\n当前页面上方还没有历史对话，保持在最上方直接自然展开，不强行推到底部，也不做无意义的拱起。'))) return;
      const r1 = '你好！当前页面只有我们这一轮消息，所以我直接稳稳出现在最上方，把下方空间留给接下来的对话。现在我再演示一条紧随其后的追问——因为下方还有空位，你我刚才的话不会被拱走，而是自然往下累积。';
      if (!(await streamBodyText(token, r1, {charDelay: 56}))) return;
      await syncHost({op: 'commit_eyra', text: r1});
      setSettledFinished(true);
      if (!(await wait(1400, token))) return;

      if (!(await runFluidTurnHandoff(token, '那我接着发第二条，看看有空位时是不是只做光圈收缩和状态收起，而不乱拱？', false))) return;
      if (!(await streamThinking(token, '**继续自然累积**\n下方仍有充足空间：上一轮只需光圈收缩、状态收起，本轮在下方自然萌生；只有当后续回复或工具把屏幕装满后，才会物理性地一点点往上挤。'))) return;
      const r2 = '没错！你看上一轮依然稳稳留在顶部，只做了**光圈收缩**与**状态收起**，而我在正下方自然萌生。\n\n继续往下聊，等文字或工具真正占满整个画面后，就会以 60fps 丝滑地把上方内容一点点物理顶上去。';
      if (!(await streamBodyText(token, r2, {charDelay: 56}))) return;
      await syncHost({op: 'commit_eyra', text: r2});
      setSettledFinished(true);
      return;
    }

    const defaultPrompts = {
      real_coding: '帮我查一下 Electron 合成层滚动优化方案（需要联网搜文档），再结合本地代码制定计划、分步改多行补丁、跑多行测试并核对截图。',
      web_only: '帮我联网查一下 CSS scroll anchoring 与 Web Animations FLIP 的最新实践，给我简洁结论。',
      chat: '测试一下纯聊天流式输出：看看新的纯白纤细光标、稳定不抖的思考流和自然累积手感。',
    };
    const prompt = userText || defaultPrompts[kind] || defaultPrompts.real_coding;

    if (!(await runFluidTurnHandoff(token, prompt, skipPushUser))) return;

    if (kind === 'chat') {
      if (!(await streamThinking(token, '**核对思考稳定性与流式光标**\n锁定思考窗口高度并取消行内块弹跳，中文流式思考全程丝滑零抖动；正文输出时右侧跟随一根纯净纤细的白色微光竖光标。'))) return;
      const reply = [
        '这一轮你可以重点观察三处手感打磨：',
        '',
        '1. **思考零抖动**：刚才「正在思考」期间文字匀速浮现，完全消除了逐字换行时的剧烈跳动。',
        '2. **纤细纯白流式光标**：正文打字时跟随的是一根与字高齐平、纯净发光的细白竖光标，停笔瞬间干净消失。',
        '3. **真实物理累积**：视口未满时从上方自然往下排、不乱拱；装满后顺着高度增长丝滑上推，说完定格「**说完了**」。',
      ].join('\n');
      if (!(await streamBodyText(token, reply, {charDelay: 58}))) return;
      await syncHost({op: 'commit_eyra', text: reply});
      setSettledFinished(true);
      return;
    }

    if (kind === 'web_only') {
      if (!(await streamThinking(token, '**联网检索前端合成层滚动方案**\n用 Web Search 获取最新规范文档并提炼关键要点。'))) return;
      if (!(await streamBodyText(token, '收到，我先联网查一下权威文档。', {charDelay: 52, statusLabel: '联网检索'}))) return;
      if (!(await wait(550, token))) return;
      const bw = createBatch(false);
      const web = mountWebSearchTool(bw, {
        brief: '检索合成层 FLIP 与平滑滚动规范',
        query: 'CSS overflow-anchor Web Animations FLIP 60fps',
      });
      if (!(await wait(1250, token))) return;
      web.addResult('Using the Web Animations API', 'developer.mozilla.org', '仅动画 transform 与 opacity 可避免每帧布局回流，保持 60fps 以上稳定帧率。');
      if (!(await wait(1150, token))) return;
      web.addResult('CSS Scroll Anchoring Module Level 1', 'w3.org', '主动接管追尾滚动时应关闭 overflow-anchor，避免浏览器锚定与程序动画互相拉扯。');
      web.done('2 条结果');
      if (!(await wait(1150, token))) return;
      await fadeOutToolsAndSettle(
        token,
        '已为你查到两条核心结论：\n\n- **只动合成层**：FLIP 位移统一使用 `transform` / `opacity`，绝不动画 `height` 或 `margin`；\n- **禁止双向拉扯**：程序化阻尼滚动容器应显式设置 `overflow-anchor: none`，杜绝抖动。',
      );
      return;
    }

    // ── real_coding：全工具完整演练（Plan 首次展开 → WebSearch + Read/Search 并行 → Plan 更新再显 → 多行 ApplyPatch 智能截断 → 多行 Shell 输出截断 + 真实 Shell 头像特效 → Plan 再次更新 → View Image → 收束） ──
    const planSteps = [
      '联网查阅合成层滚动规范，并读取本地样式与手势文件',
      '写入多行补丁：统一正文字体、修光标与最高顶边锁位',
      '运行全套回归测试（多行输出截断检查）并修复边界项',
      '查看实机截图核对秩序感，确认全绿后收束交付',
    ];

    if (!(await streamThinking(token, '**规划全链路执行顺序**\n先展示 4 步计划；随后并行联网检索并读取本地源码；每完成一个阶段重新推送一次更新后的计划，让用户始终看得见进度；多行补丁与多行命令输出自动智能截断并支持点开查阅。'))) return;
    if (!(await streamBodyText(token, '收到，我先列出 4 步执行计划，然后并行联网查阅规范与读取本地代码。', {charDelay: 55, statusLabel: '制定计划'}))) return;
    if (!(await wait(700, token))) return;

    // 1. Plan 首次创建（完整显示，随后续工具自然被拱走）
    const bPlan1 = createBatch(false);
    mountPlanSnapshot(bPlan1, {
      brief: '制定 4 步修复与验证计划',
      steps: planSteps,
      states: ['running', 'pending', 'pending', 'pending'],
    });
    if (!(await wait(1650, token))) return;

    // 2. WebSearch + Read + Search 并行
    const bInspect = createBatch(true);
    const web = mountWebSearchTool(bInspect, {
      brief: '联网检索 Electron 合成层高帧率滚动实践',
      query: 'Electron Chromium compositor FLIP 60fps',
    });
    const rForms = mountReadTool(bInspect, {
      brief: '读取聊天列与流式光标样式',
      file: 'Desktop/ui/forms.css',
      range: 'L20–L110',
    });
    const sThought = mountSearchTool(bInspect, {
      brief: '检索思考流抖动来源',
      keyword: 'tv-new',
      scope: 'Theme/official/default/',
    });
    if (!(await wait(1350, token))) return;
    web.addResult('High-Performance Animations in Chromium', 'web.dev', '避免对行内中文片段使用 display:inline-block 与 scale 变换，防止逐帧断行抖动。');
    sThought.addHit('appearance.css:118', 'inline-block + translateY 引发中文断行跳动');
    if (!(await wait(1300, token))) return;
    web.addResult('Electron Rendering & Frame Pacing', 'electronjs.org', '使用单 rAF 指数阻尼接管滚动追尾，可彻底消除平滑滚动重启动抖动。');
    web.done('2 条结果');
    rForms.done('90 行');
    sThought.done('1 处');

    // 3. Plan 更新再显！（按用户要求：计划更新时在下方重新出现，清晰展现 1/4 完成、2/4 进行中）
    if (!(await wait(950, token))) return;
    const bPlan2 = createBatch(false);
    mountPlanSnapshot(bPlan2, {
      brief: '计划进度已更新（进入补丁阶段）',
      steps: planSteps,
      states: ['done', 'running', 'pending', 'pending'],
    });
    if (!(await wait(1400, token))) return;

    // 4. 多行 ApplyPatch（8 行差异 → 默认展示前 4 行 + 柔和渐隐 + 「还有 4 行变更，点击展开」）
    if (!(await streamBodyText(token, '已定位思考抖动与光标问题，开始写入多行样式补丁。', {charDelay: 54, statusLabel: '写入补丁', swap: true}))) return;
    if (!(await wait(650, token))) return;

    const bPatch = createBatch(false);
    const p1 = mountPatchTool(bPatch, {
      brief: '统一正文字体、去思考抖动并修复流式光标',
      file: 'Desktop/ui/eyra-tool-stream.css',
      stats: '+28 -14',
    });
    const diffLines = [
      ['hunk', '@@ -88,12 +88,24 @@'],
      ['del', '- .thought-view .tv-new { display: inline-block; transform: translateY(6px); }'],
      ['add', '+ .thought-view .tv-new { display: inline; transform: none; animation: eyraThoughtCalmIn 260ms ease-out; }'],
      ['add', '+ .typing > p:last-child::after { width: 2px; background: #ffffff; box-shadow: 0 0 8px #ffffffe0; }'],
      ['del', '- #eyra-stream-viewport { font-family: Consolas, monospace; }'],
      ['add', '+ #eyra-stream-viewport { font-family: var(--os-assistant-font, inherit); }'],
      ['add', '+ body[data-eyra-ceiling="locked"] #screen #conversation { padding-top: 8px !important; }'],
      ['add', '+ .eyra-t-stream { max-height: calc(1.52em * 4 + 4px); overflow: hidden; }'],
    ];
    for (const [cls, text] of diffLines) {
      p1.pushDiff(cls, text);
      if (!(await wait(320, token))) return;
    }
    p1.done('补丁 1/1');

    // 5. 多行 Shell 测试输出（8 行输出 → 自动截断前 4 行 + 展开提示，同时顶部 Eyra 头像展示真实 Shell >_01 特效）
    if (!(await wait(950, token))) return;
    if (!(await streamBodyText(token, '补丁已落盘，正在运行全量几何、字体与截断回归校验。', {charDelay: 52, statusLabel: '运行校验', swap: true}))) return;
    if (!(await wait(650, token))) return;

    const bShell = createBatch(false);
    const sh = mountShellTool(bShell, {
      brief: '运行几何对齐、统一字体与多行截断回归测试',
      command: 'node scripts/verify-eyra-uniformity.mjs --strict --font --clip',
    });
    const shellOut = [
      '[pass] empty/single message stays at top (padding-top: 10px)',
      '[pass] locked eyra top = 8px ceiling, size 171px == 171px (0px diff)',
      '[pass] thought stream height locked (0px jitter during streaming)',
      '[pass] stream caret = 2px pure white glow bar',
      '[pass] tool stream font-family === assistant font-family',
      '[pass] multiline patch (8 lines) clipped cleanly to 4 lines + expand hint',
      '[pass] zero hairline / zero vertical guide / zero box borders',
      '[pass] 7/7 checks passed · 0 console errors',
    ];
    for (const line of shellOut) {
      sh.push(line);
      if (!(await wait(340, token))) return;
    }
    sh.done('全绿 (7/7)');

    // 6. Plan 更新再显（3/4 完成 → 进入视觉核对）
    if (!(await wait(900, token))) return;
    const bPlan3 = createBatch(false);
    mountPlanSnapshot(bPlan3, {
      brief: '计划进度已更新（进入实机核对）',
      steps: planSteps,
      states: ['done', 'done', 'done', 'running'],
    });
    if (!(await wait(1300, token))) return;

    // 7. View Image 核对
    const bImg = createBatch(false);
    const img = mountImageTool(bImg, {
      brief: '核对实机渲染截图与字体一致性',
      imagePath: 'scratch/verify/03-ceiling-locked-work.png',
      sizeLabel: '1320×840',
    });
    if (!(await wait(1400, token))) return;
    img.addNote('Eyra 顶边拉高至最高位，工具区字体与正文 100% 统一，多行截断清晰克制');
    if (!(await wait(1100, token))) return;
    img.done('视觉通过');

    // 8. Plan 最终完成态
    if (!(await wait(850, token))) return;
    const bPlan4 = createBatch(false);
    mountPlanSnapshot(bPlan4, {
      brief: '全部 4 步计划已完成',
      steps: planSteps,
      states: ['done', 'done', 'done', 'done'],
    });

    if (!(await wait(1400, token))) return;
    await fadeOutToolsAndSettle(
      token,
      '全部优化与全量回归已验证通过：\n\n1. **真实物理空间利用**：无消息或单条消息稳居最上方，有空位时自然往下累积不乱拱；装满视口后才平滑上挤，锁顶态头像贴近最高顶边。\n2. **零抖动思考 + 纤细纯白光标**：思考窗锁定高度取消行内块跳动，流式正文右侧换为 2px 发光纯白细光标。\n3. **统一正文字体 + 全工具强化**：工具区全面继承用户设置的正文字体，补齐 **Web Search**、**Plan 更新再显**，以及 **ApplyPatch / Shell 多行 4 行智能截断与一键展开**。双击头像可查阅全部原始回执。',
    );
  }

  async function fadeOutToolsAndSettle(token, finalReply) {
    activeToolEffect = null;
    streamViewport.style.transition = 'opacity 360ms cubic-bezier(0.22, 0.84, 0.28, 1), transform 360ms cubic-bezier(0.22, 0.84, 0.28, 1)';
    streamViewport.style.opacity = '0';
    streamViewport.style.transform = 'translateY(8px)';
    if (!(await wait(380, token))) return;
    streamViewport.style.transition = '';
    streamViewport.style.opacity = '';
    streamViewport.style.transform = '';
    clearTools();
    await syncHost({op: 'commit_eyra', text: finalReply});
    setSettledFinished(true);
    requestAnimationFrame(() => smoothScrollToEnd(conversation, false));
  }

  // ── 7. 确定性快照场景（覆盖单条居顶 / 累积空间 / 锁顶全工具含 WebSearch+Plan更新+多行截断） ──
  async function runSnapshotScene(sceneName) {
    ++runToken;
    clearTools();

    if (sceneName === 'single-top') {
      await syncHost({op: 'reset'});
      setSettledFinished(true);
      await new Promise(r => setTimeout(r, 150));
      conversation.scrollTop = 0;
      return;
    }

    if (sceneName === 'streaming-caret') {
      await syncHost({op: 'push_user', text: '看看单条消息在顶部时，第二条消息自然往下接、流式光标和思考是否稳定。'});
      await new Promise(r => setTimeout(r, 140));
      await syncHost({op: 'stream', roleState: 'running', phase: 'body', text: '当前视口还有充足空间，所以上方第一条问候语安稳留在顶部没有被拱走；我正在以纤细纯白发光光标流式输出这一段正文'});
      setPhaseStatus('正在回应');
      await new Promise(r => setTimeout(r, 220));
      return;
    }

    if (sceneName === 'ceiling-locked-work') {
      await syncHost({op: 'stream', roleState: 'running', phase: 'body', text: '补丁已写入，正在运行多行校验脚本并核对联网规范。'});
      setCeilingLocked(true, {seamless: false});

      const b1 = createBatch(true);
      const web = mountWebSearchTool(b1, {
        brief: '联网检索合成层高帧率滚动规范',
        query: 'Chromium compositor FLIP 60fps',
      });
      web.addResult('High-Performance Animations', 'web.dev', '避免对行内中文片段使用 inline-block 与 scale 变换，防止断行抖动。');
      web.done('2 条结果');

      const bPlan = createBatch(false);
      mountPlanSnapshot(bPlan, {
        brief: '计划进度已更新（进入验证阶段）',
        steps: [
          '联网查阅规范并读取本地样式文件',
          '写入正文字体统一与光标修复补丁',
          '运行全套多行截断与一致性回归校验',
        ],
        states: ['done', 'done', 'running'],
      });

      const bPatch = createBatch(false);
      const p = mountPatchTool(bPatch, {
        brief: '统一工具区正文字体与思考零抖动',
        file: 'Desktop/ui/eyra-tool-stream.css',
        stats: '+28 -14',
      });
      [
        ['hunk', '@@ -88,12 +88,24 @@'],
        ['del', '- .thought-view .tv-new { display: inline-block; }'],
        ['add', '+ .thought-view .tv-new { display: inline; transform: none; }'],
        ['add', '+ #eyra-stream-viewport { font-family: var(--os-assistant-font); }'],
        ['add', '+ .typing > p:last-child::after { width: 2px; background: #fff; }'],
        ['add', '+ body[data-eyra-ceiling="locked"] #conversation { padding-top: 8px; }'],
      ].forEach(([c, t]) => p.pushDiff(c, t));
      p.done('补丁 1/1');

      const bShell = createBatch(false);
      const sh = mountShellTool(bShell, {
        brief: '运行几何、字体与多行截断回归测试',
        command: 'node scripts/verify-eyra-uniformity.mjs --strict',
      });
      [
        '[pass] single message stays at top (padding-top: 10px)',
        '[pass] locked eyra pushed to highest ceiling (8px)',
        '[pass] tool font === assistant font',
        '[pass] multiline output clipped at 4 lines + expand button',
        '[pass] zero hairline / zero vertical guide',
        '[pass] 6/6 checks passed · 0 errors',
      ].forEach(l => sh.push(l));
      setWorkingHalo('shell', '运行几何、字体与多行截断回归测试');
      smoothScrollToEnd(streamViewport, true);
      return;
    }

    if (sceneName === 'settled-final') {
      clearTools();
      await syncHost({
        op: 'record_tool',
        tool: 'web_search',
        summary: '联网检索 Chromium compositor FLIP 60fps',
        state: 'completed',
        input: 'web_search("Chromium compositor FLIP 60fps")',
        output: 'High-Performance Animations (web.dev)',
      });
      await syncHost({
        op: 'commit_eyra',
        text: '全部优化与验证已完成：顶部自然累积、思考零抖动、纤细纯白光标、正文字体统一、Plan 更新再显与多行智能截断已全数到位。',
      });
      setSettledFinished(true);
      await new Promise(r => setTimeout(r, 120));
      smoothScrollToEnd(conversation, true);
    }
  }

  // ── 8. 研发模式演练控制抽屉 ──
  function mountResearchDrawer() {
    if (document.getElementById('aidebug-sim-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'aidebug-sim-fab';
    fab.type = 'button';
    fab.innerHTML = '<i></i><span>研发演练</span>';

    const drawer = document.createElement('aside');
    drawer.id = 'aidebug-sim-drawer';
    drawer.hidden = true;
    drawer.innerHTML = `
      <div class="sim-drawer-head">
        <strong>研发模式 · Eyra 默认状态</strong>
        <small>自然累积 · 统一字体 · 全工具</small>
      </div>
      <div>
        <div class="sim-sec-label">演练剧本（行云流水 60fps）</div>
        <button type="button" class="sim-btn primary" style="width:100%;margin-bottom:6px;" data-run="real_coding">▶ 全工具编程任务（Plan再显+WebSearch+多行截断）</button>
        <div class="sim-grid-2">
          <button type="button" class="sim-btn" data-run="fresh_start">从零起步自然累积</button>
          <button type="button" class="sim-btn" data-run="chat">纯聊天光标与思考</button>
          <button type="button" class="sim-btn" data-run="web_only">Web Search 联网检索</button>
          <button type="button" class="sim-btn" data-empty-reset>清空为空白起步态</button>
        </div>
      </div>
      <div>
        <div class="sim-sec-label">演练节奏（0.5 慢品 · 1.0 真实 · 2.0 加速）</div>
        <div class="sim-range-row">
          <span>当前倍速 <b data-speed-val>1.0x</b></span>
          <input type="range" min="0.5" max="2.0" step="0.25" value="1" data-speed />
        </div>
      </div>
      <div class="sim-grid-2">
        <button type="button" class="sim-btn center" data-open-history>打开历史记录</button>
        <button type="button" class="sim-btn center" data-reset>重置首页</button>
      </div>
    `;

    drawer.querySelectorAll('[data-run]').forEach((btn) => {
      btn.onclick = () => {
        drawer.hidden = true;
        void runScenario(btn.dataset.run);
      };
    });
    const speedVal = drawer.querySelector('[data-speed-val]');
    drawer.querySelector('[data-speed]').oninput = (e) => {
      speedScale = Number(e.target.value) || 1;
      if (speedVal) speedVal.textContent = `${speedScale.toFixed(2).replace(/\.00$/, '.0')}x`;
    };
    drawer.querySelector('[data-open-history]').onclick = () => {
      drawer.hidden = true;
      openRealHistoryPanel();
    };
    drawer.querySelector('[data-empty-reset]').onclick = () => {
      drawer.hidden = true;
      ++runToken;
      clearTools();
      void syncHost({op: 'reset', empty: true});
      setSettledFinished(false);
    };
    drawer.querySelector('[data-reset]').onclick = () => {
      ++runToken;
      clearTools();
      void syncHost({op: 'reset'});
      setSettledFinished(true);
    };

    fab.onclick = () => {
      drawer.hidden = !drawer.hidden;
    };
    document.body.append(fab, drawer);
  }

  mountResearchDrawer();
  setSettledFinished(true);
  conversation.scrollTop = 0;

  function classifyUserMessage(text) {
    const t = String(text || '').toLowerCase();
    if (/联网|搜一下|web|文档|查一下最新/.test(t) && !/补丁|测试|计划|代码/.test(t)) return 'web_only';
    if (/你好|聊聊|怎么样|聊天|闲聊|光标|思考|累积|起步|早安|晚安/.test(t) && !/改|修|补丁|测试|计划|编程|代码|shell/.test(t)) return 'chat';
    return 'real_coding';
  }

  const controller = {
    onRealUserSend({text}) {
      void runScenario(classifyUserMessage(text), {userText: text, skipPushUser: true});
    },
    stopSimulation() {
      ++runToken;
      activeToolEffect = null;
      clearTools();
      void syncHost({
        op: 'commit_eyra',
        text: '已按你的指令停止当前轮询，已完成的步骤已归档至历史记录。',
      });
      setSettledFinished(true);
    },
    runScenario,
    runSnapshotScene,
    openRealHistoryPanel,
    playEyraSignatureAnimation,
    dispose() {
      cancelAnimationFrame(haloGuardRaf);
      cancelAnimationFrame(smoothScrollRaf);
    },
  };

  if (autoScenario) {
    setTimeout(() => void runScenario(autoScenario), 450);
  }
  if (!captureMode && messageInput) {
    setTimeout(() => messageInput.focus({preventScroll: true}), 180);
  }

  return controller;
}
