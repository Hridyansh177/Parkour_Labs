import { anchors, runnerColors, runnerParts, runnerCapacity } from '../src/runner-designs.js';
import { items, makeTrail, drawAura } from '../src/cosmetics.js';
import { safeIdentity } from '../src/identity.js';
import { createRunnerMotion } from '../src/third-person.js';
import { TICK_RATE } from './protocol.js';

const STEP = 1000 / TICK_RATE;
const DELAY = 100;
const COLORS = [0x64e7cf, 0xffa766, 0xbfa3ff, 0x67bfff, 0xff7896, 0xe6cf66, 0x8dd873, 0xeb96ff];

// One presentation clock per race. Never feed this time into local prediction.
// At 10 snapshots/sec reserve one interval plus transit and a decaying jitter
// margin. A burst of queued messages should not consume the margin instantly.
export function createPlaybackClock(pingMs = 0) {
  const maxExtra = 150;
  let transit = Math.min(maxExtra, Math.max(0, (pingMs || 0) / 2));
  let margin = 0, newest = -Infinity, arrival = null;
  let cursor = null, lastFrame = null;
  function observe(tick, ms) {
    const stamp = tick * STEP;
    if (stamp <= newest) return false;
    const age = ms - stamp;
    // The countdown snapshot is stamped with a future start tick.
    if (age >= 0) {
      const elapsed = arrival === null ? 0 : Math.max(0, ms - arrival);
      const missed = newest === -Infinity ? 0 : Math.max(0, stamp - newest - DELAY);
      const excess = age - transit + missed;
      // Outliers grow headroom, not the underlying one-way latency estimate.
      transit += Math.max(-2, Math.min(2, (Math.min(age, maxExtra) - transit) * .1));
      margin = Math.max(0, margin - .025 * elapsed, Math.min(80, excess + 5));
      arrival = ms;
    }
    newest = stamp;
    return true;
  }
  function sample(ms) {
    if (newest === -Infinity) return null;
    const extra = Math.min(maxExtra, transit + Math.max(margin, Math.min(8, transit * .2)));
    const target = ms - DELAY - extra;
    if (cursor === null || ms - lastFrame > 500) {
      cursor = Math.min(newest, target);
    } else {
      const dt = Math.max(0, ms - lastFrame);
      // Slow playback slightly while filling the buffer. After starvation,
      // catch up gradually, skipping only history too old to replay smoothly.
      // Six 10 Hz samples retain half a second of real motion. Use that
      // history when packets arrive together while frames are still running.
      // After a render stall discard more backlog to get back in sync.
      const retained = dt > 80 ? 300 : 500;
      const backlog = target - cursor - dt;
      const rate = 1.2 + Math.min(.4, Math.max(0, backlog - 150) / 400);
      const next = Math.max(cursor + dt * .85, Math.min(target, cursor + dt * rate));
      cursor = Math.min(newest, Math.max(next, newest - retained));
    }
    lastFrame = Math.max(lastFrame ?? ms, ms);
    return cursor;
  }
  return { observe, sample };
}

// No extrapolation. Delayed snapshots stop at the last observed position.
export function createTrack(delay = DELAY) {
  const queue = [];
  const out = {};
  function push(tick, player) {
    const last = queue.at(-1);
    if (last && tick <= last.tick) return;
    if (last && (last.resetId !== player.resetId || last.falls !== player.falls || tick - last.tick > 6 ||
        Math.hypot(last.x - player.x, last.z - player.z) > 4)) {
      queue.length = 0;
    }
    const { x, y, z, yaw, pitch, pose, ground, resetId, falls, finished } = player;
    queue.push({ tick, x, y, z, yaw, pitch, pose, ground, resetId, falls, finished });
    if (queue.length > 6) queue.shift();
  }
  function sample(ms) {
    const t = (ms - delay) / STEP;
    while (queue.length > 1 && queue[1].tick <= t) queue.shift();
    const a = queue[0], b = queue[1] || a;
    if (!a) return null;
    const f = a === b ? 0 : Math.max(0, (t - a.tick) / (b.tick - a.tick));
    const dx = b.x - a.x, dz = b.z - a.z;
    const turn = b.yaw - a.yaw;
    out.x = a.x + f * dx;
    out.y = a.y + f * (b.y - a.y);
    out.z = a.z + f * dz;
    out.yaw = a.yaw + f * Math.atan2(Math.sin(turn), Math.cos(turn));
    out.pitch = a.pitch + f * (b.pitch - a.pitch);
    out.pose = a.pose;
    out.finished = a.finished;
    out.ground = a.ground ?? (a.y === b.y);
    const rate = a === b ? 0 : TICK_RATE / (b.tick - a.tick);
    out.speed = Math.hypot(dx, dz) * rate;
    out.vy = (b.y - a.y) * rate / TICK_RATE;
    return out;
  }
  return { push, sample };
}

