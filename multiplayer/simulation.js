// One racer. The caller owns input validation and the 20 Hz race clock.
import { buildCourse, MAIN_ROUTES, ROOFTOP } from '../src/courses.js';
import { routeGuide } from '../src/route-guide.js';
import { createRuntime } from '../src/mechanics.js';
import { createState, PROFILE, tick } from '../src/physics.js';
import { compileMixed } from '../src/mixed.js';
import { checkpoint, courses, createCourse, createRace } from '../src/mcc28.js';

function controls(held, actions, yaw, pitch) {
  return {
    f: held.includes('f'), b: held.includes('b'), l: held.includes('l'), r: held.includes('r'),
    jump: held.includes('jump') || actions.includes('jump'), sneak: held.includes('sneak'),
    classicSneak: true, sprintKey: held.includes('sprintKey'), sprintAllowed: !held.includes('walk'), yaw, pitch
  };
}

export function createSimulation(course, { sharedTiles } = {}) {
  if (course.id === courses[0].id) return createTrialsSimulation(sharedTiles);
  const compiled = course.remix?.fullRun ? compileMixed(course) : buildCourse(course);
  const rt = createRuntime(compiled);
  const { solids } = compiled;
  const { world, trapdoors, ladderCells } = rt;
  const guide = MAIN_ROUTES.includes(course) && routeGuide(course);
  const state = createState();
  // Stable references across clients, even if a door changes pose or collision order.
  const refs = solids.concat(world.order.slice(rt.terrainSolids.length, world.order.length - trapdoors.length));
  for (const door of trapdoors) refs.push(door.closedBox, door.openBox);
  const ids = new Map(refs.map((box, i) => [box, i]));
  let cp = 0, falls = 0, finished = false, yaw = 0, pitch = 0, routeStep = 0, onCut = false;

  function respawn() {
    const p = solids[cp];
    if (course.remix?.mixed) {
      rt.reset();
      const next = solids.find((box, i) => i > cp && box.kind === 'platform');
      if (next) yaw = Math.atan2(p.x - next.x, p.z - next.z);
      pitch = 0;
    }
    if (course.shortcut || course.finishStep) {
      routeStep = cp;
      onCut = false;
      const next = solids[cp + 1];
      yaw = course === ROOFTOP && cp ? -Math.PI / 3 : Math.atan2(p.x - next.x, p.z - next.z);
      pitch = guide && next.t === 'slime' && p.y - next.y >= 6 ? -.51 : 0;
    }
    Object.assign(state, createState(p.x, p.y + .01, p.z), { medium: '' });
  }

  function land(box) {
    const i = ids.get(box);
    if (i < solids.length) {
      const cut = course.shortcut;
      if (course.finishStep && i <= course.finishStep) routeStep = Math.max(routeStep, i);
      if (cut) {
        onCut = box.id === 'cut';
        if (box.id === 'recovery') routeStep = cp;
        else if (onCut) routeStep = Math.max(routeStep, (cut.from + cut.to) / 2);
        else if (i <= cut.finish) routeStep = Math.max(routeStep, i);
      }
      if (box.t === 'cp' && i > cp) cp = i;
      if (box.t === 'finish') finished = true;
    }
  }

  function step(input = {}) {
    const { held = [], actions = [] } = input;
    if (finished && !actions.includes('restart')) return;
    yaw = input.yaw ?? yaw;
    pitch = input.pitch ?? pitch;
    for (const action of actions) {
      if (action === 'use') rt.interact(state, yaw, pitch);
      if (action === 'restart') {
        restore(initial);
      } else if (action === 'respawn') respawn();
    }
    const event = tick(state, controls(held, actions, yaw, pitch), world, PROFILE, rt.env);
    rt.tick();
    if (state.ground && state.on) land(state.on.sourcePlatform || state.on);
    const bd = course.boundary;
    const out = bd && (state.x < bd.min[0] || state.x > bd.max[0] ||
      state.y < bd.min[1] || state.y > bd.max[1] || state.z < bd.min[2] || state.z > bd.max[2]);
    if (!finished && (event.fell || out)) {
      falls++;
      respawn();
    }
    return event;
  }

  function snapshot() {
    const doors = trapdoors.map((d, i) => [i, d.open, d.cooldown]);
    const seq = i => world.bySolid.get(trapdoors[i].collider).seq;
    doors.sort(([a], [b]) => seq(a) - seq(b));
    return {
      state: { ...state, on: ids.get(state.on?.sourcePlatform || state.on) ?? -1, ladder: ladderCells.indexOf(state.ladder) },
      yaw, pitch, cp, falls, finished, routeStep, onCut, doors
    };
  }

  // Restore a trusted snapshot for this same course. Collision ties use insertion
  // order, so even identical door poses may need to be reordered after rollback.
  function restore(s) {
    for (const [i, open, cooldown] of s.doors) {
      rt.setOpen(trapdoors[i], open);
      trapdoors[i].cooldown = cooldown;
    }
    const first = world.order.length - trapdoors.length;
    if (s.doors.some(([i], j) => world.order[first + j] !== trapdoors[i].collider)) {
      for (const [i] of s.doors) {
        const box = trapdoors[i].collider;
        world.remove(box);
        world.add(box);
      }
    }
    Object.assign(state, s.state, { on: refs[s.state.on] ?? null, ladder: ladderCells[s.state.ladder] ?? null });
    ({ yaw, pitch, cp, falls, finished, routeStep, onCut } = s);
  }

  respawn();
  const initial = snapshot();
  return {
    compiled, rt, state, step, respawn, snapshot, restore,
    get yaw() { return yaw; }, get pitch() { return pitch; },
    get cp() { return cp; }, get rp() { return solids[cp]; },
    get falls() { return falls; }, get finished() { return finished; },
    get routeStep() { return routeStep; }, get onCut() { return onCut; }
  };
}

