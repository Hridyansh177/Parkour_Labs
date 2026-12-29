import { pathToFileURL } from 'node:url';
import { runService, settings } from './service.js';

export function renderSettings({ GAME_HOST, PORT = '10000' }) {
  if (!/^[1-9]\d{0,4}$/.test(PORT) || Number(PORT) > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }
  return { config: { ...settings(GAME_HOST), healthCors: true }, port: Number(PORT) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { config, port } = renderSettings(process.env);
  // Free instances use Render's default 30 seconds. Reserve five for socket cleanup.
  await runService(config, port, 25000);
}
