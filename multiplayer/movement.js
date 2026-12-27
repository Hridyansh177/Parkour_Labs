import { randomUUID } from 'node:crypto';
import { BUILD, TICK_RATE, VERSION } from './protocol.js';
import { createSimulation } from './simulation.js';
import { resolveCourse } from './course.js';

const stepMs = 1000 / TICK_RATE;
const axes = new Set(['f', 'b', 'l', 'r']);
const buttons = new Set([...axes, 'sprintKey', 'walk', 'sneak', 'jump']);
const actions = new Set(['jump', 'use', 'respawn', 'restart', 'leaveBranch']);
const points = [8, 6, 5, 4, 3, 2, 1, 0];

function validList(list, allowed) {
  if (!Array.isArray(list) || list.length > allowed.size) return false;
  for (let i = 0; i < list.length; i++) {
    if (!allowed.has(list[i]) || list.indexOf(list[i]) !== i) return false;
  }
  return true;
}

function advance(runner, tick, elapsed) {
  if (runner.dnf || runner.elapsedTicks !== null) return;
  const { sim, queue } = runner;
  const cp = sim.cp, falls = sim.falls;
  const frame = queue.get(tick);
  if (frame) {
    queue.delete(tick);
    runner.ack = frame.seq;
    runner.axes = frame.held.filter(key => axes.has(key));
    runner.misses = 0;
    sim.step(frame);
  } else {
    sim.step({ held: ++runner.misses <= 2 ? runner.axes : [], actions: [],
      yaw: sim.yaw, pitch: sim.pitch });
  }
  const reset = frame?.actions.includes('restart');
  if (reset || sim.falls !== falls || frame?.actions.includes('respawn') ||
      frame?.actions.includes('leaveBranch')) runner.resetId++;
  if (reset && !sim.trial) runner.splits = [];
  if (sim.cp && cp !== sim.cp && !runner.splits.some(s => s.cp === sim.cp)) {
    runner.splits.push({ cp: sim.cp, tick: elapsed });
  }
  if (sim.finished) runner.elapsedTicks = elapsed;
}

function rank(list, compare) {
  list.sort(compare);
  list.forEach((row, i) => {
    row.place = i && !compare(list[i - 1], row) ? list[i - 1].place : i + 1;
  });
  return list;
}

function results(race, reason, cancelled) {
  const { runners, manifest, totals } = race;
  const { ranked, rules, matchId, roundId, round } = manifest;
  const trials = rules.mode === 'trials';
  const standings = rank(runners.map(r => ({
    id: r.id, name: r.name, elapsedTicks: r.elapsedTicks, dnf: r.dnf,
    score: r.sim.score ?? 0, splits: r.splits, points: 0, wins: 0
  })), (a, b) => Number(a.dnf) - Number(b.dnf) || (trials ? b.score - a.score :
    (a.elapsedTicks ?? Number.MAX_SAFE_INTEGER) - (b.elapsedTicks ?? Number.MAX_SAFE_INTEGER)));
  for (const row of standings) {
    const tied = standings.filter(r => r.place === row.place).length;
    if (!row.dnf && !cancelled && (row.elapsedTicks !== null || reason === 'FORFEIT')) {
      row.points = points.slice(row.place - 1, row.place - 1 + tied).reduce((n, p) => n + p, 0) / tied;
      row.wins = Number(row.place === 1);
    }
    const total = totals.find(t => t.id === row.id);
    total.points += row.points;
    total.wins += row.wins;
  }
  const cumulative = rank(totals.map(t => ({ ...t })), (a, b) => b.points - a.points || b.wins - a.wins);
  return { ranked, matchId, roundId, round, rounds: rules.rounds, final: round === rules.rounds,
    draw: standings[1]?.place === 1, void: cancelled, reason, standings, totals: cumulative,
    courseId: manifest.courseId, digest: manifest.digest };
}

function clearInputs(r) {
  r.queue.clear();
  r.axes = [];
  r.ack = r.lastSeq = r.lastTick = 0;
  r.loaded = false;
}

