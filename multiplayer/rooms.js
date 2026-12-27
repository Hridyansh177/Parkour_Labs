import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { MAIN_ROUTES } from '../src/courses.js';
import { RANKS } from '../src/remix-rules.js';
import { VERSION, roomCommands } from './protocol.js';
import { createMovement } from './movement.js';
import { safeIdentity } from '../src/identity.js';
import { resolveCourseAsync } from './course-worker.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const courses = new Set(MAIN_ROUTES.map(course => course.id));
const ruleKeys = ['mode', 'courseId', 'difficulty', 'seed', 'rounds'];

function exact(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}

function validRules(rules) {
  const timed = rules && Object.hasOwn(rules, 'limitSeconds');
  return exact(rules, timed ? [...ruleKeys, 'limitSeconds'] : ruleKeys) &&
    (!timed || Number.isInteger(rules.limitSeconds) && rules.limitSeconds >= 30 && rules.limitSeconds <= 900) &&
    ['campaign', 'classic', 'mixed', 'trials'].includes(rules.mode) &&
    (rules.mode !== 'trials' || rules.rounds === 1) &&
    courses.has(rules.courseId) && RANKS.includes(rules.difficulty) &&
    typeof rules.seed === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(rules.seed) &&
    [1, 3, 5].includes(rules.rounds);
}

