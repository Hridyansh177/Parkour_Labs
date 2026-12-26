import test from 'node:test';
import assert from 'node:assert/strict';
import { MAIN_ROUTES, buildCourse } from '../../src/courses.js';
import { createRuntime } from '../../src/mechanics.js';
import { createState, tick, PROFILE } from '../../src/physics.js';
import { createSimulation } from '../simulation.js';

const course = id => MAIN_ROUTES.find(c => c.id === id);
const wire = sim => JSON.parse(JSON.stringify(sim.snapshot()));

test('Dockside full replay matches solo physics every tick and survives checkpoint rollback', () => {
  const dock = course('route-quay-v2');
  const sim = createSimulation(dock), other = createSimulation(dock);
  const solo = buildCourse(dock), rt = createRuntime(solo);
  const s = { ...createState(0, .01, 0), medium: '' };
  // Main pier takeoffs from the Campaign clear replay.
  const delays = [14, 0, 2, 4, 0, 0, 3, 4, -1, 2, 4, 0, 2, 2];
  let restored = false;
  for (const [j, delay] of delays.entries()) {
    const b = solo.solids[j + 1];
    for (let i = 0; i < 60 && !sim.finished; i++) {
      const f = Math.hypot(s.x - b.x, s.z - b.z) > .34;
      if (!f && s.ground && s.on === b) break;
      const yaw = Math.atan2(s.x - b.x, s.z - b.z), jump = i === delay;
      tick(s, { f, yaw, jump, sprintKey: true, sprintAllowed: true, classicSneak: true },
        rt.world, PROFILE, rt.env);
      rt.tick();
      const input = { yaw, held: f ? ['f', 'sprintKey'] : ['sprintKey'], actions: jump ? ['jump'] : [] };
      sim.step(input);
      assert.deepEqual(sim.state, s);
      if (restored) {
        other.step(input);
        assert.deepEqual(wire(other), wire(sim));
      } else if (sim.cp) {
        other.restore(wire(sim));
        assert.equal(other.state.on, other.rp);
        restored = true;
      }
    }
  }
  assert.ok(restored && sim.finished && other.finished);
  const end = wire(sim);
  sim.step({ held: ['f'] });
  assert.deepEqual(wire(sim), end);
  sim.step({ actions: ['restart'] });
  const fresh = createSimulation(dock);
  fresh.step();
  assert.deepEqual(wire(sim), wire(fresh));
});

test('Vault restores active trapdoor order, cooldown, floor and climbable references locally', () => {
  const vault = course('route-city-vault');
  const a = createSimulation(vault), b = createSimulation(vault);
  const state = b.state, door = a.rt.trapdoors[0];
  Object.assign(a.state, { x: door.x, y: door.y, z: door.z + 1 });
  a.step({ actions: ['use'], yaw: 0, pitch: -1 });
  assert.ok(!door.open && door.cooldown > 0);
  b.restore(wire(a));
  assert.equal(b.state, state);
  assert.deepEqual(wire(b), wire(a));
  Object.assign(a.state, { x: door.x, y: door.y, z: door.z, vy: -.08 });
  a.step();
  b.restore(wire(a));
  // The solo floor probe is deeper than this 3/16 slab. Collision still supports us.
  assert.equal(b.state.ground, true);
  assert.equal(b.state.y, door.y);
  assert.equal(b.rt.world.order.at(-1), b.rt.trapdoors[0].closedBox);
  const cell = a.rt.ladderCells[0];
  Object.assign(a.state, { x: cell.x, y: cell.y - .5, z: cell.z });
  a.step({ held: ['jump'] });
  b.restore(wire(a));
  assert.equal(b.state.ladder, b.rt.ladderCells[0]);
  for (const sim of [a, b]) sim.step({ held: ['sneak'] });
  assert.deepEqual(wire(b), wire(a));
  b.step({ actions: ['restart'] });
  assert.ok(b.rt.trapdoors.every(d => d.open === d.initialOpen && !d.cooldown));
});

test('Ice retains momentum and midair sneak behavior through JSON rollback', () => {
  const c = course('route-city-skate');
  const a = createSimulation(c), b = createSimulation(c);
  const ice = a.compiled.solids.find(p => p.t === 'ice');
  Object.assign(a.state, { x: ice.x, y: ice.y, z: ice.z, vy: -.08 });
  a.step();
  assert.equal(a.state.on, ice);
  a.step({ held: ['f', 'sprintKey'], actions: ['jump'] });
  assert.ok(!a.state.ground && a.state.vy > 0);
  b.restore(wire(a));
  for (const sim of [a, b]) sim.step({ held: ['sneak', 'f'] });
  assert.equal(a.state.pose, 'crouch');
  assert.deepEqual(wire(a), wire(b));
});

test('checkpoint respawn resets direction, preserves falls until restart and respects boundary', () => {
  const a = createSimulation(course('route-city-relay'));
  const p = a.compiled.checkpoints[0];
  Object.assign(a.state, { x: p.x, y: p.y, z: p.z, vy: -.08 });
  a.step();
  assert.equal(a.rp, p);
  const next = a.compiled.solids[a.cp + 1];
  a.state.y = -1000;
  a.step({ yaw: .8 });
  assert.equal(a.falls, 1);
  assert.equal(a.yaw, Math.atan2(p.x - next.x, p.z - next.z));
  assert.equal(a.state.y, p.y + .01);
  a.step({ actions: ['respawn'] });
  assert.equal(a.falls, 1);
  a.step({ actions: ['restart'] });
  assert.equal(a.falls, 0);
  assert.equal(a.cp, 0);
  const bounded = createSimulation({ ...course('route-city-relay'), boundary: { min: [-5,-5,-5], max: [5,5,5] } });
  bounded.state.x = 6;
  bounded.step();
  assert.equal(bounded.falls, 1);
});
