import assert from 'node:assert/strict';
import { once, on } from 'node:events';
import test from 'node:test';
import WebSocket from 'ws';
import { MAIN_ROUTES } from '../../src/courses.js';
import { createMovement } from '../movement.js';
import { BUILD, PATH, VERSION } from '../protocol.js';
import { createRooms } from '../rooms.js';
import { createService } from '../server.js';
import { createSimulation } from '../simulation.js';

const course = MAIN_ROUTES[0];
const room = { rules: { mode: 'campaign', courseId: course.id, rounds: 1 },
  players: ['a', 'b'].map(id => ({ id, name: id, peer: id })) };
const frame = (roundId, tick) => ({ v: VERSION, type: 'input', roundId, tick, seq: 1,
  held: ['f', 'sprintKey'], actions: ['jump'], yaw: 0.12, pitch: 0.2 });

test('race owner decides exact-tick draws, deadline finishes, GP points and ranked forfeits once', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let ms = 0, targets;
  const done = [], packets = [];
  function simulate() {
    let ticks = 0;
    const target = targets.shift();
    return { state: {}, snapshot: () => ({ ticks }), step() { ticks++; },
      get finished() { return ticks === target; } };
  }
  const races = createMovement({ now: () => ms, simulate, send(peer, type, data) {
    packets.push({ peer, type, ...data });
  }, onResult: (_, result) => done.push(result) });
  const advance = n => { ms += n; t.mock.timers.tick(n); };
  function race(times, ranked, previous) {
    targets = times;
    const game = { ...room, ranked, rules: { ...room.rules, rounds: ranked ? 1 : 3, limitSeconds: 0.2 } };
    assert.ok(races.start(game, previous));
    const manifest = packets.at(-1);
    for (const p of game.players) races.loaded(p.peer, manifest);
    advance(3000);
    return game;
  }
  race([4, 4], false);
  advance(200);
  const tied = done.at(-1);
  assert.equal(tied.reason, 'FINISH');
  assert.ok(tied.draw);
  assert.ok(tied.standings.every(s => s.points === 7 && s.place === 1 && s.elapsedTicks === 4));
  race([5, 3], false, tied);
  advance(200);
  const second = done.at(-1);
  assert.equal(second.reason, 'TIMEOUT');
  assert.ok(second.standings[1].dnf);
  assert.equal(second.totals[0].id, 'b');
  assert.equal(second.totals[0].points, 15);
  race([3, 2], false, second);
  advance(200);
  assert.ok(done.at(-1).final);
  assert.equal(done.at(-1).totals[0].points, 23);
  race([2, 3], true);
  advance(200);
  assert.equal(done.at(-1).standings[1].elapsedTicks, null);
  assert.equal(done.at(-1).standings[1].dnf, false);
  race([2, 2], true);
  advance(200);
  assert.ok(done.at(-1).draw);
  race([5, 5], true);
  advance(200);
  assert.ok(done.at(-1).draw);
  assert.equal(done.at(-1).reason, 'TIMEOUT');
  const abandoned = race([5, 5], true);
  races.detach('a');
  races.detach('b');
  races.forfeit(abandoned, 'b');
  assert.equal(races.active(), 1);
  races.resume(abandoned, 'a', 'c');
  assert.equal(done.at(-1).reason, 'FORFEIT');
  assert.equal(done.at(-1).standings[0].id, 'a');
  const bothGone = race([5, 5], true);
  races.detach('a');
  races.detach('b');
  races.forfeit(bothGone, 'a');
  races.forfeit(bothGone, 'b');
  assert.equal(done.at(-1).void, true);
  targets = [1, 1];
  races.start(room);
  advance(30000);
  assert.equal(done.at(-1).reason, 'LOAD_TIMEOUT');
  races.close();
  assert.equal(done.length, 9);
});

