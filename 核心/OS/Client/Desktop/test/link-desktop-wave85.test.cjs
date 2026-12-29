'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const researchOffice = require('../../../Program/official/link/product/desktop/research-office.cjs');
const profilePath = require.resolve('../../../Program/official/link/product/desktop/profile.cjs');
const runnerPath = require.resolve('../../../Program/official/link/product/desktop/office-runner.cjs');

test('Wave 85 research-office: rejects UNC/control-char test root, profile, and non-numeric port', () => {
  assert.throws(() => researchOffice.configure({AIEYRA_LINK_TEST_ROOT: '\\\\evil.invalid\\share\\link'}), /office_profile_unconfirmed/);
  assert.throws(() => researchOffice.configure({AIEYRA_LINK_TEST_ROOT: '//evil.invalid/share/link'}), /office_profile_unconfirmed/);
  assert.throws(() => researchOffice.configure({AIEYRA_LINK_TEST_ROOT: 'C:\\tmp\\bad\x00dir'}), /office_profile_unconfirmed/);
  assert.throws(() => researchOffice.configure({AIEYRA_RESEARCH_LINK_PROFILE: '\\\\evil.invalid\\share\\p', AIEYRA_RESEARCH_LINK_PORT: '0'}), /office_profile_unconfirmed/);
  assert.throws(() => researchOffice.configure({LOCALAPPDATA: '\\\\evil.invalid\\share\\local'}), /office_profile_unconfirmed/);

  // Positive counterexample: valid local absolute test root configures cleanly
  const env = {AIEYRA_LINK_TEST_ROOT: os.tmpdir()};
  researchOffice.configure(env);
  assert.equal(env.AIEYRA_RESEARCH_LINK_PROFILE, os.tmpdir());
  assert.equal(env.AIEYRA_RESEARCH_LINK_PORT, '0');
});

test('Wave 85 link profile.cjs: rejects empty/blank research port and UNC profileRoot', () => {
  // Blank AIEYRA_RESEARCH_LINK_PORT must NOT silently coerce Number("") === 0!
  assert.throws(() => {
    execFileSync(process.execPath, ['-e', `require(${JSON.stringify(profilePath)})`], {
      env: {...process.env, AIEYRA_RESEARCH_LINK_PROFILE: os.tmpdir(), AIEYRA_RESEARCH_LINK_PORT: ''},
      stdio: 'pipe',
    });
  }, /invalid_office_port/);

  assert.throws(() => {
    execFileSync(process.execPath, ['-e', `require(${JSON.stringify(profilePath)})`], {
      env: {...process.env, AIEYRA_RESEARCH_LINK_PROFILE: os.tmpdir(), AIEYRA_RESEARCH_LINK_PORT: '   '},
      stdio: 'pipe',
    });
  }, /invalid_office_port/);

  assert.throws(() => {
    execFileSync(process.execPath, ['-e', `require(${JSON.stringify(profilePath)}).profileRoot()`], {
      env: {...process.env, AIEYRA_RESEARCH_LINK_PROFILE: '\\\\evil.invalid\\share\\link', AIEYRA_RESEARCH_LINK_PORT: '17936'},
      stdio: 'pipe',
    });
  }, /absolute_office_data_required/);

  // Positive counterexample: valid local root + numeric port loads cleanly
  const out = execFileSync(process.execPath, ['-e', `const p = require(${JSON.stringify(profilePath)}); console.log(JSON.stringify({root: p.profileRoot(), port: p.officePort}));`], {
    env: {...process.env, AIEYRA_RESEARCH_LINK_PROFILE: os.tmpdir(), AIEYRA_RESEARCH_LINK_PORT: '17936'},
    encoding: 'utf8',
  });
  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.root, os.tmpdir());
  assert.equal(parsed.port, 17936);
});

test('Wave 85 office-runner.cjs: rejects UNC dataRoot and empty/out-of-range port with exit code 2', () => {
  for (const args of [
    ['\\\\evil.invalid\\share\\data', '17936', '0'],
    [os.tmpdir(), '', '0'],
    [os.tmpdir(), '70000', '0'],
    [os.tmpdir(), 'abc', '0'],
  ]) {
    let exitCode = 0;
    try {
      execFileSync(process.execPath, [runnerPath, ...args], {stdio: 'pipe'});
    } catch (err) {
      exitCode = err.status;
    }
    assert.equal(exitCode, 2, `expected exit code 2 for args ${JSON.stringify(args)}, got ${exitCode}`);
  }
});
