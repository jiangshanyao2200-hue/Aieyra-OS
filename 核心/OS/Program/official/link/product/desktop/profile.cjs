'use strict';

const path = require('node:path');
const os = require('node:os');

const isUnsafePath = value => typeof value !== 'string' || !value || /[\x00-\x1f\x7f]/.test(value) || /^(?:\\\\|\/\/)/.test(value);

function profileRoot(suffix = '') {
  const root = process.env.AIEYRA_RESEARCH_LINK_PROFILE || process.env.AIEYRA_LINK_TEST_ROOT ||
    path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
      'Aieyra Link Standalone' + suffix);
  if (isUnsafePath(root) || !path.isAbsolute(root)) throw new Error('absolute_office_data_required');
  return root;
}

const rawPort = process.env.AIEYRA_RESEARCH_LINK_PROFILE
  ? String(process.env.AIEYRA_RESEARCH_LINK_PORT ?? '').trim()
  : (process.env.AIEYRA_LINK_TEST_ROOT ? '0' : '17935');
if (!/^\d+$/.test(rawPort)) throw Error('invalid_office_port');
const officePort = Number(rawPort);
if (!Number.isInteger(officePort) || officePort < 0 || officePort > 65535) throw Error('invalid_office_port');

module.exports = {profileRoot, officePort};
