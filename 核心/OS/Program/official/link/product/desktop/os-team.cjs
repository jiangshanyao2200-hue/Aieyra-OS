'use strict';

const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const os = require('node:os');
const {createHash} = require('node:crypto');

const osRoot = path.resolve(__dirname, '../../../../..');
const maxBytes = 256 * 1024;

function offlineSeats() {
  // Use the same active roster as Core. A retired module must not turn a
  // complete live snapshot into a seemingly disconnected team.
  const edition = require(path.join(osRoot,'Client/Desktop/host/edition.cjs')).readRuntimeEdition();
  const catalog = JSON.parse(fs.readFileSync(path.join(osRoot,'Agent/program/catalog.json'),'utf8'))
    .filter(row=>edition.can('program-agent.'+row.id) || !row.module || edition.hasModule(row.module));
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
  const endpoint = address(dataRoot);
  if (process.platform !== 'win32' && fs.lstatSync(endpoint, {throwIfNoEntry:false})?.isSocket()) {
    fs.unlinkSync(endpoint);
  }
  const server = net.createServer(async socket => {
    socket.on('error', () => socket.destroy());
    socket.setTimeout(1500, () => socket.destroy());
    try {
      const body = JSON.stringify(await snapshot());
      if (Buffer.byteLength(body, 'utf8') > maxBytes) return socket.destroy();
      socket.end(body);
    } catch { socket.destroy(); }
  });
  server.maxConnections = 4;
  server.on('error', error => console.error('link_team:',error.code));
  server.on('listening', () => {
    if (process.platform !== 'win32') {
      try { fs.chmodSync(endpoint, 0o600); } catch {}
    }
  });
  server.listen(endpoint);
  server.unref();
  return server;
}

function read(dataRoot, fallback) {
  return new Promise(resolve => {
    const socket = net.connect(address(dataRoot));
    const timer = setTimeout(()=>socket.destroy(),1200);
    const chunks = [];
    let totalBytes = 0;
    let oversized = false;
    socket.on('error',()=>socket.destroy());
    socket.on('data',chunk=>{
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        oversized = true;
        socket.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    socket.on('close',()=>{
      clearTimeout(timer);
      if (oversized || !socket.readableEnded || totalBytes > maxBytes) return resolve(fallback);
      try {
        const rows = JSON.parse(Buffer.concat(chunks, totalBytes).toString('utf8'));
        if (!Array.isArray(rows)) return resolve(fallback);
        const ids = new Set();
        for (const row of rows) {
          if (!row || typeof row !== 'object' || Array.isArray(row) || !row.id || typeof row.id!=='string' || ids.has(row.id) ||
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
