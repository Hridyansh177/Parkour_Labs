import test from 'node:test';
import assert from 'node:assert/strict';
import { graph } from '../../scripts/build-release.js';

test('solo startup and the game release exclude the multiplayer service', () => {
  const startup = graph(['index.html'], true);
  for (const [file, source] of startup) {
    assert.ok(!file.startsWith('multiplayer/'));
    assert.doesNotMatch(source, /\bnew\s+(?:window\.)?WebSocket\s*\(|\/v1\/play\b/, file);
  }
  const release = graph(['index.html', 'editor.html']);
  assert.deepEqual([...release.keys()].filter(f => f.startsWith('multiplayer/')).sort(),
    ['client.js','course.js','lobby.css','lobby.js','prediction.js','preview.js','protocol.js','remotes.js','simulation.js','view.js'].map(f => 'multiplayer/' + f));
  assert.ok(![...release.keys()].some(f => f.startsWith('node_modules/')));
});
