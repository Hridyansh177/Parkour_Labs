import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrack, createRemotes, createPlaybackClock } from '../remotes.js';

const runner = { id: 'r', name: 'Runner', x: 3, y: 2, z: 4, yaw: 0, pitch: 0,
  ground: true, pose: 'stand', resetId: 0, falls: 0 };

test('remote positions lag 100 ms, turn the short way and freeze at the newest sample', () => {
  const track = createTrack();
  assert.equal(track.sample(0), null);
  track.push(10, { ...runner, yaw: Math.PI - .1 });
  track.push(12, { ...runner, x: 4, yaw: -Math.PI + .1, pitch: .6 });
  track.push(11, { ...runner, x: -1 });
  assert.equal(track.sample(540).x, 3);
  const midway = track.sample(650);
  assert.equal(midway.x, 3.5);
  assert.equal(midway.yaw, Math.PI);
  assert.equal(midway.pitch, .3);
  assert.equal(midway.speed, 10);
  assert.equal(track.sample(10000).x, 4);
  assert.equal(track.sample(10000).speed, 0);
});

test('remote histories are bounded and discard previous positions on resets or stalls', () => {
  const track = createTrack();
  for (let i = 0; i < 100; i++) track.push(i, { ...runner, x: i });
  assert.equal(track.sample(0).x, 94);
  track.push(101, { ...runner, resetId: 1 });
  assert.equal(track.sample(5100).x, 3);
  track.push(110, { ...runner, resetId: 1, x: 11 });
  assert.equal(track.sample(5300).x, 11);
});

// Record renderer calls without requiring WebGL or a DOM in the server suite.
function renderer() {
  class Object3D {
    position = { set() {} };
    scale = { set() {} };
    rotation = {};
    add() {}
    updateMatrixWorld() {}
  }
  class Matrix4 {
    makeScale() { return this; }
    setPosition() { return this; }
    multiplyMatrices() { return this; }
  }
  class Resource {
    constructor(options) { Object.assign(this, options); }
    dispose() { this.released = true; }
  }
  class InstancedMesh extends Resource {
    instanceMatrix = { setUsage() {} };
    instanceColor = {};
    constructor(geometry, material, capacity) { super({ geometry, material, capacity }); }
    setColorAt() {}
    setMatrixAt(i) { assert.ok(i < this.capacity); }
  }
  class Sprite extends Object3D {
    constructor(material) { super(); this.material = material; }
  }
  const THREE = { InstancedMesh, Object3D, Matrix4, Sprite, Color: class {}, MeshLambertMaterial: Resource,
    SpriteMaterial: Resource, CanvasTexture: Resource };
  const objects = new Set();
  const scene = { add: o => objects.add(o), remove: o => objects.delete(o) };
  return { THREE, scene, geo: new Resource(), now: () => 900, playerId: 'self', objects };
}

