import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createRooms } from '../rooms.js';
import { VERSION } from '../protocol.js';

function setup(t, graceMs) {
  const events = [];
  const rooms = createRooms({ graceMs, send(peer, type, payload) {
    events.push({ peer, type, ...payload });
  } });
  t.after(() => rooms.close());
  function send(peer, type, data = {}) {
    const before = events.length;
    assert.equal(rooms.handle(peer, { v: VERSION, type, ...data }), true);
    return events.slice(before).find(e => e.peer === peer);
  }
  const state = peer => events.findLast(e => e.peer === peer && e.type === 'roomState').room;
  const host = send('a', 'createRoom', { name: 'Alex' });
  const { code } = state('a');
  const join = name => send(name, 'joinRoom', { name, code: code.toLowerCase() });
  return { events, rooms, send, state, host, code, join };
}

test('private seat tokens, capacity, unique names, admission and command validation', t => {
  const { rooms, events, send, state, host, code, join } = setup(t);
  assert.equal(rooms.handle('a', { type: 'finish' }), false);
  assert.equal(events[0].type, 'joined');
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(state('a').hostId, host.playerId);
  assert.equal(join('aLEX').code, 'NAME_TAKEN');
  assert.equal(join('<script>').code, 'BAD_NAME');
  assert.equal(send('other', 'joinRoom', { name: 'Jamie', code: 'O00000' }).code, 'ROOM_NOT_FOUND');
  assert.equal(send('other', 'joinRoom', { name: 'Jamie', code: '' }).code, 'BAD_CODE');
  assert.equal(send('a', 'createRoom', { name: 'other' }).code, 'ALREADY_IN_ROOM');
  assert.equal(send('a', 'ready', { ready: true, fake: 1 }).code, 'BAD_MESSAGE');
  assert.equal(send('a', 'ready', { ready: 1 }).code, 'BAD_MESSAGE');
  for (let i = 1; i < 8; i++) assert.equal(join('Runner' + i).type, 'joined');
  assert.equal(join('Ninth').code, 'ROOM_FULL');
  assert.equal(state('Runner7').players.length, 8);
  assert.ok(!JSON.stringify(state('Runner7')).includes(host.token));
  assert.equal(send('Runner2', 'leave').reason, 'LEFT');
  assert.equal(join('Ninth').type, 'joined');
});

test('host controls are revision checked, edits and roster changes clear readiness', t => {
  const { send, state, join, host, events } = setup(t);
  const guest = join('Guest');
  const { revision, rules } = state('a');
  assert.equal(send('Guest', 'setRules', { revision, rules }).code, 'NOT_HOST');
  assert.equal(send('Guest', 'kick', { revision, playerId: host.playerId }).code, 'NOT_HOST');
  assert.equal(send('a', 'kick', { revision, playerId: host.playerId }).code, 'BAD_TARGET');
  for (const bad of [{ rounds: 0 }, { mode: 'ranked' }, { seed: '<' }, { courseId: 'fake' },
    { difficulty: 'bad' }, { unexpected: true }]) {
    assert.equal(send('a', 'setRules', { revision, rules: { ...rules, ...bad } }).code, 'BAD_RULES');
  }
  send('Guest', 'ready', { ready: true });
  send('a', 'ready', { ready: true });
  assert.ok(state('a').players.every(p => p.ready));
  assert.equal(send('a', 'setRules', { revision, rules }).code, 'STALE_REVISION');
  const next = { ...rules, mode: 'mixed', seed: 'quay-01', rounds: 3 };
  send('a', 'setRules', { revision: state('a').revision, rules: next });
  assert.deepEqual(state('Guest').rules, next);
  assert.ok(state('Guest').players.every(p => !p.ready));
  send('a', 'ready', { ready: true });
  send('a', 'kick', { revision: state('a').revision, playerId: guest.playerId });
  assert.equal(events.findLast(e => e.peer === 'Guest').reason, 'KICKED');
  assert.equal(state('a').players.length, 1);
  assert.equal(state('a').players[0].ready, false);
  assert.equal(send('Guest', 'ready', { ready: true }).code, 'NOT_IN_ROOM');
  assert.equal(send('Guest', 'resume', { token: guest.token }).code, 'RESUME_FAILED');
});

test('host transfer follows connection age. Reclaiming a seat rotates its private token', t => {
  const { rooms, send, state, host, join } = setup(t);
  const guest = join('Guest'), third = join('Third');
  rooms.disconnect('a');
  assert.equal(state('Guest').hostId, guest.playerId);
  assert.equal(state('Guest').players[0].connected, false);
  const resume = send('new', 'resume', { token: host.token });
  assert.equal(resume.playerId, host.playerId);
  assert.notEqual(resume.token, host.token);
  assert.equal(state('new').hostId, guest.playerId);
  send('Guest', 'leave');
  assert.equal(state('new').hostId, third.playerId);
  rooms.disconnect('new');
  assert.equal(send('next', 'resume', { token: host.token }).code, 'RESUME_FAILED');
  assert.equal(send('next', 'resume', { token: resume.token }).playerId, host.playerId);
});

test('a valid reconnect retires a stale socket even before transport timeout', t => {
  const { rooms, events, send, state, host, join } = setup(t);
  join('Guest');
  const replacement = send('replacement', 'resume', { token: host.token });
  assert.equal(replacement.playerId, host.playerId);
  assert.notEqual(replacement.token, host.token);
  assert.equal(events.findLast(e => e.peer === 'a').reason, 'REPLACED');
  assert.equal(send('a', 'ready', { ready: true }).code, 'NOT_IN_ROOM');
  assert.equal(send('a', 'resume', { token: host.token }).code, 'RESUME_FAILED');
  rooms.disconnect('a');
  assert.equal(state('Guest').hostId, host.playerId);
  assert.equal(state('Guest').players.length, 2);
  assert.equal(state('Guest').players[0].connected, true);
  assert.equal(send('replacement', 'ready', { ready: true }).room.players[0].ready, true);
});

test('reserved seats expire, empty rooms disappear and shutdown cancels timers', async t => {
  const { rooms, events, send, state, host, join } = setup(t, 30);
  const guest = join('Guest');
  rooms.disconnect('Guest');
  assert.equal(join('guest').code, 'NAME_TAKEN');
  await delay(60);
  assert.equal(state('a').players.length, 1);
  assert.equal(send('next', 'resume', { token: guest.token }).code, 'RESUME_FAILED');
  rooms.disconnect('a');
  await delay(60);
  assert.equal(join('new').code, 'ROOM_NOT_FOUND');
  assert.equal(send('new', 'resume', { token: host.token }).code, 'RESUME_FAILED');
  send('new', 'createRoom', { name: 'New' });
  rooms.disconnect('new');
  rooms.close();
  const count = events.length;
  await delay(60);
  assert.equal(events.length, count);
});
