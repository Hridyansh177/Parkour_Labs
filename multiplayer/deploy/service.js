import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createService } from '../server.js';

export function settings(host) {
  if (!host || host.length > 253 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) {
    throw new Error('Set GAME_HOST to a lowercase DNS hostname without a port or scheme.');
  }
  return { bindHost: '0.0.0.0', requireOrigin: true, origins: new Set(['https://' + host]), ranked: false };
}

// Compose leaves 16 minutes. Allow a full Trials race plus loading time.
export async function shutdown(service, graceMs = 950000) {
  const deadline = performance.now() + graceMs;
  service.drain();
  while (service.active() && performance.now() < deadline) await delay(500);
  if (service.active()) console.warn('Drain deadline reached. Closing unfinished races.');
  await service.close();
}

export async function runService(config, port, graceMs) {
  const service = createService(config);
  await service.listen(port);
  console.log('Private races ready on port %d. Ranked disabled.', port);
  let stopping;
  const stop = () => { stopping ??= shutdown(service, graceMs); };
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runService(settings(process.env.GAME_HOST), 8787);
}
