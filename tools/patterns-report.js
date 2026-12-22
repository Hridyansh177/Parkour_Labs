// Pattern report: for every rank, every pattern it may use, seed '1' (design doc sections 3-5).
// Prints the steps and the engine-measured jump-tick window of each scored step. Reads only: no file output, no network.
// Run: npm run patterns
import {jumpTicks} from '../src/hardness.js';
import {RANK_TARGETS,RANK_PATTERNS,makePattern,rngFromSeed} from '../src/patterns.js';

const surface=s=>s==='ice'||s==='slime'?s:'stone';
const specOf=(steps,i)=>{const s=steps[i];return{gap:s.gap,rise:s.rise||0,width:s.width,depth:s.length??(s.surface==='ice'?4:2),
  shift:s.shift||0,startSurface:i?surface(steps[i-1].surface):'stone',landSurface:surface(s.surface)}};
const tickMemo=new Map();
const ticksOf=(steps,i)=>{const spec=specOf(steps,i),k=JSON.stringify(spec);
  if(!tickMemo.has(k))tickMemo.set(k,jumpTicks(spec));return tickMemo.get(k)};
const obstacle=o=>o.kind==='wall'
  ? `wall gap lateral=${o.lateral} length=${o.length} width=${o.width} height=${o.height} top+${o.topAbove}`
  : `ceiling ${o.anchor} clearance=${o.clearance} length=${o.length} width=${o.width}`;
const stepLine=(s,i)=>{const fields=[`gap ${s.gap}`,`rise ${s.rise||0}`,`width ${s.width}`,`shift ${s.shift||0}`,
  `surface ${s.surface||'stone'}`];if(s.obstacles?.length)fields.push(s.obstacles.map(obstacle).join(' + '));
  return `  step ${i+1}: ${fields.join(' | ')}`};

console.log('Patterns for every rank (seed 1). A scored step is one whose gap was measured with jumpTicks;');
console.log('wall and ceiling steps cannot be measured by the straight-jump model and are graded by routeReachable instead.\n');

for(const rank of Object.keys(RANK_TARGETS)){
  const t=RANK_TARGETS[rank];
  console.log(`── ${rank} (window ${t.min}..${t.max} ticks, pixel share ${t.pixelShare}, bias ${t.bias}${t.top?`, top ${t.top}`:''}) ──`);
  let jumps=0,scored=0,lo=Infinity,hi=-Infinity;
  for(const id of RANK_PATTERNS[rank]){
    const p=makePattern(id,rngFromSeed('1'),rank);
    const ticks=p.scored.map(i=>ticksOf(p.steps,i));
    jumps+=p.steps.length;scored+=ticks.length;
    for(const x of ticks){lo=Math.min(lo,x);hi=Math.max(hi,x)}
    console.log(`${id} | ${p.steps.length} jumps | technique ${p.techniques.join(',')} | scored ${p.scored.length?p.scored.map(i=>i+1).join(','):'-'}`);
    p.steps.forEach((s,i)=>console.log(stepLine(s,i)));
    console.log(`  ticks: ${ticks.length?ticks.join(', '):'- (wall/ceiling checked with routeReachable)'}\n`);
  }
  console.log(`${rank}: ${RANK_PATTERNS[rank].length} patterns | ${jumps} jumps | ${scored} scored | ticks ${scored?lo+'..'+hi:'-'}\n`);
}
