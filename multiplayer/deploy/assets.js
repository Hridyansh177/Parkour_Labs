import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { graph } from '../../scripts/build-release.js';

// Copy only the browser graph into a fresh directory. The node release also
// contains server helpers and a manifest, which must stay off the edge.
export function writeAssets(root) {
  const files = graph(['index.html', 'editor.html']);
  mkdirSync(root);
  for (const [name, text] of files) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, { flag: 'wx' });
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) writeAssets('/public');
