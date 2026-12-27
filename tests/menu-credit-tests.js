import assert from 'node:assert/strict';
import {browserSource} from './browser-source.js';

const html=browserSource('html','menus');
for(const name of ['menu','trialMenu','remixMenu']){
 const template=html.split('function '+name+'(')[1].split('ov.innerHTML=`')[1].split('`;')[0];
 assert.ok(template.includes('${menuCredit}'),name+' includes creator credit');
}
const footer=html.match(/<footer class="credit">[\s\S]*?<\/footer>/)[0];
assert.match(footer,/<a href="https:\/\/github.com\/Hridyansh177" target="_blank" rel="noopener noreferrer">Hridyansh Sethi<\/a>/);
console.log('4 menu credit checks passed');

const beat=html.match(/@media\(prefers-reduced-motion:no-preference\)\s*\{\s*\.credit:has\(a:hover,a:focus-visible\) svg\{[^}]+\}/);
assert.ok(beat?.[0].includes('animation:creditBeat'),'name hover and keyboard focus trigger the heart when motion is allowed');
assert.ok(html.includes('@keyframes creditBeat'));
console.log('2 heartbeat checks passed');
assert.ok(footer.endsWith('Hridyansh Sethi</a></footer>'),'both names share the heartbeat link with no trailing surname');
console.log('Surname check passed');
