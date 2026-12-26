// Optional local launcher. The normal game server never imports the room service.
import { once } from 'node:events';
import { server } from '../scripts/serve.js';
import { createService } from './server.js';

const rooms = createService({ ranked: true });
try {
  await rooms.listen();
  for (const port of [8080, 8081]) {
    try {
      server.listen(port, '127.0.0.1');
      await once(server, 'listening');
      console.log('Parkour Lab · http://localhost:' + port + '/ · Open Multiplayer in two tabs to try private rooms.');
      break;
    } catch (error) {
      if (error.code !== 'EADDRINUSE' || port === 8081) throw error;
    }
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
    server.close();
    rooms.close();
  });
} catch (error) {
  await rooms.close();
  if (error.code !== 'EADDRINUSE') throw error;
  console.error('Port ' + error.port + ' is busy. Close the other local preview or multiplayer service and try again.');
  process.exitCode = 1;
}
