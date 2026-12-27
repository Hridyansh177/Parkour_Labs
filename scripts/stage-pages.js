// A fresh directory prevents stale files from entering the Pages artifact.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { graph } from './build-release.js';

const release = new URL('./release/', import.meta.url);
const site = new URL('../_site/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('scripts/assets.json', release), 'utf8'));
const files = graph(['index.html', 'editor.html']);
if (JSON.stringify([...files.keys()].sort()) !== JSON.stringify(manifest)) {
  throw Error('Release manifest is stale. Run npm run build first.');
}
mkdirSync(site);
for (const [name, source] of files) {
  const data = readFileSync(new URL(name, release));
  if (!data.equals(Buffer.from(source))) throw Error('Stale release file ' + name);
  const file = new URL(name, site);
  mkdirSync(new URL('.', file), { recursive: true });
  // Pages has no WebSocket backend, including when served on a custom domain.
  const output = name === 'index.html' ? data.toString().replace('<html ', '<html data-static-pages ') : data;
  writeFileSync(file, output, { flag: 'wx' });
}
console.log('Staged', files.size, 'public assets for GitHub Pages');
