'use strict';

const research = require('./research-office.cjs');

async function control() {
  research.configure();
  const office = require('./office-process.cjs');
  const {profileRoot, officePort} = require('./profile.cjs');
  const action = process.argv[2];
  const dataRoot = profileRoot();
  const expectedRuntime = process.argv[3] || undefined;
  const service = await office.health(dataRoot);
  if (service) research.confirm(service, officePort);
  if (action === 'status') {
    const desktop = await require('./window-status.cjs').read(dataRoot, service);
    return {...(service || {state:'offline'}), desktop};
  }
  if (expectedRuntime && service?.runtime_id !== expectedRuntime) throw Error('office_instance_changed');
  if (action === 'stop') {
    if (service) await office.stop(dataRoot, service.runtime_id);
    else if (await office.readRecord(require('node:path').join(dataRoot,'runtime','office.json')))
      throw Error('office_starting_retry');
    return {state:'stopped'};
  }
  if (action === 'start' || action === 'restart') {
    const electron = await research.runtime(officePort);
    const next = action === 'restart' && service
      ? await office.restart(electron, dataRoot, officePort, service.runtime_id)
      : await office.start(electron, dataRoot, officePort);
    return research.confirm(next, officePort);
  }
  throw new Error('office_action_required_start_stop_restart_status');
}

control().then(value => console.log(JSON.stringify(value)), error => {
  console.error(JSON.stringify({ error: error.message }));
  process.exitCode = 1;
});