function nameTag(THREE, name, color) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = 'bold 30px monospace';
  ctx.font = font;
  canvas.width = Math.min(512, Math.ceil(ctx.measureText(name).width) + 32);
  canvas.height = 48;
  ctx.font = font;
  ctx.fillStyle = '#09141ed9';
  ctx.fillRect(0, 0, canvas.width, 48);
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 6, 48);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, 16, 34, canvas.width - 26);
  const map = new THREE.CanvasTexture(canvas);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false }));
  tag.scale.set(canvas.width / 140, 48 / 140, 1);
  tag.visible = false;
  return tag;
}

// Reuse one rig across all racers. Only matrices and colors are copied to
// the shared draw call. Remote bodies never enter collision or targeting.
export function createRemotes({ THREE, scene, geo, now, playerId, roster = [], lowGraphics = () => false, pingMs = 0 }) {
  const playback = createPlaybackClock(pingMs);
  const runners = new Map();
  const looks = new Map(roster.map(p=>[p.id,safeIdentity(p.identity)]));
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const simple = lowGraphics();
  const colorSlots = [];
  const root = new THREE.Object3D(), bones = [];
  for (const [index, anchor] of anchors.entries()) {
    const joint = new THREE.Object3D();
    joint.position.set(...anchor);
    (index === 1 || index >= 4 ? bones[0] : root).add(joint);
    bones.push(joint);
  }
  const matrix = new THREE.Matrix4();
  const models = new Map(), fxColor = new THREE.Color();
  const skin = id => {
    if (!models.has(id)) models.set(id, runnerParts(id).map(({ bone, tint, w, h, d, x, y, z }) => ({
      bone: bones[bone], tint,
      local: new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y - (bone === 1 ? .235 : 0), z)
    })));
    return models.get(id);
  };
  const material = new THREE.MeshLambertMaterial({ transparent: true, opacity: .76, depthWrite: false });
  // Fade limbs near the camera without modifying the shared cube geometry.
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float runnerFade;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n runnerFade = smoothstep(0.45, 2.1, distance(instanceMatrix[3].xyz, cameraPosition));');
    shader.fragmentShader = 'varying float runnerFade;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.a *= runnerFade;');
  };
  const mesh = new THREE.InstancedMesh(geo, material, COLORS.length * (runnerCapacity + 12));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let visible = true, lastDraw = 0, destroyed = false;

  function remove(runner) {
    scene.remove(runner.tag);
    runner.tag.material.map.dispose();
    runner.tag.material.dispose();
  }
  function snapshot({ tick, players }) {
    if (destroyed || !playback.observe(tick, now())) return;
    for (const [index, player] of players.entries()) {
      if (player.id === playerId || player.connected === false || player.dnf) continue;
      let runner = runners.get(player.id);
      if (!runner) {
        if (runners.size >= COLORS.length) continue;
        const look = looks.get(player.id) ?? safeIdentity({model:'classic',color:COLORS[index % COLORS.length]});
        const model = simple ? 'classic' : look.model || 'courier';
        const parts = skin(model);
        const palette = runnerColors(model, look.color, items.find(i=>i.id===look.body)?.colors);
        const colors = parts.map(part => new THREE.Color(palette[part.tint]));
        const tag = nameTag(THREE, (look.prestige ? 'P' + look.prestige + ' · ' : '') + player.name, palette.body);
        scene.add(tag);
        const trail = !simple && items.find(i=>i.id===look.trail);
        const aura = !simple && items.find(i=>i.id===look.aura);
        runner = { tag, parts, colors, trail, aura, victory:look.pose, path:trail?makeTrail():null,
          track: createTrack(0), motion: createRunnerMotion() };
        runners.set(player.id, runner);
      }
      if (runner.resetId !== player.resetId) {
        runner.motion.reset();
        runner.path?.clear();
      }
      runner.resetId = player.resetId;
      runner.seen = tick;
      runner.track.push(tick, player);
    }
    for (const [id, runner] of runners) {
      if (runner.seen === tick) continue;
      remove(runner);
      runners.delete(id);
    }
  }

  let count, changed;
  function put(x,y,z,side,tint) {
    mesh.setMatrixAt(count, matrix.makeScale(side,side,side).setPosition(x,y,z));
    if (colorSlots[count] !== tint) {
      mesh.setColorAt(count, fxColor.setHex(tint));
      colorSlots[count] = tint;
      changed = true;
    }
    count++;
  }
  function draw(p) {
    if (!visible || destroyed) return;
    const ms = now(), dt = Math.min(.1, Math.max(0, (ms - lastDraw) / 1000));
    lastDraw = ms;
    count = 0;
    changed = false;
    const playTime = playback.sample(ms);
    for (const runner of runners.values()) {
      const s = runner.track.sample(playTime);
      const distance = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z);
      runner.tag.visible = distance > .85 && distance < 40;
      if (distance <= .85 || distance > 90) continue;
      const pose = runner.motion.sample(s, s.speed, s.pitch, dt, reduced?.matches);
      if (s.finished && runner.victory) {
        pose.rightArm = runner.victory === 'salute' ? 1.8 : 2.94;
        if (runner.victory === 'triumph') pose.leftArm = 2.94;
      }
      runner.tag.position.set(s.x, s.y + pose.height + .32, s.z);
      runner.tag.material.opacity = Math.min(1, (distance - .85) / 1.4);
      root.position.set(s.x + Math.sin(s.yaw) * pose.depth, s.y + pose.hip, s.z + Math.cos(s.yaw) * pose.depth);
      root.rotation.y = s.yaw;
      bones[0].rotation.x = pose.body;
      bones[1].rotation.x = pose.head - pose.body;
      bones[2].rotation.x = pose.leftLeg;
      bones[3].rotation.x = pose.rightLeg;
      bones[4].rotation.x = pose.leftArm - pose.body;
      bones[5].rotation.x = pose.rightArm - pose.body;
      root.updateMatrixWorld(true);
      const {parts,colors,aura,path,trail} = runner;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        mesh.setMatrixAt(count, matrix.multiplyMatrices(part.bone.matrixWorld, part.local));
        if (colorSlots[count] !== colors[i]) {
          mesh.setColorAt(count, colors[i]);
          colorSlots[count] = colors[i];
          changed = true;
        }
        count++;
      }
      if (distance < 2 || distance > 18 || reduced?.matches) continue;
      if (aura) drawAura(aura, ms, s, pose.height, put);
      if (path) {
        path.sample(ms, s.x, s.y, s.z, trail);
        const [life,drift,,size] = trail.motion;
        let remaining = 6;
        for (const point of path.points) {
          const age = (ms - point.born) / life;
          if (age >= 1) continue;
          put(point.x,point.y+age*drift,point.z,size*(1-age),point.color);
          if (!--remaining) break;
        }
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (count) mesh.instanceMatrix.needsUpdate = true;
    if (changed) mesh.instanceColor.needsUpdate = true;
  }
  function toggle() {
    visible = !visible;
    mesh.visible = false;
    for (const runner of runners.values()) runner.tag.visible = false;
    return visible;
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const runner of runners.values()) remove(runner);
    runners.clear();
    scene.remove(mesh);
    mesh.dispose?.();
    material.dispose();
  }
  function sample(id) {
    return runners.get(id)?.track.sample(playback.sample(now())) ?? null;
  }
  return { snapshot, draw, toggle, destroy, sample };
}