export function createMovement({ send, now, onResult, resolve = resolveCourse, simulate = createSimulation }) {
  const races = new Set(), peers = new Map();
  let timer = null;
  const clock = () => Math.floor(now() / stepMs);

  function snapshot(race, only = null) {
    const { manifest, tick, runners } = race;
    const players = runners.map(r => {
      const { id, name, sim, dnf, elapsedTicks, resetId, splits } = r;
      const { x, y, z, pose } = sim.state;
      return { id, name, x, y, z, pose, ground: !!sim.state.ground, yaw: sim.yaw, pitch: sim.pitch,
        cp: sim.cp, falls: sim.falls, finished: sim.finished, score: sim.score ?? 0,
        dnf, elapsedTicks, resetId, connected: !!r.peer, splits };
    });
    for (const r of runners) {
      if (r.loaded && r.peer && (!only || only === r)) {
        send(r.peer, 'snapshot', { roundId: manifest.roundId, tick, ack: r.ack, state: r.sim.snapshot(), players });
      }
    }
  }

  function end(race, reason, cancelled = false) {
    if (!races.delete(race)) return;
    for (const r of race.runners) if (r.peer) peers.delete(r.peer);
    if (!races.size) {
      clearTimeout(timer);
      timer = null;
    }
    race.room.race = null;
    onResult(race.room, results(race, reason, cancelled));
  }

  function settle(race) {
    const { runners, manifest } = race;
    const expired = race.tick >= race.session.startTick + manifest.limitTicks;
    if (manifest.ranked) {
      if (runners.some(r => r.elapsedTicks !== null)) return 'FINISH';
      if (runners.every(r => r.dnf)) return 'VOID';
      if (runners.some(r => r.dnf) && runners.some(r => r.peer && !r.dnf)) return 'FORFEIT';
    }
    if (runners.every(r => r.dnf || r.elapsedTicks !== null)) return 'FINISH';
    if (expired) {
      for (const r of runners) if (r.elapsedTicks === null) r.dnf = true;
      return 'TIMEOUT';
    }
  }

  function schedule(behind = false) {
    if (!races.size || timer !== null) return;
    timer = setTimeout(pump, behind ? 1 : Math.ceil(stepMs - now() % stepMs));
    timer.unref();
  }

  function pump() {
    timer = null;
    const target = clock();
    let behind = false;
    for (const race of races) {
      if (!race.session) {
        if (now() >= race.deadline) end(race, 'LOAD_TIMEOUT', true);
        continue;
      }
      if (target <= race.tick) continue;
      if (target - race.tick > 2 * TICK_RATE) {
        end(race, 'SERVER_LAG', true);
        continue;
      }
      // Resolve every racer on this tick before deciding ties or deadlines.
      const until = Math.min(target, race.tick + 4);
      let reason;
      try {
        while (race.tick < until && !reason) {
          race.tick++;
          for (const r of race.runners) advance(r, race.tick, race.tick - race.session.startTick);
          reason = settle(race);
        }
        if (reason || (race.tick === target && race.tick - race.lastSnapshot >= 2)) {
          snapshot(race);
          race.lastSnapshot = race.tick;
        }
      } catch {
        end(race, 'COURSE_ERROR', true);
        continue;
      }
      if (reason) end(race, reason, reason === 'VOID');
      else if (race.tick < target) behind = true;
    }
    schedule(behind);
  }

  function start(room, previous = null, prepared = null) {
    if (room.race || room.players.some(p => !p.peer || peers.has(p.peer))) return false;
    const rules = room.rules;
    const round = previous ? previous.round + 1 : 1;
    let built, runners;
    try {
      built = prepared ?? resolve(rules, round);
      const sharedTiles = new Map();
      runners = room.players.map(({ id, name, peer }) => ({
        id, name, peer, sim: simulate(built.course, { sharedTiles }), queue: new Map(), axes: [], misses: 0,
        ack: 0, lastSeq: 0, lastTick: 0, resetId: 0, loaded: false, dnf: false, elapsedTicks: null, splits: []
      }));
    } catch {
      return false;
    }
    const manifest = {
      matchId: previous?.matchId ?? randomUUID(), roundId: randomUUID(), round,
      rules: { ...rules }, courseId: built.course.id ?? rules.courseId, build: BUILD,
      digest: built.digest, ranked: !!room.ranked, tickRate: TICK_RATE,
      limitTicks: (rules.mode === 'trials' ? 900 : rules.limitSeconds ?? 180) * TICK_RATE
    };
    const totals = previous?.totals.map(t => ({ ...t })) ??
      runners.map(({ id, name }) => ({ id, name, points: 0, wins: 0 }));
    const race = { manifest, room, runners, totals, deadline: now() + 30000 };
    room.race = race;
    races.add(race);
    for (const runner of runners) {
      peers.set(runner.peer, { race, runner });
      send(runner.peer, 'manifest', manifest);
    }
    schedule();
    return manifest.matchId;
  }

  function loaded(peer, msg) {
    const slot = peers.get(peer);
    if (!slot || slot.race.manifest.roundId !== msg.roundId) return false;
    const { race, runner } = slot;
    const { roundId, matchId, ranked, round, courseId, digest, limitTicks } = race.manifest;
    if (runner.loaded) return true;
    if (msg.build !== BUILD || msg.digest !== digest) {
      if (race.session) forfeit(race.room, runner.id);
      else end(race, 'DIGEST_MISMATCH', true);
      return true;
    }
    runner.loaded = true;
    if (race.session) {
      send(peer, 'simulation', race.session);
      snapshot(race, runner);
    } else if (now() >= race.deadline) end(race, 'LOAD_TIMEOUT', true);
    else if (race.runners.every(r => r.loaded)) {
      const startTick = Math.ceil(now() / stepMs) + 3 * TICK_RATE;
      race.session = { matchId, roundId, round, ranked, courseId, startTick, limitTicks, tickRate: TICK_RATE, lead: 2 };
      race.tick = race.lastSnapshot = startTick;
      for (const r of race.runners) send(r.peer, 'simulation', race.session);
      snapshot(race);
    }
    return true;
  }

  function detach(peer) {
    const slot = peers.get(peer);
    if (!slot) return;
    peers.delete(peer);
    clearInputs(slot.runner);
    slot.runner.peer = null;
  }

  function resume(room, id, peer) {
    const race = room.race;
    const runner = race.runners.find(r => r.id === id);
    runner.peer = peer;
    peers.set(peer, { race, runner });
    if (race.session && race.manifest.ranked && race.runners.some(r => r.dnf)) {
      return end(race, 'FORFEIT');
    }
    send(peer, 'manifest', race.manifest);
  }

  function forfeit(room, id) {
    const race = room.race;
    const runner = race.runners.find(r => r.id === id);
    if (!race.session || clock() < race.session.startTick) return end(race, 'LOAD_CANCELLED', true);
    if (runner.elapsedTicks === null) runner.dnf = true;
    if (!race.manifest.ranked && runner.peer) snapshot(race);
    const reason = settle(race);
    if (reason) end(race, reason, reason === 'VOID');
  }

  function input(peer, frame) {
    const slot = peers.get(peer);
    if (!slot || !frame || frame.v !== VERSION || frame.type !== 'input' ||
        frame.roundId !== slot.race.manifest.roundId || Object.keys(frame).length !== 9) return false;
    const { runner, race } = slot;
    if (!runner.loaded || !race.session || runner.dnf || runner.elapsedTicks !== null) return false;
    const { tick, seq, held, actions: events, yaw, pitch } = frame;
    const current = Math.floor(now() / stepMs);
    // Ordered WebSockets plus increasing ticks bound each queue to six frames
    // in normal operation. Never use a client timestamp to drive simulation.
    if (!Number.isSafeInteger(tick) || tick <= Math.max(current, race.tick, runner.lastTick) ||
        tick > current + 6 || runner.queue.size >= 6 ||
        !Number.isSafeInteger(seq) || seq <= runner.lastSeq ||
        !Number.isFinite(yaw) || Math.abs(yaw) > 1e6 ||
        !Number.isFinite(pitch) || Math.abs(pitch) > Math.PI / 2 ||
        !validList(held, buttons) || !validList(events, actions)) return false;
    runner.lastSeq = seq;
    runner.lastTick = tick;
    runner.queue.set(tick, current < race.session.startTick ? { ...frame, actions: [] } : frame);
    return true;
  }


  function close() {
    for (const race of races) end(race, 'SERVER_CLOSED', true);
  }

  return { start, input, loaded, detach, resume, forfeit, close, active: () => races.size };
}
