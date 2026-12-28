import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { BUILD, PATH, VERSION } from '../protocol.js';
import { createService } from '../server.js';
import { renderSettings } from './render.js';

const GAME_HOST = 'hridyansh177.github.io';
const origin = 'https://' + GAME_HOST;

test('Render uses the provider port and requires an explicit game host', () => {
  assert.equal(renderSettings({ GAME_HOST }).port, 10000);
  assert.throws(() => renderSettings({}), /GAME_HOST/);
  assert.throws(() => renderSettings({ GAME_HOST: GAME_HOST + '/Parkour_Labs/' }), /GAME_HOST/);
  for (const PORT of ['', '0', '-1', '65536', '1e3', '80abc']) {
    assert.throws(() => renderSettings({ GAME_HOST, PORT }), /PORT/);
  }
  const { port, config } = renderSettings({ GAME_HOST, PORT: '12123' });
  assert.equal(port, 12123);
  assert.equal(config.bindHost, '0.0.0.0');
  assert.equal(config.ranked, false);
  assert.deepEqual(config.origins, new Set([origin]));
});

test('Pages can read health and open a private race socket on one port', async t => {
  const { config } = renderSettings({ GAME_HOST });
  const service = createService({ ...config, bindHost: '127.0.0.1' });
  t.after(() => service.close());
  const address = '127.0.0.1:' + await service.listen(0);
  const health = headers => fetch('http://' + address + '/health', { headers });
  const url = 'ws://' + address + PATH;
  assert.equal((await health()).status, 200);
  for (const other of [undefined, origin + '.example.com', 'http://' + GAME_HOST]) {
    const response = await health(other ? { origin: other } : {});
    assert.equal(response.headers.get('access-control-allow-origin'), null);
    await assert.rejects(once(new WebSocket(url, { origin: other }), 'open'), /403/);
  }
  const response = await health({ origin });
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal((await response.json()).build, BUILD);
  const socket = new WebSocket(url, { origin });
  await once(socket, 'open');
  socket.send(JSON.stringify({ v: VERSION, type: 'hello', build: BUILD }));
  assert.equal(JSON.parse((await once(socket, 'message'))[0]).type, 'welcome');
  service.drain();
  const draining = await health({ origin });
  assert.equal(draining.status, 503);
  assert.equal(draining.headers.get('access-control-allow-origin'), origin);
});
