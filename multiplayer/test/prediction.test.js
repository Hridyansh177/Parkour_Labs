import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_ROUTES } from '../../src/courses.js';
import { createPrediction, inputLead } from '../prediction.js';
import { createSimulation } from '../simulation.js';

const course = MAIN_ROUTES[0];
const session = { roundId: 'race', courseId: course.id, startTick: 100, tickRate: 20, lead: 2 };

test('latency margin is bounded and protects jump inputs through a 150 ms delay', () => {
  assert.deepEqual([null, 5, 60, 90, 118, 800].map(ms => inputLead(session, ms)), [2,2,3,4,4,5]);
  const server = createSimulation(course);
  let time = 4700;
  const frames = new Map();
  const prediction = createPrediction({ course, session, pingMs: 114, now: () => time,
    send(type, frame) {
      assert.equal(type, 'input');
      assert.equal(frame.seq, frames.size + 1);
      assert.ok(!frames.has(frame.tick));
      assert.ok(time + 150 < frame.tick * 50);
      frames.set(frame.tick, frame);
    }
  });
  for (let i = 0; i < 90; i++) {
    time = 4700 + i * 1000 / 60;
    prediction.advance({held:['f','sprintKey'],actions:i===33?['jump']:[]});
    const tick = Math.floor(time / 50);
    if (i % 3 || tick <= session.startTick) continue;
    const input = frames.get(tick);
    server.step(input);
    if (tick % 2 === 0) prediction.reconcile({roundId:session.roundId,tick,ack:input.seq,state:server.snapshot()});
  }
  assert.equal([...frames.values()].filter(f=>f.actions.includes('jump')).length, 1);
  assert.equal(prediction.corrections, 0);
  assert.equal(frames.size, prediction.tick - session.startTick);
});

function race(onMovement, pingMs) {
  const sent = [];
  const server = createSimulation(course);
  let time = 0;
  const prediction = createPrediction({ course, session, onMovement, pingMs, now: () => time, send(type, frame) {
    assert.equal(type, 'input');
    sent.push(frame);
  } });
  function frame(tick, input) {
    time = tick * 50;
    return prediction.advance(input);
  }
  function snapshot(tick, ack) {
    return JSON.parse(JSON.stringify({ roundId: session.roundId, tick, ack, state: server.snapshot() }));
  }
  assert.ok(prediction.reconcile(snapshot(100, 0)));
  return { prediction, server, frame, snapshot, sent };
}

test('render frames interpolate, buffer ordered taps and send one frame per future tick', () => {
  const { prediction, frame, sent } = race();
  assert.equal(frame(98, { actions: ['jump'] }), 0);
  assert.equal(frame(99, { actions: ['use'] }), 1);
  assert.deepEqual(sent[0], { roundId: 'race', tick: 101, seq: 1, held: [], actions: [], yaw: 0, pitch: 0 });
  frame(100);
  const before = prediction.sim.state.y;
  assert.equal(frame(100.25, { actions: ['use'] }), 0);
  assert.equal(frame(100.5, { actions: ['jump', 'use'] }), 0);
  assert.equal(prediction.alpha, .5);
  assert.equal(sent.length, 2);
  const held = ['f'];
  frame(101, { held, yaw: .4, pitch: .2 });
  held.length = 0;
  assert.equal(prediction.previous.y, before);
  assert.deepEqual(sent[2], { roundId: 'race', tick: 103, seq: 3, held: ['f'], actions: ['use','jump'], yaw: .4, pitch: .2 });
  frame(102, { actions: ['restart'] });
  assert.deepEqual(sent[3].actions, ['use', 'restart']);
  assert.equal(prediction.teleports, 1);
  assert.equal(prediction.previous.y, prediction.sim.state.y);
});

test('matching snapshots retire inputs without correcting, rewinding or duplicating sends', () => {
  const { prediction, frame, server, snapshot, sent } = race();
  for (let t = 99; t < 150; t++) {
    frame(t, { held: ['f','sprintKey'], actions: t === 102 ? ['jump'] : [] });
    server.step(sent.at(-1));
    if (t % 2 === 0) assert.ok(prediction.reconcile(snapshot(t + 2, sent.length)));
  }
  assert.equal(prediction.corrections, 0);
  assert.equal(prediction.pending, 1);
  assert.equal(sent.length, 51);
  assert.deepEqual(prediction.sim.snapshot(), server.snapshot());
});

