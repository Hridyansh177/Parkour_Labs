import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import { EventEmitter, once } from 'node:events';
import { createLobbyClient } from '../client.js';
import { BUILD, VERSION, TICK_RATE } from '../protocol.js';

// A real loopback socket lets the test deliberately cut a connection without
// exposing a transport handle or a disconnect switch in the public client.
async function fixture(t, options = {}) {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(server, 'listening');
  const bus = new EventEmitter();
  const messages = [];
  let peer;
  server.on('connection', socket => {
    peer = socket;
    socket.on('message', bytes => {
      const m = JSON.parse(bytes);
      if (m.type === 'hello') {
        socket.send(JSON.stringify({ v: VERSION, type: 'welcome', build: BUILD,
          connectionId: 'probe', tickRate: TICK_RATE }));
      } else {
        messages.push(m);
        bus.emit(m.type, m);
      }
    });
  });
  const client = createLobbyClient('ws://127.0.0.1:' + server.address().port, {
    ...options, onStatus: status => bus.emit(status), onEvent: m => bus.emit(m.type, m)
  });
  t.after(() => {
    client.close();
    for (const socket of server.clients) socket.terminate();
    server.close();
  });
  const next = type => once(bus, type).then(([m]) => m);
  const reply = (type, fields) => peer.send(JSON.stringify({ v: VERSION, type, ...fields }));
  async function join(token) {
    const accepted = next('joined');
    reply('joined', { playerId: 'player', token });
    const event = await accepted;
    assert.equal(event.playerId, 'player');
    assert.ok(!('token' in event));
  }
  return { client, messages, server, next, reply, join, drop: () => peer.terminate() };
}

test('Pages wakes only on request, cancels on exit and skips wake on resume', async t => {
  const healthURL = 'https://race.example/health';
  const { client, messages, next, join, drop } = await fixture(t, { healthURL });
  let requests = 0, first;
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    assert.equal(url, healthURL);
    if (++requests === 1) {
      first = signal;
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    }
    return requests === 2 ? new Response('starting') : Response.json({status:'ok'});
  });
  assert.equal(requests, 0);
  client.send('createRoom', { name:'Alex' });
  client.leave();
  assert.ok(first.aborted);
  const waking = next('waking');
  const joined = next('joinRoom');
  client.send('joinRoom', {name:'Alex', code:'ABCDEF'});
  assert.equal(client.send('createRoom'), false);
  await waking;
  assert.equal((await joined).code, 'ABCDEF');
  await join('seat');
  const resumed = next('resume');
  drop();
  assert.equal((await resumed).token, 'seat');
  assert.equal(requests, 3);
  assert.deepEqual(messages.map(m=>m.type), ['joinRoom','resume']);
});

test('lazy lobby, failed join retry, command delivery and explicit leave', async t => {
  const { client, messages, server, next, reply, join } = await fixture(t);
  assert.equal(client.send('ready', { ready: true }), false);
  assert.equal(server.clients.size, 0);
  assert.ok(client.send('joinRoom', { name: 'Alex', code: 'ABCDEF' }));
  assert.equal(client.send('createRoom'), false);
  assert.equal((await next('joinRoom')).name, 'Alex');
  reply('roomError', { code: 'ROOM_NOT_FOUND' });
  assert.equal((await next('roomError')).code, 'ROOM_NOT_FOUND');
  assert.ok(client.send('createRoom', { name: 'Alex' }));
  await next('createRoom');
  await join('key1');
  reply('roomState', { room: { code: 'JKLMNP' } });
  assert.equal((await next('roomState')).room.code, 'JKLMNP');
  client.send('ready', { ready: true });
  assert.equal((await next('ready')).ready, true);
  client.leave();
  await next('leave');
  assert.deepEqual(messages.map(m => m.type), ['joinRoom', 'createRoom', 'ready', 'leave']);
});

test('reconnect rotates seat token, never replays a command, and stops on kick', async t => {
  const { client, messages, next, reply, join, drop } = await fixture(t);
  client.send('createRoom', { name: 'Alex' });
  await next('createRoom');
  await join('key1');
  for (const id of [1, 2]) {
    drop();
    await next('reconnecting');
    assert.equal(client.send('ready', { ready: true }), false);
    assert.equal((await next('resume')).token, 'key' + id);
    await join('key' + (id + 1));
  }
  reply('left', { reason: 'KICKED' });
  assert.equal((await next('left')).reason, 'KICKED');
  assert.equal(client.send('ready'), false);
  assert.deepEqual(messages.map(m => m.type), ['createRoom', 'resume', 'resume']);
});

test('resume refusal expires the old session and permits a new join', async t => {
  const { client, next, reply, join, drop } = await fixture(t);
  client.send('createRoom');
  await next('createRoom');
  await join('key');
  drop();
  await next('resume');
  reply('roomError', { code: 'RESUME_FAILED' });
  await next('expired');
  assert.ok(client.send('joinRoom'));
  await next('joinRoom');
});

test('grace expiry cancels reconnect even before the first retry', async t => {
  const { client, next, messages, join, drop } = await fixture(t, { graceMs: 25 });
  client.send('createRoom');
  await next('createRoom');
  await join('key');
  drop();
  await next('expired');
  assert.equal(client.send('ready'), false);
  assert.equal(messages.length, 1);
});
