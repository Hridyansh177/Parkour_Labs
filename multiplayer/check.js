import { connect, sampleClock } from './client.js';
import { PATH } from './protocol.js';

const url = 'ws://127.0.0.1:' + (process.env.MULTIPLAYER_PORT ?? 8787) + PATH;
const clients = [];
try {
  clients.push(await connect(url));
  clients.push(await connect(url));
  const samples = await Promise.all(clients.map(sampleClock));
  for (const [i, { welcome }] of clients.entries()) {
    const { rttMs, offsetMs } = samples[i];
    console.log('Client', i + 1, welcome.build, welcome.tickRate + ' Hz',
      'round trip', rttMs.toFixed(2) + ' ms', 'clock offset', offsetMs.toFixed(2) + ' ms');
  }
} finally {
  await Promise.all(clients.map(c => c.close()));
}
