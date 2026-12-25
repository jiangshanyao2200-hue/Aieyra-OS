// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: shapes; busyStates; statusLabels; mountProgramIcon; paintProgramStatus
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/program-icons.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {syncAttribute} from './interaction.mjs';
import {agentStateLabel} from './work-selection.mjs';

export const programIconShapes = Object.freeze({
  home: '<path d="m3 11 9-8 9 8M5 9v12h5v-7h4v7h5V9"/>',
  center: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  hub: '<rect x="8" y="2.5" width="8" height="5" rx="1"/><path d="M12 7.5V12m-7 4v-4h14v4"/><rect x="1.5" y="16" width="7" height="5" rx="1"/><rect x="15.5" y="16" width="7" height="5" rx="1"/>',
  coding: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m8 10 2.5 2L8 14M13 15h3"/>',
  // A circle needs a little more height to match the adjacent square marks.
  browser: '<circle cx="12" cy="12" r="10.1"/><path d="m17 7-3 7-7 3 3-7z"/><path d="m17 7-3 7-4-4z" fill="currentColor" stroke="none"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  link: '<path d="m9 15 6-6M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  environment: '<path d="m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5m-9 5v10M7.5 4.5l9 5V13"/>',
  library: '<path d="M3 4h4v16H3zm7 0h3v16h-3zm5 1 3.5-1 3.5 15-3.5 1zM3 9h4m3 7h3"/>',
  servers: '<rect x="4" y="4" width="16" height="6.5" rx="2"/><rect x="4" y="13.5" width="16" height="6.5" rx="2"/><path d="M8 7.2h.01M8 16.8h.01"/>',
  operations: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 16v-3m5 3V8m5 8v-6"/>',
  code: '<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
  workspace: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 3v18M8 9h13"/>',
  together: '<path d="m6 17.4 6-11.4 6 11.4M8.4 13.2h7.2"/><circle cx="17.4" cy="6.6" r="1.2" fill="currentColor" stroke="none"/>',
  contacts: '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20c.2-6.2 12.8-6.2 13 0M15.5 4.5a3.6 3.6 0 0 1 0 7M18 15.4c2.1.7 3.3 2.2 3.5 4.6"/>',
});

const busyStates = new Set(['queued', 'running', 'cancelling']);

export function mountProgramIcon(target, program) {
  // 软件更新沿用 Windows 程序图标中既有的中枢图形。
  const shape = program === 'updates' ? 'center' : program;
  if (!target?.ownerDocument || !Object.hasOwn(programIconShapes, shape)) return false;
  if (target.dataset.programIcon === program) return true;

  const icon = target.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  if (shape === 'center' || shape === 'hub') {
    icon.setAttribute('stroke-width', '1.7');
    icon.setAttribute('stroke-linecap', 'round');
    icon.setAttribute('stroke-linejoin', 'round');
  }
  icon.innerHTML = programIconShapes[shape];
  target.querySelector(':scope > svg')?.remove();
  target.prepend(icon);
  target.dataset.programIcon = program;
  return true;
}

export function paintProgramStatus(target, contact, session) {
  if (!target) return;
  if (!contact) {
    if (!target.hasAttribute('data-agent-state')) return;
    delete target.dataset.agentState;
    delete target.dataset.agentWorking;
    target.removeAttribute('aria-description');
    return;
  }

  const state = session?.state || 'idle';
  const drawing = contact.program_activity?.active === true;
  syncAttribute(target,'data-agent-state', drawing && !busyStates.has(state) ? 'running' : state);
  syncAttribute(target,'data-agent-working', drawing || busyStates.has(state));
  syncAttribute(target,'aria-description', contact.name + '，' + (drawing ? '绘图中' : agentStateLabel(session?state:'unopened')));
}