test('authoritative clock rejects forged, stale and duplicate frames and releases lost controls', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let ms = 5000;
  const messages = [];
  const movement = createMovement({ now: () => ms, send: (peer, type, data) => messages.push({ peer, type, ...data }),
    onResult: (_, result) => messages.push({ peer: 'a', ...result }) });
  const advance = n => { ms += n; t.mock.timers.tick(n); };
  const last = peer => messages.findLast(m => m.peer === peer);
  movement.start(room);
  const id = last('a').roundId;
  assert.equal(movement.start(room), false);
  movement.loaded('a', last('a'));
  assert.equal(last('b').type, 'manifest');
  movement.loaded('b', last('b'));
  assert.equal(messages[2].startTick, 160);
  assert.equal(last('a').tick, 160);
  const first = frame(id, 161);
  assert.equal(movement.input('a', first), false);
  advance(3000);
  assert.equal(movement.input('c', first), false);
  for (const bad of [{ v: 0 }, { type: 'finish' }, { roundId: 'old' }, { tick: 160 }, { tick: 167 },
    { tick: 111.5 }, { seq: 0 }, { seq: 1.5 }, { yaw: Infinity }, { pitch: 2 }, { pitch: null },
    { held: ['f','f'] }, { held: 'f' }, { actions: ['fly'] }, { actions: ['jump','jump'] }, { x: 10 }]) {
    assert.equal(movement.input('a', { ...first, ...bad }), false);
  }
  assert.equal(movement.input('a', first), true);
  assert.equal(movement.input('a', { ...first, seq: 2 }), false);
  assert.equal(movement.input('a', { ...first, tick: 162 }), false);
  advance(50);
  assert.equal(last('a').ack, 0);
  advance(50);
  assert.equal(last('a').ack, 1);
  assert.equal(last('b').ack, 0);
  assert.deepEqual(last('a').players, last('b').players);
  assert.equal(movement.input('a', { ...first, tick: 162, seq: 2 }), false);
  advance(100);
  const sim = createSimulation(course);
  sim.step(first);
  sim.step({ held: ['f'] });
  sim.step({ held: ['f'] });
  sim.step();
  assert.deepEqual(last('a').state, sim.snapshot());
  assert.notDeepEqual(last('b').state, last('a').state);
  advance(500);
  assert.equal(last('a').tick, 164);
  advance(1);
  advance(1);
  assert.equal(last('a').tick, 174);
  advance(2500);
  assert.equal(last('a').reason, 'SERVER_LAG');
  assert.equal(movement.active(), 0);
  movement.start(room);
  assert.notEqual(last('a').roundId, id);
  movement.close();
  assert.equal(last('a').reason, 'SERVER_CLOSED');
  const count = messages.length;
  advance(5000);
  assert.equal(messages.length, count);
});

test('ready checks, locked admission, token takeover and digest mismatch', t => {
  const events = [];
  const rooms = createRooms({ send: (peer, type, fields) => events.push({ peer, type, ...fields }) });
  t.after(rooms.close);
  const state = () => events.findLast(e => e.type === 'roomState').room;
  const send = (peer, type, fields) => {
    const index = events.length;
    rooms.handle(peer, { v: VERSION, type, ...fields });
    return events.slice(index).find(e => e.peer === peer);
  };
  const start = peer => send(peer, 'startPreview', { revision: state().revision });
  const ready = peer => send(peer, 'ready', { ready: true });
  send('a', 'createRoom', { name: 'host' });
  assert.equal(start('a').code, 'NOT_READY');
  const { code, rules } = state();
  const { token } = send('b', 'joinRoom', { name: 'guest', code });
  assert.equal(start('b').code, 'NOT_HOST');
  assert.equal(send('a', 'startPreview', { revision: 0 }).code, 'STALE_REVISION');
  send('a', 'setRules', { revision: state().revision, rules: { ...rules, mode: 'mixed' } });
  assert.equal(start('a').code, 'NOT_READY');
  send('a', 'setRules', { revision: state().revision, rules });
  ready('a');
  assert.equal(start('a').code, 'NOT_READY');
  ready('b');
  const { roundId } = start('a');
  assert.ok(roundId);
  assert.equal(send('c', 'joinRoom', { name: 'third', code }).code, 'PREVIEW_ACTIVE');
  assert.equal(ready('b').code, 'PREVIEW_ACTIVE');
  assert.equal(send('a', 'setRules', { revision: state().revision, rules }).code, 'PREVIEW_ACTIVE');
  assert.equal(send('a', 'stopPreview', { roundId: 'old' }).code, 'STALE_PREVIEW');
  send('d', 'resume', { token });
  assert.equal(events.findLast(e => e.type === 'manifest').roundId, roundId);
  send('d', 'loaded', { roundId, digest: 'bad', build: BUILD });
  assert.equal(events.findLast(e => e.type === 'simulationEnd').reason, 'DIGEST_MISMATCH');
  assert.ok(state().players.every(p => !p.ready));
  ready('a');
  ready('d');
  assert.notEqual(start('a').roundId, roundId);
  send('d', 'leave');
  assert.equal(state().players.length, 1);
  assert.equal(state().players[0].ready, false);
});

