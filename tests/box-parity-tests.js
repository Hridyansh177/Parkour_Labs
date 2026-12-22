// The parity gate: every existing course must behave bit-identically on the array oracle and a BoxWorld.
// Each course is driven from its start and every checkpoint with identical seeded random input; any drift in a
// numeric state field, support identity, or tick event fails the phase. Run: node tests/box-parity-tests.js
import {PROFILE,createState,tick,sweep} from '../src/physics.js';
import {BoxWorld} from '../src/box-world.js';
import {buildCourse} from '../src/course-builder.js';
import {COURSES,LIBRARY_COURSES} from '../src/courses.js';
import {TRAINING_COURSES} from '../src/training-courses.js';
import {DEV_COURSES} from '../src/dev-courses.js';
import {collisionCases} from './collision-fixtures.js';
import {generateRemix,RANKS} from '../src/remix.js';
import {createRuntime} from '../src/mechanics.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};

const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
function mulberry32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// ── every existing world, with the runtime's ladder panels / trapdoor colliders ──
const worlds=[];
function addWorld(category,course){
  const compiled=buildCourse(course),rt=createRuntime(compiled);
  worlds.push({category,course,compiled,arr:rt.world.solids(),vox:BoxWorld.fromSolids(rt.world.solids()),env:rt.env});
}
for(const c of COURSES)addWorld('campaign',c);
for(const c of LIBRARY_COURSES)addWorld('library',c);
for(const c of TRAINING_COURSES)addWorld('training',c);
for(const c of DEV_COURSES)addWorld('dev',c);
for(const difficulty of RANKS)for(const seed of ['1','2','3'])addWorld('remix',generateRemix({seed,difficulty}).course);
ok('all 42 collision fixtures retained',collisionCases.length===42);
for(const course of collisionCases)addWorld('fixture',course);

const startsOf=w=>[w.compiled.start,...w.compiled.checkpoints].filter(Boolean)
  .map((p,i)=>({name:i?`checkpoint ${i}`:'start',x:p.x,y:p.y+.001,z:p.z}));

const NUM=['x','y','z','vx','vy','vz','fallDistance','jcd'];
const FLAGS=['ground','sprint','pose','lastHit','lastMinor'];
function diffState(a,b,arr){
  for(const k of NUM)if(!Object.is(a[k],b[k]))return `${k}: array=${a[k]} box=${b[k]}`;
  for(const k of FLAGS)if(a[k]!==b[k])return `${k}: array=${a[k]} box=${b[k]}`;
  const ia=arr.indexOf(a.on),ib=arr.indexOf(b.on);
  if((a.on&&a.on.id)!==(b.on&&b.on.id)||ia!==ib)return `on: array=${a.on&&a.on.id}@${ia} box=${b.on&&b.on.id}@${ib}`;
  return null;
}
function diffEvent(a,b){
  for(const k of ['jumped','landed','bounced','fell'])if(a[k]!==b[k])return `${k}: array=${a[k]} box=${b[k]}`;
  if(!Object.is(a.landSpeed,b.landSpeed))return `landSpeed: array=${a.landSpeed} box=${b.landSpeed}`;
  return null;
}
let eventBad=null,totalTicks=0,aboveTicks=0;

// Same seeded input for both states: fields re-rolled every 3-12 ticks, yaw drifts every 20-60 ticks.
// Falling into the void is compared like every other tick, then both states respawn at the start so the
// gate spends its ticks on geometry instead of on an empty column. The rng keeps running, so inputs stay
// seeded and both worlds stay in lockstep.
function drive(w,start,seed,ticks){
  const rng=mulberry32(hash(seed));
  let a=createState(start.x,start.y,start.z),b=createState(start.x,start.y,start.z);
  const inp={f:false,b:false,l:false,r:false,jump:false,sneak:false,sprintKey:false,yaw:0};
  let reroll=0,yawLeft=0;
  for(let i=0;i<ticks;i++){
    if(reroll<=0){
      inp.f=rng()<.5;inp.b=rng()<.15;inp.l=rng()<.15;inp.r=rng()<.15;
      inp.jump=rng()<.30;inp.sneak=rng()<.15;inp.sprintKey=rng()<.60;
      reroll=3+Math.floor(rng()*10);
    }
    reroll--;
    if(yawLeft<=0){inp.yaw+=(rng()*2-1)*.3;yawLeft=20+Math.floor(rng()*41)}
    yawLeft--;
    const ea=tick(a,inp,w.arr,PROFILE,w.env),eb=tick(b,inp,w.vox,PROFILE,w.env);
    totalTicks++;
    const ed=diffEvent(ea,eb);
    if(ed&&!eventBad)eventBad=`${w.course.id} from ${start.name}, tick ${i}: ${ed}`;
    const d=diffState(a,b,w.arr);
    if(d)return `tick ${i}: ${d}`;
    if(a.y>=PROFILE.voidY)aboveTicks++;
    else{a=createState(start.x,start.y,start.z);b=createState(start.x,start.y,start.z)}
  }
  return null;
}

