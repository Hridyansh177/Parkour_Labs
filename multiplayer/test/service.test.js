import test from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { createService } from '../server.js';
import { createLobbyClient, connect, sampleClock, clockSample } from '../client.js';
import { BUILD, PATH, VERSION } from '../protocol.js';

const hello = { v: VERSION, type: 'hello', build: BUILD };
async function start(t, options) {
  const service = createService(options);
  t.after(() => service.close());
  const port = await service.listen(0);
  const http = 'http://127.0.0.1:' + port;
  const url = 'ws://127.0.0.1:' + port + PATH;
  const health = async () => (await fetch(http + '/health')).json();
  return { service, http, url, health };
}

test('two live clients negotiate, sample one server clock and disconnect independently', async t => {
  const { url, http, health } = await start(t);
  assert.equal((await health()).connections, 0);
  assert.equal((await fetch(http + '/')).status, 404);
  const [a, b] = await Promise.all([connect(url), connect(url)]);
  assert.notEqual(a.welcome.connectionId, b.welcome.connectionId);
  assert.equal(a.welcome.tickRate, 20);
  assert.equal((await health()).connections, 2);
  const samples = await Promise.all([sampleClock(a), sampleClock(b)]);
  for (const s of samples) {
    assert.ok(s.rttMs >= 0 && Number.isFinite(s.offsetMs));
    assert.ok(Number.isSafeInteger(s.serverTick));
  }
  assert.equal((await a.close()).code, 1000);
  await assert.rejects(a.ping(), /DISCONNECTED/);
  assert.ok((await b.ping()).serverTick >= b.welcome.serverTick);
  assert.equal((await health()).connections, 1);
  await b.close();
  assert.equal((await health()).connections, 0);
});

test('clock sample removes server work and supports either clock origin', () => {
  assert.deepEqual(clockSample(10, 115, 118, 23), { rttMs: 10, offsetMs: 100 });
  assert.deepEqual(clockSample(110, 15, 18, 123), { rttMs: 10, offsetMs: -100 });
});

test('invalid sessions get explicit failures without affecting healthy clients', async t => {
  const { url } = await start(t, { helloMs: 300 });
  const good = await connect(url);
  for (const [code, packets] of [
    ['HELLO_TIMEOUT', []],
    ['VERSION_MISMATCH', [{ ...hello, v: 2 }]],
    ['BUILD_MISMATCH', [{ ...hello, build: 'old' }]],
    ['HELLO_REQUIRED', [{ v: 1, type: 'ping' }]],
    ['BAD_JSON', ['{']],
    ['TEXT_REQUIRED', [Buffer.from('binary')]],
    ['BAD_MESSAGE', [{ ...hello, score: 999 }]],
    ['ALREADY_CONNECTED', [hello, hello]],
    ['UNKNOWN_TYPE', [hello, { v: 1, type: 'finish' }]],
    ['BAD_MESSAGE', [hello, { v: 1, type: 'ping', id: -1, sentMs: 0 }]],
    ['RATE_LIMIT', [hello, ...Array.from({ length: 24 }, (_, id) => ({ v: 1, type: 'ping', id, sentMs: 0 }))]]
  ]) {
    const socket = new WebSocket(url, { origin: 'http://localhost:8080' });
    const messages = [];
    socket.on('message', data => messages.push(JSON.parse(data.toString())));
    const closed = once(socket, 'close');
    await once(socket, 'open');
    for (const p of packets) socket.send(typeof p === 'string' || Buffer.isBuffer(p) ? p : JSON.stringify(p));
    assert.equal((await closed)[0], 1008, code);
    assert.equal(messages.at(-1).code, code);
  }
  await good.ping();
  await good.close();
});

test('upgrade checks, payload cap and service shutdown', async t => {
  const { url, service, health } = await start(t, { capacity: 1 });
  async function rejected(address, status, origin) {
    const socket = new WebSocket(address, { origin });
    const [err] = await once(socket, 'error');
    assert.match(err.message, new RegExp(String(status)));
  }
  await rejected(url + '/unknown', 404);
  await rejected(url, 403, 'https://example.invalid');
  const oversized = new WebSocket(url);
  await once(oversized, 'open');
  const closed = once(oversized, 'close');
  oversized.send('x'.repeat(4097));
  assert.equal((await closed)[0], 1009);
  // A peer can observe its close frame before the server releases the slot.
  for (let i = 0; i < 20 && (await health()).connections; i++)
    await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal((await health()).connections, 0);
  const racer = await connect(url);
  await rejected(url, 503);
  await service.close();
  assert.equal((await racer.closed).code, 1001);
});

test('a peer that stops replying to heartbeats is released', async t => {
  const { url, health } = await start(t, { heartbeatMs: 100 });
  const stale = new WebSocket(url, { autoPong: false });
  const closed = once(stale, 'close');
  await once(stale, 'open');
  stale.send(JSON.stringify(hello));
  assert.equal((await closed)[0], 1006);
  assert.equal((await health()).connections, 0);
});

test('real lobby clients share rules, ready states, host transfer and room teardown', async t => {
  const { url, health } = await start(t);
  const makePlayer = () => {
    const events = new EventEmitter();
    const client = createLobbyClient(url, { onEvent: msg => events.emit(msg.type, msg) });
    t.after(() => client.close());
    return {
      client,
      async next(type='roomState') {
        const [msg] = await once(events, type, { signal: AbortSignal.timeout(4000) });
        return type === 'roomState' ? msg.room : msg;
      }
    };
  };
  const host = makePlayer(), guest = makePlayer();
  assert.equal((await health()).connections, 0);
  const creating = host.next();
  host.client.send('createRoom', { name: 'Parker' });
  const { code } = await creating;
  const joining = Promise.all([host.next(), guest.next()]);
  guest.client.send('joinRoom', { code, name: 'Sky' });
  const [room, copy] = await joining;
  assert.deepEqual(room, copy);
  assert.equal(room.players.length, 2);
  const editing = Promise.all([host.next(), guest.next()]);
  const rules = { ...room.rules, mode: 'mixed', difficulty: 'Nightmare', rounds: 3 };
  host.client.send('setRules', { revision: room.revision, rules });
  const [, updated] = await editing;
  assert.deepEqual(updated.rules, rules);
  for (const player of [guest, host]) {
    const ready = Promise.all([host.next(), guest.next()]);
    player.client.send('ready', { ready: true });
    const [snapshot] = await ready;
    if (player === host) assert.ok(snapshot.players.every(p => p.ready));
  }
  const transferred = guest.next();
  host.client.leave();
  const alone = await transferred;
  assert.equal(alone.players.length, 1);
  assert.equal(alone.hostId, alone.players[0].id);
  assert.equal(alone.players[0].ready, false);
  guest.client.leave();
  for (let i = 0; i < 20 && (await health()).connections; i++)
    await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal((await health()).connections, 0);
});
