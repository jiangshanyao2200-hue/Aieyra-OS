// <AI-CHAIN v1>
// Map: ../../../文档/计划/桌面-执行计划.md
// Owner: AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: net; socksFixture
// Impact: python -B scripts/code-atlas.py show AIDEBUG/fixtures/browser-socks.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';

const net = require('node:net');
const {once} = require('node:events');

async function socksFixture({username, password, host, port, localPort}) {
 const attempts = [], sockets = new Set();
 const server = net.createServer(client => {
  sockets.add(client);
  client.once('close', () => sockets.delete(client));
  client.on('error', () => client.destroy());
  let stage = 'greeting', pending = Buffer.alloc(0);
  const receive = chunk => {
   pending = Buffer.concat([pending, chunk]);
   while (true) {
    if (stage === 'greeting') {
     if (pending.length < 2 || pending.length < 2 + pending[1]) return;
     const size = 2 + pending[1];
     const accepts = pending[0] === 5 && pending.subarray(2, size).includes(2);
     pending = pending.subarray(size);
     if (!accepts) { client.end(Buffer.from([5, 255])); return; }
     client.write(Buffer.from([5, 2]));
     stage = 'auth';
    } else if (stage === 'auth') {
     if (pending.length < 2 || pending.length < 3 + pending[1]) return;
     const endUser = 2 + pending[1], endPass = endUser + 1 + pending[endUser];
     if (pending.length < endPass) return;
     const verified = pending[0] === 1 && pending.subarray(2, endUser).toString() === username &&
      pending.subarray(endUser + 1, endPass).toString() === password;
     attempts.push({verified});
     pending = pending.subarray(endPass);
     if (!verified) { client.end(Buffer.from([1, 1])); return; }
     client.write(Buffer.from([1, 0]));
     stage = 'connect';
    } else {
     if (pending.length < 5) return;
     if (pending[0] !== 5 || pending[1] !== 1 || pending[3] !== 3) {
      client.end(Buffer.from([5, 8, 0, 1, 0, 0, 0, 0, 0, 0])); return;
     }
     const endHost = 5 + pending[4];
     if (pending.length < endHost + 2) return;
     const destination = pending.subarray(5, endHost).toString();
     const destinationPort = pending.readUInt16BE(endHost);
     attempts.push({destination, port: destinationPort});
     if (destination !== host || destinationPort !== port) {
      client.end(Buffer.from([5, 2, 0, 1, 0, 0, 0, 0, 0, 0])); return;
     }
     client.removeListener('data', receive);
     client.pause();
     const upstream = net.createConnection({host:'127.0.0.1', port:localPort});
     client.once('close', () => upstream.destroy());
     upstream.on('error', () => client.destroy());
     upstream.once('connect', () => {
      client.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      if (pending.length > endHost + 2) upstream.write(pending.subarray(endHost + 2));
      client.pipe(upstream).pipe(client);
     });
     return;
    }
   }
  };
  client.on('data', receive);
 });
 server.listen(0, '127.0.0.1');
 await once(server, 'listening');
 return {
  port: server.address().port,
  attempts,
  close() {
   for (const socket of sockets) socket.destroy();
   return new Promise(resolve => server.close(resolve));
  },
 };
}

module.exports = {socksFixture};
