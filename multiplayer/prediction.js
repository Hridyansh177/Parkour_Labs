import { createSimulation } from './simulation.js';

// At 20 Hz this covers 800 ms of delayed acknowledgements. Never chase a
// suspended tab's backlog. Wait for a current server snapshot instead.
const HISTORY = 16;
const MAX_EXPIRED = 4;
const MAX_TAPS = 8;

function matches(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => matches(a[key], b[key]));
}

// Pick once per race. Changing the lead mid-jump would skip or duplicate ticks.
// Budget one-way travel, one render frame and jitter within the six-tick server window.
export function inputLead(session, pingMs) {
  if (!Number.isFinite(pingMs) || pingMs <= 0) return session.lead;
  const margin = Math.min(125, 25 + pingMs);
  return Math.max(session.lead, Math.min(5, Math.ceil((pingMs / 2 + margin) * session.tickRate / 1000)));
}

export function createPrediction({ course, session, send, now, pingMs, onMovement }) {
  const { roundId, startTick, tickRate } = session;
  const lead = inputLead(session, pingMs);
  const sim = createSimulation(course);
  const history = new Map();
  const taps = [];
  const previous = {};
  let tick = startTick, confirmed = startTick - 1, seq = 0, ack = 0;
  let alpha = 0, corrections = 0, teleports = 0;
  let lastSent;

  function savePosition() {
    previous.x = sim.state.x;
    previous.y = sim.state.y;
    previous.z = sim.state.z;
  }
  savePosition();

  function simulate(input, feedback = false) {
    savePosition();
    const falls = sim.falls;
    const event = sim.step(input);
    const reset = sim.falls !== falls || input.actions.includes('respawn') ||
      input.actions.includes('restart') || input.actions.includes('leaveBranch') ||
      Math.hypot(sim.state.x - previous.x, sim.state.y - previous.y, sim.state.z - previous.z) > 3;
    if (reset) savePosition();
    tick = input.tick;
    history.set(tick, { input, state: sim.snapshot() });
    // Rollback calls simulate without feedback. Never replay sounds on correction.
    if (feedback && !reset && event) onMovement(sim.state, event, previous);
    return reset;
  }

  function advance({ held = [], actions = [], yaw = sim.yaw, pitch = sim.pitch } = {}) {
    const time = now() * tickRate / 1000;
    const serverTick = Math.floor(time);
    const target = serverTick + lead;
    alpha = Math.max(0, Math.min(1, time + lead - tick));
    if (target <= startTick || sim.finished) return 0;
    // Lead time allows sending held movement early, never countdown taps.
    if (serverTick < startTick) actions = [];
    // Cap expired simulation work separately from the future input window.
    // A five-tick lead otherwise exceeds the old four-step limit even on a
    // perfectly current snapshot, leaving prediction permanently stopped.
    if (serverTick - tick > MAX_EXPIRED || history.size + target - tick > HISTORY) {
      taps.length = 0;
      return 0;
    }
    // A queued tap for a tick already consumed during the stall has expired.
    if (serverTick > tick) taps.length = 0;
    for (const action of actions) {
      if (taps.length === MAX_TAPS) break;
      taps.push(action);
    }
    const before = tick;
    while (tick < target) {
      let input;
      if (tick + 1 <= serverTick) {
        // An expired tick cannot take new input. Mirror server loss handling.
        const repeat = lastSent && tick + 1 - lastSent.tick <= 2;
        input = { tick: tick + 1, held: repeat ? lastSent.held.filter(key => ['f','b','l','r'].includes(key)) : [],
          actions: [], yaw: sim.yaw, pitch: sim.pitch };
      } else {
        // Each action is legal once per tick. Preserve repeated taps and order.
        const batch = [];
        while (taps.length && !batch.includes(taps[0])) batch.push(taps.shift());
        input = { roundId, seq: ++seq, tick: tick + 1, held: [...held], actions: batch, yaw, pitch };
        lastSent = input;
        send('input', input);
      }
      if (simulate(input, !!onMovement)) {
        teleports++;
        yaw = sim.yaw;
        pitch = sim.pitch;
      }
      if (sim.finished) {
        taps.length = 0;
        break;
      }
    }
    if (tick === target) alpha = time - serverTick;
    return tick - before;
  }

  function reconcile(snapshot) {
    if (snapshot.roundId !== roundId || snapshot.tick <= confirmed || snapshot.ack < ack) return false;
    const resuming = confirmed < startTick && snapshot.tick > startTick;
    confirmed = snapshot.tick;
    ack = snapshot.ack;
    if (confirmed > tick) taps.length = 0;
    // Finished racers are stationary. Advance the clock
    // without sending idle inputs or replaying no-op steps.
    if (sim.finished && confirmed > tick) tick = confirmed;
    const predicted = history.get(confirmed)?.state ?? (confirmed === tick ? sim.snapshot() : null);
    for (const key of history.keys()) {
      if (key > confirmed) break;
      history.delete(key);
    }
    if (matches(predicted, snapshot.state)) return true;

    // The server consumes one tick even for missing input. Discard by tick,
    // not sequence, so a missed jump never fires again on a later snapshot.
    corrections++;
    const falls = sim.falls;
    const before = tick;
    const { x, y, z } = previous;
    sim.restore(snapshot.state);
    tick = confirmed;
    savePosition();
    let reset = false;
    for (const { input } of history.values()) {
      reset = simulate(input) || reset;
    }
    if (resuming || falls !== sim.falls) teleports++;
    // Blend small corrections over the remaining render interval only. The
    // simulation and future inputs always use the exact corrected position.
    else if (!reset && before === tick && Math.hypot(x - previous.x, y - previous.y, z - previous.z) < .3) {
      previous.x = x;
      previous.y = y;
      previous.z = z;
    }
    return true;
  }

  return {
    sim, previous, advance, reconcile,
    clearActions() { taps.length = 0; },
    get alpha() { return alpha; },
    get tick() { return tick; },
    get pending() { return history.size; },
    get corrections() { return corrections; },
    get teleports() { return teleports; }
  };
}
