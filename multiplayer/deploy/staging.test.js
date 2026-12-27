import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { graph } from '../../scripts/build-release.js';
import { BUILD, PATH, VERSION } from '../protocol.js';
import { createService } from '../server.js';
import { writeAssets } from './assets.js';
import { settings, shutdown } from './service.js';

test('edge files match the browser graph and never reuse dirty output', t => {
  const dir = mkdtempSync(fileURLToPath(new URL('./stage-', import.meta.url)));
  t.after(() => rmSync(dir, { recursive: true }));
  const root = join(dir, 'public');
  writeAssets(root);
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(root.length + 1).split(sep).join('/'));
  assert.deepEqual(files.sort(), [...graph(['index.html','editor.html']).keys()].sort());
  assert.ok(files.includes('multiplayer/lobby.js'));
  assert.ok(!files.some(f => /server\.js|deploy\/|package\.json|assets\.json|node_modules/.test(f)));
  assert.throws(() => writeAssets(root), { code: 'EEXIST' });
});

test('staging accepts one HTTPS origin, disables ranked and drains before closing', async t => {
  for (const host of ['', 'https://game.example', 'a/b', 'a.example:8080', '*', '127.0.0.1']) {
    assert.throws(() => settings(host));
  }
  const config = settings('game.example');
  assert.equal(config.ranked, false);
  assert.deepEqual(config.origins, new Set(['https://game.example']));
  const service = createService({ ...config, bindHost: '127.0.0.1' });
  t.after(() => service.close());
  const port = await service.listen(0);
  const origin = 'http://127.0.0.1:' + port;
  const url = 'ws://127.0.0.1:' + port + PATH;
  assert.equal((await fetch(origin + '/health')).status, 200);
  const missing = new WebSocket(url);
  await assert.rejects(once(missing, 'open'), /403/);
  const bad = new WebSocket(url, { origin: 'https://other.example' });
  await assert.rejects(once(bad, 'open'), /403/);
  const socket = new WebSocket(url, { origin: 'https://game.example' });
  await once(socket, 'open');
  socket.send(JSON.stringify({ v: VERSION, build: BUILD, type: 'hello' }));
  assert.equal(JSON.parse((await once(socket, 'message'))[0]).type, 'welcome');
  socket.send(JSON.stringify({ v: VERSION, type: 'queue', account: 'stage' }));
  assert.equal(JSON.parse((await once(socket, 'message'))[0]).status, 'disabled');
  service.drain();
  assert.equal((await fetch(origin + '/health')).status, 503);
  await shutdown(service);
});