test('30, 60 and 144 Hz rendering agree under delayed and jittered snapshots', () => {
  let baseline;
  for (const fps of [30, 60, 144]) {
    const { prediction, frame, server, snapshot, sent } = race();
    const queue = [];
    for (let i = 0; i <= fps * 3; i++) {
      const t = 99 + i * 20 / fps;
      while (queue.length && queue[0].due <= t) prediction.reconcile(queue.shift().update);
      if (frame(t, { held: ['f','sprintKey'] })) {
        server.step(sent.at(-1));
        const tick = sent.at(-1).tick;
        if (tick % 2 === 0) queue.push({ due: tick + (tick % 4 ? 2 : 1), update: snapshot(tick, sent.length) });
      }
    }
    assert.equal(sent.length, 61);
    assert.equal(prediction.corrections, 0);
    assert.deepEqual(prediction.sim.snapshot(), server.snapshot());
    baseline ??= sent;
    assert.deepEqual(sent, baseline);
  }
});

test('a dropped tap expires at its server tick, replay only applies later inputs', () => {
  let sounds = 0;
  const { prediction, frame, server, snapshot, sent } = race(() => sounds++);
  frame(99);
  frame(100);
  frame(101, { actions: ['jump'] });
  frame(102, { held: ['f'] });
  frame(103, { held: ['r'] });
  server.step(sent[0]);
  server.step(sent[1]);
  server.step();
  const update = snapshot(103, 2);
  assert.equal(sounds, 5);
  assert.ok(!prediction.reconcile({ ...update, roundId: 'old' }));
  assert.ok(prediction.reconcile(update));
  assert.equal(sounds, 5, 'correction replay must stay silent');
  assert.ok(!prediction.reconcile(update));
  assert.ok(!prediction.reconcile(snapshot(101, 1)));
  assert.ok(!prediction.reconcile(snapshot(104, 1)));
  assert.equal(prediction.corrections, 1);
  assert.equal(prediction.pending, 2);
  assert.equal(sent.length, 5);
  server.step(sent[3]);
  server.step(sent[4]);
  assert.deepEqual(prediction.sim.snapshot(), server.snapshot());
  assert.ok(prediction.reconcile(snapshot(105, 5)));
  assert.equal(prediction.corrections, 1);
});

test('short pauses repeat axes only, long stalls wait for current state without bursts', () => {
  const { prediction, frame, server, snapshot, sent } = race();
  frame(99, { held: ['f', 'sneak'] });
  frame(103, { actions: ['jump'] });
  assert.deepEqual(sent.map(f => f.tick), [101, 104, 105]);
  server.step(sent[0]);
  server.step({ held: ['f'] });
  server.step({ held: ['f'] });
  server.step(sent[1]);
  server.step(sent[2]);
  assert.deepEqual(prediction.sim.snapshot(), server.snapshot());
  for (let t = 104; t < 200; t++) frame(t);
  assert.equal(prediction.pending, 16);
  const count = sent.length;
  assert.equal(frame(10000, { actions: ['jump'] }), 0);
  assert.ok(prediction.reconcile(snapshot(10000, count)));
  assert.equal(frame(10000), 2);
  assert.equal(prediction.pending, 2);
  assert.equal(sent.length, count + 2);
  assert.deepEqual(sent.at(-2).actions, []);
  assert.equal(sent.at(-1).tick, 10002);
});

test('a stalled high-ping client rebuilds its lead from a delayed snapshot', () => {
  const { prediction, frame, sent, snapshot, server } = race(undefined, 240);
  frame(96);
  frame(96.5, { actions: ['jump'] });
  assert.ok(prediction.reconcile(snapshot(117, 1)));
  assert.equal(frame(120, { held: ['f'] }), 8);
  assert.deepEqual(sent.map(f => f.tick), [101,121,122,123,124,125]);
  assert.ok(sent.every(f => !f.actions.length));
  for (let i = 118; i <= 120; i++) server.step();
  for (const input of sent.slice(1)) server.step(input);
  assert.deepEqual(prediction.sim.snapshot(), server.snapshot());
  assert.equal(frame(121), 1);
  assert.ok(prediction.reconcile(snapshot(125, 6)));
  assert.equal(prediction.pending, 1);
});

test('finished players stay frozen while waiting for results', () => {
  const { prediction, frame, snapshot, sent } = race();
  const done = snapshot(102, 0);
  done.state.finished = true;
  prediction.reconcile(done);
  assert.equal(frame(103, { held: ['f'] }), 0);
  assert.equal(sent.length, 0);
  prediction.reconcile({ ...done, tick: 200 });
  assert.equal(prediction.corrections, 1);
  assert.equal(frame(200, { actions: ['restart'] }), 0);
  assert.equal(sent.length, 0);
  assert.equal(prediction.sim.finished, true);
});