function createTrialsSimulation(sharedTiles) {
  const trial = createRace(), map = createCourse(sharedTiles), state = createState();
  let yaw, pitch, falls = 0, rp = checkpoint(trial.cp);

  function respawn(fell = false) {
    const turn = fell ? checkpoint(trial.cp, state).turn : rp.turn;
    if (fell) falls++;
    yaw = -turn * Math.PI / 2;
    pitch = 0;
    Object.assign(state, createState(rp.x, rp.y + .01, rp.z), { medium: '' });
    map.near(state);
  }
  function step(input = {}) {
    if (trial.phase === 'done') return;
    const { held = [], actions = [] } = input;
    yaw = input.yaw ?? yaw;
    pitch = input.pitch ?? pitch;
    for (const action of actions) {
      if (action === 'leaveBranch' && ['bonus', 'ending'].includes(trial.phase)) {
        trial.leave();
        rp = checkpoint(trial.cp);
        respawn();
      } else if (action === 'respawn') respawn();
    }
    // Select the same obstacle frame as solo before advancing the shared beat.
    map.near(state);
    const event = map.motion.step(state, controls(held, actions, yaw, pitch), ++map.beat);
    map.rt.tick();
    const cp = trial.cp;
    const warp = trial.move(state);
    if (trial.cp !== cp) rp = checkpoint(trial.cp);
    if (warp) respawn();
    if (trial.phase !== 'done' && (event.fell || state.y < rp.y - 16)) respawn(true);
    // Integer ticks avoid rounding drift at the 15-minute limit. Respawns,
    // branching and restart inputs cannot rewind the race or obstacle clock.
    trial.remaining = Math.max(0, 18000 - map.beat) / 20;
    if (!trial.remaining) trial.advance(0);
    return event;
  }
  function snapshot() {
    // Trials contacts are plain immutable geometry. The engine resamples
    // support and climbing from the current tile window every movement tick.
    return { state: { ...state }, yaw, pitch, falls, cp: trial.cp, finished: trial.phase === 'done',
      beat: map.beat, trial: trial.snapshot() };
  }
  function restore(s) {
    Object.assign(state, s.state);
    ({ yaw, pitch, falls } = s);
    trial.restore(s.trial);
    rp = checkpoint(trial.cp);
    map.beat = s.beat;
    map.near(state);
  }
  respawn();
  return {
    map, rt: map.rt, state, trial, step, snapshot, restore,
    get yaw() { return yaw; }, get pitch() { return pitch; },
    get cp() { return trial.cp; }, get rp() { return rp; },
    get falls() { return falls; }, get finished() { return trial.phase === 'done'; },
    get score() { return trial.score ?? trial.points; }
  };
}