// Each occupied seat belongs to exactly one peer or one grace-period timer.
// Room codes admit guests. Only the private token can recover an existing seat.
export function createRooms({ send, graceMs = 15000, now = () => performance.now(), onRankedResult,
  loadCourse = resolveCourseAsync }) {
  const rooms = new Map(), peers = new Map(), tokens = new Map();
  const movement = createMovement({ send, now, onResult });
  const locked = room => !!(room.race || room.result || room.loading);
  const currentId = room => room.race?.manifest.roundId ?? room.result?.roundId;
  let sequence = 0;

  function broadcast(room, type, data) {
    for (const p of room.players) if (p.peer) send(p.peer, type, data);
  }

  function lobby(room, roundId, reason) {
    room.result = room.loading = room.votes = null;
    broadcast(room, 'simulationEnd', { roundId, reason });
    publish(room);
  }

  function releaseRanked(room) {
    for (const p of room.players) {
      clearTimeout(p.timer);
      tokens.delete(p.token);
      if (p.peer) peers.delete(p.peer);
    }
    rooms.delete(room.code);
  }

  function onResult(room, result) {
    if (room.ranked) {
      onRankedResult?.(result);
      broadcast(room, 'result', result);
      releaseRanked(room);
    } else if (result.void) lobby(room, result.roundId, result.reason);
    else {
      room.result = result;
      room.votes = new Set();
      broadcast(room, 'result', result);
    }
  }

  function begin(room, previous = null) {
    room.result = room.votes = null;
    if (room.rules.mode !== 'mixed' && room.rules.mode !== 'classic') {
      return movement.start(room, previous);
    }
    // Discard worker results if the roster changes while the seed is building.
    const pending = room.loading = loadCourse(room.rules, previous ? previous.round + 1 : 1);
    pending.then(built => {
      if (room.loading !== pending) return;
      room.loading = null;
      if (!movement.start(room, previous, built)) lobby(room, null, 'COURSE_ERROR');
    }, () => {
      if (room.loading === pending) lobby(room, null, 'COURSE_ERROR');
    });
    return true;
  }

  function startRanked(players, courseId) {
    if (!courses.has(courseId) || players.length !== 2 || players.some(p => peers.has(p.peer))) return false;
    const room = create();
    room.ranked = true;
    room.rules.courseId = courseId;
    room.players = players.map(p => ({ ...p, room, ready: true }));
    for (const player of room.players) attach(player.peer, player, false);
    publish(room, false);
    const id = begin(room);
    if (!id) releaseRanked(room);
    return id;
  }

  function create() {
    let code;
    do {
      code = '';
      for (let i = 0; i < 6; i++) code += alphabet[randomInt(alphabet.length)];
    } while (rooms.has(code));
    const rules = { mode: 'campaign', courseId: MAIN_ROUTES[0].id,
      difficulty: 'Intermediate', seed: 'random', rounds: 1 };
    const room = { code, rules, players: [], revision: 0 };
    rooms.set(code, room);
    return room;
  }

  function publish(room, reset = true) {
    const active = room.players.filter(p => p.peer !== null);
    if (!room.ranked && (!room.host || room.host.peer === null)) {
      room.host = active.reduce((best, p) => !best || p.order < best.order ? p : best, null);
    }
    if (reset) for (const p of room.players) p.ready = false;
    const snapshot = {
      code: room.code, revision: ++room.revision, hostId: room.host?.id ?? null,
      rules: { ...room.rules }, ranked: !!room.ranked,
      players: room.players.map(({ id, name, ready, peer, identity }) =>
        ({ id, name, ready, identity, connected: peer !== null }))
    };
    for (const p of active) send(p.peer, 'roomState', { room: snapshot });
  }

  function attach(peer, player, announce = true) {
    clearTimeout(player.timer);
    tokens.delete(player.token);
    player.token = randomBytes(32).toString('base64url');
    player.peer = peer;
    player.order = ++sequence;
    peers.set(peer, player);
    tokens.set(player.token, player);
    send(peer, 'joined', { playerId: player.id, token: player.token });
    if (!announce) return;
    const { room } = player;
    publish(room, !locked(room));
    if (room.race) movement.resume(room, player.id, peer);
    if (room.result) send(peer, 'result', room.result);
  }

  function remove(player, reason) {
    const { room, peer } = player;
    if (room.loading) lobby(room, null, 'LOAD_CANCELLED');
    if (room.race) {
      if (peer) movement.detach(peer);
      movement.forfeit(room, player.id);
      if (room.ranked && !room.race) return;
    }
    room.votes?.delete(player.id);
    clearTimeout(player.timer);
    tokens.delete(player.token);
    room.players.splice(room.players.indexOf(player), 1);
    if (room.host === player) room.host = null;
    if (peer !== null) {
      peers.delete(peer);
      send(peer, 'left', { reason });
    }
    if (!room.players.length) rooms.delete(room.code);
    else publish(room, !locked(room));
  }

  function disconnect(peer) {
    const player = peers.get(peer);
    if (!player) return;
    movement.detach(peer);
    if (player.room.loading) lobby(player.room, null, 'LOAD_CANCELLED');
    peers.delete(peer);
    player.peer = null;
    player.expires = performance.now() + graceMs;
    player.timer = setTimeout(() => remove(player, 'EXPIRED'), graceMs);
    player.timer.unref();
    publish(player.room, !locked(player.room));
  }

  function handle(peer, msg) {
    if (msg?.type === 'input') {
      movement.input(peer, msg);
      return true;
    }
    const fields = roomCommands.get(msg?.type);
    if (!fields) return false;
    const fail = code => {
      send(peer, 'roomError', { code });
      return true;
    };
    const keys = ['v', 'type', ...fields];
    if ((msg.type === 'createRoom' || msg.type === 'joinRoom') && Object.hasOwn(msg, 'identity')) keys.push('identity');
    if (msg.v !== VERSION || !exact(msg, keys)) return fail('BAD_MESSAGE');
    const player = peers.get(peer);
    if (msg.type === 'resume') {
      if (player) return fail('ALREADY_IN_ROOM');
      const seat = tokens.get(msg.token);
      if (!seat || (seat.peer === null && performance.now() >= seat.expires)) return fail('RESUME_FAILED');
      // A reconnect may reach us before the old transport times out. Revoke
      // the old binding first so a late close cannot evict the new peer.
      if (seat.peer !== null) {
        movement.detach(seat.peer);
        peers.delete(seat.peer);
        send(seat.peer, 'left', { reason: 'REPLACED' });
      }
      attach(peer, seat);
      return true;
    }
    if (msg.type === 'createRoom' || msg.type === 'joinRoom') {
      if (player) return fail('ALREADY_IN_ROOM');
      const name = typeof msg.name === 'string' ? msg.name.trim() : '';
      if (!/^[a-zA-Z0-9_-]{1,16}$/.test(name)) return fail('BAD_NAME');
      let room;
      if (msg.type === 'createRoom') room = create();
      else {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{6}$/.test(code)) return fail('BAD_CODE');
        room = rooms.get(code);
        if (!room) return fail('ROOM_NOT_FOUND');
        if (locked(room) || room.ranked) return fail('PREVIEW_ACTIVE');
        if (room.players.length >= 8) return fail('ROOM_FULL');
        if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase())) return fail('NAME_TAKEN');
      }
      const seat = { id: randomUUID(), name, room, identity: safeIdentity(msg.identity) };
      room.players.push(seat);
      attach(peer, seat);
      return true;
    }

    if (!player) return fail('NOT_IN_ROOM');
    const room = player.room;
    if (msg.type === 'leave') remove(player, 'LEFT');
    else if (msg.type === 'loaded') {
      if (!movement.loaded(peer, msg)) return fail('STALE_PREVIEW');
    } else if (msg.type === 'stopPreview') {
      if (!msg.roundId || currentId(room) !== msg.roundId) return fail('STALE_PREVIEW');
      if (room.result) lobby(room, msg.roundId, 'STOPPED');
      else movement.forfeit(room, player.id);
    } else if (msg.type === 'rematchVote') {
      if (!room.result || room.result.roundId !== msg.roundId || room.loading) return fail('STALE_PREVIEW');
      if (room.players.length < 2 || room.players.some(p => !p.peer)) return fail('NOT_READY');
      room.votes.add(player.id);
      broadcast(room, 'rematchState', { roundId: msg.roundId, votes: [...room.votes] });
      if (room.votes.size === room.players.length && !begin(room, room.result.final ? null : room.result)) {
        lobby(room, msg.roundId, 'COURSE_ERROR');
      }
    } else if (locked(room)) return fail('PREVIEW_ACTIVE');
    else if (msg.type === 'ready') {
      if (typeof msg.ready !== 'boolean') return fail('BAD_MESSAGE');
      if (player.ready !== msg.ready) {
        player.ready = msg.ready;
        publish(room, false);
      }
    } else {
      if (room.host !== player) return fail('NOT_HOST');
      if (room.revision !== msg.revision) return fail('STALE_REVISION');
      if (msg.type === 'startPreview') {
        if (room.players.length < 2 || room.players.some(p => !p.peer || !p.ready)) return fail('NOT_READY');
        if (!begin(room)) return fail('COURSE_ERROR');
      } else if (msg.type === 'setRules') {
        if (!validRules(msg.rules)) return fail('BAD_RULES');
        if ([...ruleKeys, 'limitSeconds'].some(k => room.rules[k] !== msg.rules[k])) {
          room.rules = { ...msg.rules };
          publish(room);
        }
      } else {
        const target = room.players.find(p => p.id === msg.playerId);
        if (!target || target === player) return fail('BAD_TARGET');
        remove(target, 'KICKED');
      }
    }
    return true;
  }

  function close() {
    for (const room of rooms.values()) room.loading = null;
    movement.close();
    for (const player of tokens.values()) clearTimeout(player.timer);
    tokens.clear();
    peers.clear();
    rooms.clear();
  }
  function active() {
    // A drain must also wait for races accepted just before the worker started.
    let count = movement.active();
    for (const room of rooms.values()) if (room.loading) count++;
    return count;
  }
  return { handle, disconnect, close, startRanked, active, has: peer => peers.has(peer) };
}
