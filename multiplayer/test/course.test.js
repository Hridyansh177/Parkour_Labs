import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_ROUTES } from '../../src/courses.js';
import { courseData, checkpoint, createCourse } from '../../src/mcc28.js';
import { createState } from '../../src/physics.js';
import { resolveCourse } from '../course.js';
import { resolveCourseAsync } from '../course-worker.js';
import { createSimulation } from '../simulation.js';

const rules = { mode: 'campaign', courseId: MAIN_ROUTES.at(-1).id, seed: 'runners', difficulty: 'Intermediate' };
const wire = sim => JSON.parse(JSON.stringify(sim.snapshot()));

test('Campaign series starts at the chosen round and wraps', () => {
  assert.equal(resolveCourse(rules).course, MAIN_ROUTES.at(-1));
  assert.equal(resolveCourse(rules, 2).course, MAIN_ROUTES[0]);
  assert.throws(() => resolveCourse(rules, 0));
  assert.throws(() => resolveCourse({ ...rules, courseId: 'missing' }));
});

for (const mode of ['classic', 'mixed']) {
  test(mode + ' worker and local routes agree on seed, collision geometry and replay', async () => {
    const selected = { ...rules, mode };
    const local = resolveCourse(selected);
    const server = await resolveCourseAsync(selected);
    assert.equal(server.digest, local.digest);
    assert.equal(local.course.remix.seed, rules.seed);
    assert.notEqual(resolveCourse(selected, 2).digest, local.digest);
    const a = createSimulation(local.course), b = createSimulation(server.course);
    if (mode === 'mixed') {
      assert.ok(local.course.remix.fullRun);
      assert.ok(!a.compiled.solids.some(p => p.id === 'swing-proxy' || p.id?.startsWith('catch-')));
    }
    for (let n = 0; n < 80; n++) {
      const input = { held: ['f', 'sprintKey'], actions: n % 14 === 0 ? ['jump'] : [] };
      a.step(input);
      b.step(input);
      assert.deepEqual(wire(a), wire(b));
    }
  });
}

const trials = resolveCourse({ mode: 'trials' }).course;
function visit(sim, id) {
  const p = checkpoint(id);
  Object.assign(sim.state, createState(p.x, p.y + .01, p.z));
  sim.step();
  assert.equal(sim.cp, String(id));
}

test('Trials matches solo motion and keeps independent tile windows and beats', () => {
  const sharedTiles = new Map();
  const a = createSimulation(trials, { sharedTiles }), b = createSimulation(trials, { sharedTiles });
  const solo = createCourse(), s = { ...a.state };
  for (let i = 0; i < 35; i++) {
    solo.near(s);
    solo.motion.step(s, { f: true, sprintKey: true, classicSneak: true, sprintAllowed: true,
      yaw: a.yaw, pitch: a.pitch, jump: i === 9 }, ++solo.beat);
    a.step({ held: ['f', 'sprintKey'], actions: i === 9 ? ['jump'] : [] });
    assert.deepEqual(a.state, s);
  }
  assert.equal(b.map.beat, 0);
  b.restore(wire(a));
  for (const sim of [a,b]) sim.step();
  assert.deepEqual(wire(a), wire(b));
  const previous = b.map.rt.world.tiles;
  visit(a, 0);
  visit(a, 1);
  assert.equal(b.map.rt.world.tiles, previous);
  assert.notEqual(a.cp, b.cp);
});

test('Trials rollback retains earned bonus medals and ending saves, respects free switching and multiplier', () => {
  const sim = createSimulation(trials);
  for (const id of [0, 1, 2]) visit(sim, id);
  assert.equal(sim.score, 1);
  const first = wire(sim);
  sim.step({ actions: ['leaveBranch'] });
  assert.equal(sim.cp, '0');
  sim.restore(first);
  sim.step({ actions: ['leaveBranch'] });
  visit(sim, 1);
  visit(sim, 2);
  assert.equal(sim.score, 1);
  sim.step({ actions: ['leaveBranch'] });
  for (let base = 0; base < 100; base += 20) {
    for (const k of [11, 12, 13, 20]) visit(sim, base + k);
  }
  for (const id of [101, 'e1h', 'e2h']) visit(sim, id);
  sim.step({ actions: ['leaveBranch'] });
  const other = createSimulation(trials);
  other.restore(wire(sim));
  const p = checkpoint('e1h');
  Object.assign(other.state, createState(p.x, p.y, p.z));
  other.step();
  assert.equal(other.cp, 'e2h');
  visit(other, 'e3h');
  const portal = courseData.portals.h;
  Object.assign(other.state, createState(portal.x, portal.y + .1, portal.z));
  other.step();
  assert.ok(other.finished);
  assert.deepEqual(other.trial.medals, [15, 1, 0, 0]);
  assert.equal(other.score, 32);
});

test('Trials clock expires on tick 18000 without losing earned points or accepting restart', () => {
  const sim = createSimulation(trials);
  for (const id of [0, 1, 2, 3]) visit(sim, id);
  const s = wire(sim);
  s.beat = 17998;
  s.trial.remaining = .1;
  sim.restore(s);
  sim.step({ actions: ['restart'] });
  assert.equal(sim.trial.remaining, .05);
  sim.step({ actions: ['respawn'] });
  assert.ok(sim.finished);
  assert.equal(sim.score, 3);
  assert.equal(sim.trial.multiplier, 1);
  sim.step({ actions: ['restart'] });
  assert.equal(sim.map.beat, 18000);
});
