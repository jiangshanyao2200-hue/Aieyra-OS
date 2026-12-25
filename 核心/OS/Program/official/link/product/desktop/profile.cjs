'use strict';

const path = require('node:path');
const os = require('node:os');

function profileRoot(suffix = '') {
  const root = process.env.AIEYRA_RESEARCH_LINK_PROFILE || process.env.AIEYRA_LINK_TEST_ROOT ||
    path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
      'Aieyra Link Standalone' + suffix);
  if (!path.isAbsolute(root)) throw new Error('absolute_office_data_required');
  return root;
}

const officePort = process.env.AIEYRA_RESEARCH_LINK_PROFILE ? Number(process.env.AIEYRA_RESEARCH_LINK_PORT) :
  process.env.AIEYRA_LINK_TEST_ROOT ? 0 : 17935;
if (!Number.isInteger(officePort) || officePort < 0 || officePort > 65535) throw Error('invalid_office_port');

module.exports = {profileRoot, officePort};
