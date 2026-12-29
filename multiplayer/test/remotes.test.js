import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrack, createRemotes } from '../remotes.js';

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
