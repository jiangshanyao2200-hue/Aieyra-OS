// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/AGENTS.md | ring 0
// Chains: native-chat, program
// Regions: PARTNER_PAIRS; ownedPrograms; partnerFor; isPartnerOwner
// Rules: Single source of truth for program partner pairs shared by Desktop host, UI and tests.
// </AI-CHAIN>

'use strict';

const PARTNER_PAIRS = Object.freeze({
  workspace: Object.freeze({
    page: 'workspace',
    primary: 'workspace',
    secondary: 'executor',
    programs: Object.freeze(['workspace', 'executor']),
  }),
  center: Object.freeze({
    page: 'center',
    primary: 'center',
    secondary: 'center_lab',
    programs: Object.freeze(['center', 'center_lab']),
  }),
});

function normalizeProgram(program) {
  const id = String(program || '').trim();
  return id === 'hub' ? 'center' : id;
}

function partnerFor(program) {
  const id = normalizeProgram(program);
  return Object.hasOwn(PARTNER_PAIRS, id) ? PARTNER_PAIRS[id] : null;
}

function ownedPrograms(program) {
  const id = normalizeProgram(program);
  const pair = partnerFor(id);
  if (pair) return pair.programs;
  return id ? Object.freeze([id]) : Object.freeze([]);
}

function isPartnerOwner(programKind, candidateProgram) {
  const target = normalizeProgram(candidateProgram);
  if (!target) return false;
  return ownedPrograms(programKind).includes(target);
}

module.exports = {
  PARTNER_PAIRS,
  normalizeProgram,
  partnerFor,
  ownedPrograms,
  isPartnerOwner,
};
