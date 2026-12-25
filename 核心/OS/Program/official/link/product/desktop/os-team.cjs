'use strict';

const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const os = require('node:os');
const {createHash} = require('node:crypto');

const osRoot = path.resolve(__dirname, '../../../../..');
const maxBytes = 256 * 1024;

function offlineSeats() {
  const catalog = JSON.parse(fs.readFileSync(path.join(osRoot,'Agent/program/catalog.json'),'utf8'));
  const mother = JSON.parse(fs.readFileSync(path.join(osRoot,'Agent/official/Eyra/definition.json'),'utf8'));
  return [{id:'core', name:mother.name, duty:'母体'}, ...catalog].map(({id,name,duty}) =>
    ({id, name, label:duty, source:'workspace.snapshot', bound:false, sessionBound:false, online:false, state:'offline'}));
}

// The pipe has exactly one operation: read the public canvas. Bind it to this
// installation and profile. No request payload, transcripts or disk snapshots.
function address(dataRoot) {
  const key = [path.resolve(dataRoot),osRoot].map(p=>process.platform==='win32'?p.toLowerCase():p);
  const id = createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0,32);
  const name = 'aieyra-link-team-' + id;
  return process.platform === 'win32' ? '\\\\.\\pipe\\' + name : path.join(os.tmpdir(),name+'.sock');
}

function publish(dataRoot, snapshot) {
  const server = net.createServer(async socket => {
    socket.on('error', () => socket.destroy());
    socket.setTimeout(1500, () => socket.destroy());
    try {
      const body = JSON.stringify(await snapshot());
      if (Buffer.byteLength(body) > maxBytes) return socket.destroy();
      socket.end(body);
    } catch { socket.destroy(); }
  });
  server.maxConnections = 4;
  server.on('error', error => console.error('link_team:',error.code));
  server.listen(address(dataRoot));
  server.unref();
  return server;
}

function read(dataRoot, fallback) {
  return new Promise(resolve => {
    const socket = net.connect(address(dataRoot));
    const timer = setTimeout(()=>socket.destroy(),1200);
    const chunks = [];
    socket.on('error',()=>socket.destroy());
    socket.on('data',chunk=>{
      if (socket.bytesRead > maxBytes) socket.destroy();
      else chunks.push(chunk);
    });
    socket.on('close',()=>{
      clearTimeout(timer);
      if (!socket.readableEnded || socket.bytesRead > maxBytes) return resolve(fallback);
      try {
        const rows = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!Array.isArray(rows)) return resolve(fallback);
        const ids = new Set();
        for (const row of rows) {
          if (!row || !row.id || typeof row.id!=='string' || ids.has(row.id) ||
              typeof row.state!=='string' || !['workspace.snapshot','internal_link'].includes(row.source))
            return resolve(fallback);
          ids.add(row.id);
        }
        // A partial snapshot must never make the other default desks disappear.
        if (fallback.every(seat=>rows.some(row=>row.id===seat.id && row.source==='workspace.snapshot')))
          return resolve(rows);
      } catch { /* Closed, oversized or invalid replies cannot preserve a live state. */ }
      resolve(fallback);
    });
  });
}

module.exports = {offlineSeats, publish, read};
