import test from 'node:test';
import assert from 'node:assert/strict';
import { once, EventEmitter } from 'node:events';
import { createLobbyClient } from '../client.js';
import { VERSION, BUILD, TICK_RATE } from '../protocol.js';

// Simulate a network black hole: close() starts the WebSocket handshake
// but no close event arrives until the seat is already restored.
test('a missed ping resumes once even when the old socket never closes', { timeout: 3000 }, async t => {
  const sockets = [], statuses = [], events = new EventEmitter();
  class Socket extends EventTarget {
    static OPEN = 1;
    static CLOSING = 2;
    readyState = 1;
    constructor() {
      super();
      sockets.push(this);
      queueMicrotask(() => this.dispatchEvent(new Event('open')));
    }
    reply(fields) {
      const data = JSON.stringify({ v: VERSION, ...fields });
      this.dispatchEvent(new MessageEvent('message', { data }));
    }
    send(bytes) {
      const msg = JSON.parse(bytes);
      if (msg.type === 'hello') this.reply({ type:'welcome', build:BUILD,
        tickRate:TICK_RATE, connectionId:'probe', serverMs:0 });
      if (msg.type === 'createRoom' || msg.type === 'resume') {
        queueMicrotask(() => this.reply({ type:'joined', playerId:'p', token:'seat' }));
        events.emit(msg.type, msg);
      }
    }
    close() { this.readyState = Socket.CLOSING; }
  }
  const original = globalThis.WebSocket;
  globalThis.WebSocket = Socket;
  const client = createLobbyClient('ws://localhost', {
    timeoutMs: 50, syncClock: true,
    onStatus(status) { statuses.push(status); events.emit(status); }
  });
  t.after(() => { client.close(); globalThis.WebSocket = original; });
  const resumed = once(events, 'resume');
  client.send('createRoom');
  assert.equal((await resumed)[0].token, 'seat');
  await Promise.resolve();
  sockets[0].dispatchEvent(new Event('close'));
  await Promise.resolve();
  assert.deepEqual(statuses, ['connecting','connected','reconnecting','connected']);
  assert.equal(sockets.length, 2);
  client.leave();
  assert.equal(sockets[1].readyState, Socket.CLOSING);
});
