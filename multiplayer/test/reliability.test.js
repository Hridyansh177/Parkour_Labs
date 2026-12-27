import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { deliver } from '../server.js';
import { createRooms } from '../rooms.js';
import { VERSION } from '../protocol.js';

test('slow clients skip snapshots but retain control messages until the hard queue limit', () => {
  const sent = [];
  const peer = {
    readyState: WebSocket.OPEN,
    bufferedAmount: 8192,
    send: message => sent.push(JSON.parse(message).type),
    terminate: () => sent.push('terminated')
  };
  deliver(peer, 'snapshot', {});
  peer.bufferedAmount++;
  deliver(peer, 'snapshot', {});
  deliver(peer, 'roomState', {});
  peer.bufferedAmount = 16385;
  deliver(peer, 'snapshot', {});
  assert.deepEqual(sent, ['snapshot', 'roomState', 'terminated']);
});

test('drain counts accepted Remix loads and releases cancelled jobs immediately', async t => {
  const job = Promise.withResolvers();
  const events = [];
  let room;
  const rooms = createRooms({
    loadCourse: () => job.promise,
    send(peer, type, fields) {
      events.push(type);
      if (type === 'roomState') room = fields.room;
    }
  });
  t.after(() => rooms.close());
  const send = (peer, type, data) => rooms.handle(peer, { v: VERSION, type, ...data });
  send('a', 'createRoom', { name: 'A' });
  send('b', 'joinRoom', { name: 'B', code: room.code });
  send('a', 'setRules', { revision: room.revision, rules: { ...room.rules, mode: 'mixed' } });
  for (const peer of ['a', 'b']) send(peer, 'ready', { ready: true });
  assert.equal(rooms.active(), 0);
  send('a', 'startPreview', { revision: room.revision });
  assert.equal(rooms.active(), 1);
  rooms.disconnect('b');
  assert.equal(rooms.active(), 0);
  const before = events.length;
  job.reject(new Error('cancelled'));
  await Promise.resolve();
  assert.equal(events.length, before);
});