// ── 1,500 ticks from the start and every checkpoint ──
for(const w of worlds)for(const st of startsOf(w)){
  const bad=drive(w,st,`${w.course.id}:${st.name}`,1500);
  ok(`parity: ${w.course.id} from ${st.name} 1500 ticks: every numeric state field strictly equal every tick`,!bad,bad||'');
}
ok('parity: the event object returned by tick ({jumped,landed,landSpeed,bounced,fell}) is deepEqual every tick',!eventBad,eventBad||'');

// ── 5,000 random sweep() queries on the five largest worlds ──
const large=[...worlds].sort((a,b)=>b.arr.length-a.arr.length).slice(0,5);
for(const w of large){
  const rng=mulberry32(hash(`${w.course.id}:sweep`)),B=w.compiled.bounds;
  let bad=null;
  for(let i=0;i<5000&&!bad;i++){
    const x=B.min.x-1+rng()*(B.max.x-B.min.x+2);
    const y=B.min.y-2+rng()*(B.max.y-B.min.y+4);
    const z=B.min.z-1+rng()*(B.max.z-B.min.z+2);
    const dx=(rng()*2-1)*8,dy=(rng()*2-1)*8,dz=(rng()*2-1)*8;
    const A=sweep(w.arr,x,y,z,dx,dy,dz),V=sweep(w.vox,x,y,z,dx,dy,dz);
    for(const k of ['x','y','z','dx','dy','dz'])
      if(!Object.is(A[k],V[k])){bad=`query ${i} from (${x},${y},${z}) by (${dx},${dy},${dz}): ${k} array=${A[k]} box=${V[k]}`;break}
  }
  ok(`parity: ${w.course.id} 5,000 random sweep() queries match`,!bad,bad||'');
}

// ── seam cases on five courses: x = 0.0 / 0.5 / 1.0 and every platform edge, 100 ticks each ──
const remixHalf=worlds.find(w=>w.category==='remix'&&w.compiled.solids.some(s=>
  [s.x-s.w/2,s.x+s.w/2,s.z-s.d/2,s.z+s.d/2].some(v=>!Number.isInteger(v))));
const seamWorlds=[];
for(const w of[worlds.find(w=>w.course.id==='first'),remixHalf,worlds.find(w=>w.category==='library'),
  worlds.find(w=>w.category==='training'),worlds.find(w=>w.category==='fixture'),...worlds])
  if(w&&!seamWorlds.includes(w)&&seamWorlds.length<5)seamWorlds.push(w);
for(const w of seamWorlds){
  const p=w.compiled.start,points=[0,.5,1].map(x=>({name:`x=${x}`,x,y:p.y+.001,z:p.z}));
  for(const s of w.compiled.solids.filter(s=>s.kind==='platform')){
    const y=s.y+.001;
    points.push({name:`${s.id} minX edge`,x:s.x-s.w/2,y,z:s.z});
    points.push({name:`${s.id} maxX edge`,x:s.x+s.w/2,y,z:s.z});
    points.push({name:`${s.id} minZ edge`,x:s.x,y,z:s.z-s.d/2});
    points.push({name:`${s.id} maxZ edge`,x:s.x,y,z:s.z+s.d/2});
  }
  let bad=null,checked=0;
  for(const pt of points){
    const d=drive(w,pt,`${w.course.id}:seam:${pt.name}`,100);
    checked++;
    if(d){bad=`${pt.name}: ${d}`;break}
  }
  ok(`parity: ${w.course.id} seam cases (x=0.0/0.5/1.0 and every platform edge, ${checked} starts, 100 ticks each)`,!bad,bad||'');
}

// ── performance: the box world must not lose the point of the index ──
{const w=large[0],start=w.compiled.start;
 const bench=(world,ticks)=>{
   const s=createState(start.x,start.y+.001,start.z);
   const inp={f:true,b:false,l:false,r:false,jump:true,sneak:false,sprintKey:true,yaw:0};
   const t0=performance.now();
   for(let i=0;i<ticks;i++)tick(s,inp,world,PROFILE,w.env);
   return(performance.now()-t0)/ticks;
 };
 bench(w.arr,200);bench(w.vox,200); // warm both paths so the comparison is JIT-for-JIT
 const arr=bench(w.arr,3000),box=bench(w.vox,3000);
 ok('perf: BoxWorld tick is not more than 3x slower than the array tick on the largest course',box<=arr*3,
   `${w.course.id}: array ${arr.toFixed(4)} ms/tick, box ${box.toFixed(4)} ms/tick (${(box/arr).toFixed(2)}x)`);
}

// ── coverage: the gate must mostly compare geometry, not empty falls ──
const pct=totalTicks?aboveTicks/totalTicks*100:0;
ok('parity coverage: at least 60% of compared ticks happen above the void line',pct>=60,
  `${aboveTicks}/${totalTicks} ticks above void = ${pct.toFixed(1)}%`);

console.log(`\n${pass} passed, ${fail} failed (box parity tests)`);process.exit(fail?1:0);
