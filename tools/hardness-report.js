// Jump-tick window report for every playable course (design doc section 3). Reads only: no file output, no network.
// Run: npm run hardness
import {courseReport} from '../src/hardness.js';
import {COURSES,LIBRARY_COURSES} from '../src/courses.js';
import {TRAINING_COURSES} from '../src/training-courses.js';
import {generateRemix,RANKS} from '../src/remix.js';

const pct=(n,d)=>d?`${Math.round(n/d*100)}%`:'-';
const med=v=>v===null?'-':Number.isInteger(v)?String(v):v.toFixed(1);
const measured=r=>r.steps.filter(s=>s.ticks!==null).map(s=>s.ticks);
const line=(c,r)=>{const t=measured(r),tight=t.filter(x=>x<=2).length;
  return `${c.id} | ${c.difficulty} | ${r.jumpCount} | ${r.min??'-'} | ${med(r.median)} | ${r.pixelCount} | ${pct(tight,r.jumpCount)}`};

function print(title,courses){
  console.log(`\n── ${title} ──`);
  console.log('id | difficulty | jumps | min | median | pixel(1-tick) | <=2 ticks');
  const ticks=[];
  for(const c of courses){const r=courseReport(c);ticks.push(...measured(r));console.log(line(c,r))}
  return ticks;
}
function summary(title,s){
  s=s.slice().sort((a,b)=>a-b);
  const median=s.length?(s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2):null;
  const tight=s.filter(t=>t<=2).length,pixel=s.filter(t=>t===1).length,impossible=s.filter(t=>t===0).length;
  console.log(`${title}: ${s.length} jumps | min ${s[0]??'-'} | median ${med(median)} | pixel ${pixel} | <=2 ${pct(tight,s.length)} | impossible ${impossible}`);
}

console.log('Jump-tick windows measured with the real engine: how many take-off ticks (0..39) still land the jump.');
console.log('Fewer ticks = harder. A 0-tick jump is impossible; the <=2 column counts 0-, 1- and 2-tick jumps.');

const campaign=print('Campaign',COURSES);
const library=print('Library',LIBRARY_COURSES);
const training=print('Training',TRAINING_COURSES);

const remixes=RANKS.slice(0,5).map(d=>generateRemix({seed:'1',difficulty:d}).course);
const remix=print('Remix (seed 1, first five ranks)',remixes);

// Pooled per-category summary: the same jump-tick unit for every jump in the category.
console.log('\n── Summary ──');
summary('Campaign',campaign);
summary('Library',library);
summary('Training',training);
summary('Remix',remix);