test('one batch for seven runners, hide nearby players and release owned resources only', t => {
  const game = renderer();
  const ctx = { measureText: () => ({ width: 100 }), fillRect() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  let now = 860;
  const remotes = createRemotes({ ...game, now: () => now, pingMs: 120 });
  const players = Array.from({ length: 7 }, (_, i) => ({ ...runner, id: String(i) }));
  players.push({ ...runner, id: 'self' });
  remotes.snapshot({ tick: 16, players });
  assert.equal(game.objects.size, 8);
  const [mesh, tag] = game.objects;
  const eye = { x: 0, y: 0, z: 0 };
  remotes.draw(eye);
  assert.equal(mesh.visible, true);
  assert.equal(tag.visible, true);
  const count = mesh.count;
  remotes.draw(runner);
  assert.equal(mesh.visible, false);
  assert.equal(tag.visible, false);
  assert.equal(remotes.toggle(), false);
  remotes.draw(eye);
  assert.equal(mesh.visible, false);
  assert.equal(remotes.toggle(), true);
  players[0].connected = false;
  players[1].x += 1;
  now = 960;
  remotes.snapshot({ tick: 18, players });
  now = 1010;
  const mid = remotes.sample('1').x;
  assert.ok(mid > 3.4 && mid < 3.6);
  now = 1040;
  assert.ok(remotes.sample('1').x > mid);
  remotes.draw(eye);
  assert.equal(mesh.count, count * 6 / 7);
  assert.ok(tag.material.released && tag.material.map.released);
  assert.equal(remotes.sample('0'), null);
  remotes.destroy();
  remotes.destroy();
  assert.equal(game.objects.size, 0);
  assert.ok(mesh.released && mesh.material.released);
  assert.ok(!game.geo.released);
});

test('shared playback absorbs repeating jitter and sheds the extra delay on a stable link', () => {
  const clock = createPlaybackClock(110);
  assert.equal(clock.sample(0), null);
  // Alternate normal 55 ms transit with an extra 55 ms every sixth update.
  let tick = 0, previous;
  for (let ms = 0; ms <= 12000; ms += 10) {
    const stamp = tick * 50;
    const age = stamp < 6000 && tick % 12 === 10 ? 110 : 55;
    if (stamp + age <= ms) {
      assert.ok(clock.observe(tick, stamp + age));
      tick += 2;
    }
    const cursor = clock.sample(ms);
    if (cursor === null) continue;
    assert.ok(cursor <= (tick - 2) * 50, 'no extrapolation');
    assert.equal(clock.sample(ms), cursor, 'same time for spectator and renderer');
    if (ms >= 1000) {
      assert.ok(cursor > previous, 'no jitter freeze or rewind');
      assert.ok(cursor - previous <= 12.001, 'bounded catch-up');
    }
    if (ms === 6000) assert.ok(ms - cursor > 190);
    if (ms === 12000) assert.ok(ms - cursor < 170);
    previous = cursor;
  }
});

test('late burst holds at the confirmed position, ignores stale ticks and recovers', () => {
  const clock = createPlaybackClock(100);
  clock.observe(20, 1050);
  clock.observe(22, 1150);
  for (let ms = 1150; ms <= 1650; ms += 10) clock.sample(ms);
  assert.equal(clock.sample(1660), 1100);
  for (let tick = 24; tick <= 34; tick += 2) clock.observe(tick, 1750);
  assert.equal(clock.observe(34, 1751), false);
  assert.equal(clock.observe(28, 1752), false);
  const recovery = clock.sample(1752);
  assert.ok(recovery >= 1400 && recovery < 1500);
  assert.equal(clock.sample(1751), recovery, 'small clock adjustment cannot rewind');
  assert.ok(clock.sample(1762) - recovery <= 12.001);
  clock.observe(100, 5050);
  assert.ok(clock.sample(5050) >= 4800, 'discard stale playback after tab suspension');
});

test('seven opponents recover together after a half-second delivery burst', () => {
  const clock = createPlaybackClock(100);
  const tracks = Array.from({length: 7}, () => createTrack(0));
  let tick = 0, previous;
  for (let ms = 50; ms <= 3500; ms += 10) {
    while (tick * 50 + 50 <= ms && (ms < 1150 || ms >= 1550)) {
      clock.observe(tick, ms);
      tracks.forEach((track, i) => track.push(tick, {...runner, x: i + tick / 4}));
      tick += 2;
    }
    const cursor = clock.sample(ms);
    if (ms >= 1550) {
      assert.ok(cursor > previous && cursor - previous <= 16.001);
      assert.ok(cursor <= (tick - 2) * 50);
      tracks.forEach((track, i) => {
        assert.ok(Math.abs(track.sample(cursor).x - i - cursor / 200) < 1e-6);
      });
    }
    if (ms === 3000) assert.ok(ms - cursor < 250);
    previous = cursor;
  }
});

test('a future countdown tick does not inflate the delay or move a respawn backwards', () => {
  const clock = createPlaybackClock(100);
  const track = createTrack(0);
  clock.observe(60, 0);
  track.push(60, runner);
  clock.observe(62, 3150);
  track.push(62, { ...runner, x: 4 });
  const mid = track.sample(clock.sample(3200)).x;
  assert.ok(mid > 3.3 && mid < 3.6);
  clock.observe(64, 3250);
  track.push(64, { ...runner, resetId: 1, x: 20 });
  assert.equal(track.sample(clock.sample(3250)).x, 20);
});