test('live sockets share server poses, recover a racer, vote for next GP round and drain', async t => {
  const service = createService();
  t.after(() => service.close());
  const url = 'ws://127.0.0.1:' + await service.listen(0) + PATH;
  async function connect() {
    const ws = new WebSocket(url);
    const messages = on(ws, 'message', { signal: AbortSignal.timeout(10000) });
    const send = (type, fields) => ws.send(JSON.stringify({ v: VERSION, type, ...fields }));
    async function next(type) {
      for (;;) {
        const packet = JSON.parse((await messages.next()).value[0].toString());
        assert.ok(!['error', 'roomError'].includes(packet.type), packet.code);
        if (packet.type === type) return packet;
      }
    }
    await once(ws, 'open');
    send('hello', { build: BUILD });
    await next('welcome');
    return { ws, send, next };
  }
  const [a, b] = await Promise.all([connect(), connect()]);
  a.send('createRoom', { name: 'Parker' });
  const { code } = (await a.next('roomState')).room;
  b.send('joinRoom', { name: 'Ray', code });
  const both = type => Promise.all([a.next(type), b.next(type)]);
  const { token } = await b.next('joined');
  const [{ room: original }] = await both('roomState');
  a.send('setRules', { revision: original.revision, rules: { ...original.rules, rounds: 3 } });
  await both('roomState');
  async function begin() {
    a.send('ready', { ready: true });
    await both('roomState');
    b.send('ready', { ready: true });
    const [{ room }] = await both('roomState');
    a.send('startPreview', { revision: room.revision });
    const [{ roundId, digest, build }] = await both('manifest');
    for (const p of [a,b]) p.send('loaded', { roundId, digest, build });
    const [session, copy] = await both('simulation');
    assert.deepEqual(session, copy);
    await both('snapshot');
    return session;
  }
  const { roundId, matchId } = await begin();
  const [initial] = await both('snapshot');
  a.send('input', frame(roundId, initial.tick + 4));
  await both('snapshot');
  const [mine, theirs] = await both('snapshot');
  assert.equal(mine.ack, 1);
  assert.equal(theirs.ack, 0);
  assert.deepEqual(mine.players, theirs.players);
  assert.notEqual(mine.state.state.z, theirs.state.state.z);
  b.ws.close();
  assert.equal((await a.next('roomState')).room.players[1].connected, false);
  const c = await connect();
  c.send('resume', { token });
  const { digest, build } = await c.next('manifest');
  c.send('loaded', { roundId, digest, build });
  assert.ok((await c.next('snapshot')).tick >= mine.tick);
  for (const p of [a,c]) p.send('stopPreview', { roundId });
  for (const p of [a,c]) {
    const result = await p.next('result');
    assert.equal(result.final, false);
    assert.ok(result.standings.every(r => r.dnf && !r.points));
    p.send('rematchVote', { roundId });
  }
  const next = await a.next('manifest');
  assert.equal(next.matchId, matchId);
  assert.notEqual(next.roundId, roundId);
  assert.equal(next.round, 2);
  assert.equal(service.drain(), 1);
  c.send('stopPreview', { roundId: next.roundId });
  assert.equal((await a.next('simulationEnd')).reason, 'LOAD_CANCELLED');
  assert.equal(service.active(), 0);
  c.ws.close();
  a.ws.close();
});
