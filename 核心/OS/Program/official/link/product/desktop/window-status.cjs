'use strict';

const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');

function address(dataRoot) {
  const directory = path.resolve(dataRoot);
  const key = createHash('sha256').update(process.platform === 'win32' ? directory.toLowerCase() : directory)
    .digest('hex').slice(0, 24);
  return process.platform === 'win32' ? '\\\\.\\pipe\\aieyra-link-view-' + key :
    path.join(os.tmpdir(), 'aieyra-link-view-' + key + '.sock');
}

// Only the Electron process holding the single-instance lock serves this endpoint.
function serve(dataRoot, snapshot) {
  const endpoint = address(dataRoot);
  if (process.platform !== 'win32' && fs.lstatSync(endpoint, {throwIfNoEntry:false})?.isSocket()) {
    fs.unlinkSync(endpoint);
  }
  const server = net.createServer(async socket => {
    socket.on('error', () => socket.destroy());
    socket.setTimeout(1800, () => socket.destroy());
    try {
      const body = JSON.stringify(await snapshot());
      if (Buffer.byteLength(body, 'utf8') > 2048) {
        socket.destroy();
        return;
      }
      if (!socket.destroyed) socket.end(body);
    } catch {
      socket.destroy();
    }
  });
  server.maxConnections = 8;
  server.on('error', error => console.error('desktop_status:', error.code));
  server.listen(endpoint);
  return server;
}

function read(dataRoot, service) {
  return new Promise(resolve => {
    const socket = net.connect(address(dataRoot));
    const chunks = [];
    let totalBytes = 0;
    let oversized = false;
    let absent = false;
    socket.setTimeout(1500, () => socket.destroy());
    socket.on('error', error => {
      absent = error.code === 'ENOENT';
      socket.destroy();
    });
    socket.on('data', chunk => {
      totalBytes += chunk.length;
      if (totalBytes > 2048) {
        oversized = true;
        socket.destroy();
        return;
      }
      chunks.push(chunk);
    });
    socket.on('close', () => {
      if (absent) return resolve({state:'unconfirmed', reason:'standalone_endpoint_absent'});
      if (oversized || !socket.readableEnded) return resolve({state:'unconfirmed'});
      let view;
      try { view = JSON.parse(Buffer.concat(chunks, totalBytes).toString('utf8')); } catch { /* No responding desktop window. */ }
      if (!view || typeof view !== 'object' || Array.isArray(view) || !view.pid || !view.document_release || !view.runtime_id || !service) {
        return resolve({...(view && typeof view === 'object' && !Array.isArray(view) ? view : {}), state:'unconfirmed'});
      }
      const matches = view.shell_release === service.release && view.document_release === service.release &&
        view.runtime_id === service.runtime_id;
      resolve({...view, state:matches ? 'current' : 'mismatch'});
    });
  });
}

module.exports = {serve, read};
