import { createRooms } from './rooms.js';
import { createRanked } from './ranked.js';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { BUILD, PATH, TICK_RATE, VERSION, validate } from './protocol.js';

const host = '127.0.0.1';
const localOrigins = new Set([8080, 8081].flatMap(port =>
  ['localhost', host].map(name => 'http://' + name + ':' + port)));

export function deliver(ws, type, fields) {
  if (ws.readyState !== WebSocket.OPEN) return;
  // Check the hard ceiling even when snapshots are the only outgoing messages.
  const queued = ws.bufferedAmount;
  if (queued > 16384) return ws.terminate();
  if (type === 'snapshot' && queued > 8192) return;
  ws.send(JSON.stringify({ v: VERSION, type, ...fields }));
  if (type === 'left' && fields.reason === 'REPLACED') ws.close(1000, 'REPLACED');
}

export function createService({ helloMs = 5000, capacity = 64, graceMs = 15000, heartbeatMs = 15000,
  bindHost = host, origins = localOrigins, ranked = false, ledgerPath, serveGame, checkOrigin, requireOrigin = false,
  healthCors = false } = {}) {
  const allowedOrigins = new Set(origins);
  const started = performance.now();
  const now = () => performance.now() - started;
  const tick = ms => Math.floor(ms * TICK_RATE / 1000);
  let draining = false;
  const sockets = new WebSocketServer({
    noServer: true, maxPayload: 4096, perMessageDeflate: false
  });
  const server = createServer({ headersTimeout: 5000, requestTimeout: 10000 }, (req, res) => {
    if (serveGame) return serveGame(req, res);
    if (req.method !== 'GET' || req.url !== '/health') return res.writeHead(404).end();
    if (healthCors) {
      res.setHeader('Vary', 'Origin');
      if (allowedOrigins.has(req.headers.origin)) res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    }
    res.writeHead(draining ? 503 : 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ status: draining ? 'draining' : 'ok', v: VERSION, build: BUILD,
      tickRate: TICK_RATE, serverTick: tick(now()), connections: sockets.clients.size }));
  });

  server.on('upgrade', (req, socket, head) => {
    const reject = status => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if (req.url !== PATH) return reject('404 Not Found');
    // Non-browser loopback probes have no Origin. Browser origins are explicit.
    if (requireOrigin && !req.headers.origin) return reject('403 Forbidden');
    if (checkOrigin ? !checkOrigin(req.headers.origin) : req.headers.origin !== undefined && !allowedOrigins.has(req.headers.origin)) return reject('403 Forbidden');
    if (stopping || sockets.clients.size >= capacity) return reject('503 Service Unavailable');
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws));
  });

  const rooms = createRooms({ send: deliver, graceMs, now, onRankedResult: result => queue.result(result) });
  const queue = createRanked({ send: deliver, now, enabled: ranked === true, ledgerPath,
    start: (players, courseId) => !draining && rooms.startRanked(players, courseId) });
  sockets.on('connection', ws => {
    let ready = false, tokens = 16, last = now();
    let inputTokens = 12, lastInput = last;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    // Invalid frames close through ws. A bad peer must not take down the service.
    ws.on('error', () => { if (ws.readyState === WebSocket.OPEN) ws.terminate(); });
    const send = (type, fields) => deliver(ws, type, fields);
    function fail(code) {
      if (ws.readyState !== WebSocket.OPEN) return;
      send('error', { code, expectedVersion: VERSION, expectedBuild: BUILD });
      ws.close(1008, code);
    }
    const timer = setTimeout(() => fail('HELLO_TIMEOUT'), helloMs);
    ws.once('close', () => {
      clearTimeout(timer);
      if (!stopping) {
        queue.disconnect(ws);
        rooms.disconnect(ws);
      }
    });
    ws.on('message', (bytes, binary) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const receivedMs = now();
      if (binary) return fail('TEXT_REQUIRED');
      let message;
      try { message = JSON.parse(bytes.toString()); }
      catch { return fail('BAD_JSON'); }
      const error = validate(message, ready);
      if (error) return fail(error);
      // Inputs run at 20 Hz with a small allowance for packet bunching.
      if (message.type === 'input') {
        inputTokens = Math.min(12, inputTokens + (receivedMs - lastInput) / 40);
        lastInput = receivedMs;
        if (inputTokens < 1) return fail('RATE_LIMIT');
        inputTokens--;
      } else {
        tokens = Math.min(16, tokens + (receivedMs - last) / 100);
        last = receivedMs;
        if (tokens < 1) return fail('RATE_LIMIT');
        tokens--;
      }
      if (!ready) {
        clearTimeout(timer);
        ready = true;
        send('welcome', { connectionId: randomUUID(), build: BUILD, tickRate: TICK_RATE,
          serverMs: receivedMs, serverTick: tick(receivedMs) });
      } else if (message.type === 'ping') {
        const sentMs = now();
        send('pong', { id: message.id, clientSentMs: message.sentMs, receivedMs,
          sentMs, serverTick: tick(sentMs) });
      } else if (draining && ['createRoom', 'joinRoom', 'startPreview', 'rematchVote', 'queue', 'accept'].includes(message.type)) {
        send('roomError', { code: 'DRAINING' });
      } else if (!rooms.has(ws) && queue.handle(ws, message)) {
        return;
      } else if (queue.busy(ws)) send('roomError', { code: 'IN_QUEUE' });
      else if (!rooms.handle(ws, message)) send('roomError', { code: 'ALREADY_IN_ROOM' });
    });
  });

  // One shared transport heartbeat. The tick clock is derived on demand until
  // matches exist, so an empty service has no 20 Hz simulation loop.
  const heartbeat = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      if (ws.readyState === WebSocket.OPEN) ws.ping();
    }
  }, heartbeatMs);
  heartbeat.unref();

  let stopping;
  return {
    active: rooms.active,
    drain() {
      draining = true;
      return rooms.active();
    },
    listen(port = 8787) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, bindHost, () => {
          server.off('error', reject);
          resolve(server.address().port);
        });
      });
    },
    close() {
      if (stopping) return stopping;
      draining = true;
      clearInterval(heartbeat);
      rooms.close();
      queue.close();
      const force = setTimeout(() => {
        for (const ws of sockets.clients) ws.terminate();
        server.closeAllConnections();
      }, 1000);
      stopping = Promise.all([
        new Promise(resolve => server.close(resolve)),
        new Promise(resolve => sockets.close(resolve))
      ]).finally(() => clearTimeout(force));
      for (const ws of sockets.clients) ws.close(1001, 'SERVER_SHUTDOWN');
      return stopping;
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const service = createService();
  const port = await service.listen(Number(process.env.MULTIPLAYER_PORT ?? 8787));
  console.log('Parkour Lab multiplayer · http://' + host + ':' + port + '/health · ws://' + host + ':' + port + PATH);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => service.close());
}
