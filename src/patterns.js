// Pattern generator: short runs of steps aimed at a measured jump-tick window (design doc sections 3-5).
// Pure data -> data: no DOM, no Three.js, no randomness beyond the seeded RNG. Gaps come from the real engine
// (src/hardness.js), so a pattern can only be as hard as the jump-tick experiment says it is.
import {jumpTicks} from './hardness.js';
import {routeReachable} from './remix.js';

// Jump-tick windows per rank; pixelShare = minimum share of scored jumps that are exactly 1 tick.
// bias = chance of taking a gap from the hard (larger-gap / fewer-tick) half of the window; top = only the N largest gaps.
// A two-gap window puts both gaps in the hard half; they are both at the 1-tick end, and one forced gap kills variety.
export const RANK_TARGETS={
  Beginner:     {min:3,max:5,pixelShare:0,  bias:0},
  Intermediate: {min:2,max:4,pixelShare:0,  bias:.3},
  Advanced:     {min:1,max:3,pixelShare:.10,bias:.5},
  Expert:       {min:1,max:2,pixelShare:.20,bias:.6},
  Master:       {min:1,max:2,pixelShare:.30,bias:.75},
  Insane:       {min:1,max:1,pixelShare:.70,bias:.9},
  Nightmare:    {min:1,max:1,pixelShare:.90,bias:1,top:2}};
const TOP_PATTERNS=['precision-line','zigzag','climb-and-drop','narrow-chain','ice-chain','neo-series','slab-rise-short',
  'head-hitter-run','slab-drop-reach','slab-climb','slab-ceiling'];
// Which patterns a rank may use. Written out in full so the ladder is visible without chasing spreads.
export const RANK_PATTERNS={
  Beginner:     ['precision-line','zigzag','climb-and-drop'],
  Intermediate: ['precision-line','zigzag','climb-and-drop','narrow-chain','ice-chain','neo-series','slab-rise-short'],
  Advanced:     ['precision-line','zigzag','climb-and-drop','narrow-chain','ice-chain','neo-series','slab-rise-short','head-hitter-run','slab-drop-reach','slab-climb'],
  Expert:       TOP_PATTERNS,
  Master:       TOP_PATTERNS,
  Insane:       TOP_PATTERNS,
  Nightmare:    TOP_PATTERNS};
// Minimum distinct technique tags a course of this rank must contain (used when Remix is rebuilt).
export const RANK_TECHNIQUES={Beginner:1,Intermediate:2,Advanced:3,Expert:4,Master:5,Insane:5,Nightmare:6};
const TAGS={
  'precision-line':'precision',zigzag:'strafe','climb-and-drop':'height','narrow-chain':'narrow','ice-chain':'ice',
  'neo-series':'neo','head-hitter-run':'head-hitter','slab-drop-reach':'slab-drop','slab-rise-short':'slab-rise',
  'slab-climb':'slab-climb','slab-ceiling':'slab-ceiling'};
// Seconds per jump for [bronze,silver,gold]. Guesses to be tuned by the author after playing.
const PACE={
  flat:[3.6,2.6,1.9],climb:[4.2,3.0,2.2],obstacle:[4.5,3.2,2.4],narrow:[4.8,3.4,2.5]};
export const PATTERN_PACE={
  'precision-line':PACE.flat,zigzag:PACE.flat,'ice-chain':PACE.flat,
  'climb-and-drop':PACE.climb,'slab-drop-reach':PACE.climb,'slab-rise-short':PACE.climb,'slab-climb':PACE.climb,
  'neo-series':PACE.obstacle,'head-hitter-run':PACE.obstacle,'slab-ceiling':PACE.obstacle,
  'narrow-chain':PACE.narrow};

// ───────────────────────────── seeded RNG ─────────────────────────────
// Same string hash + mulberry32 as src/remix.js, so a pattern seed is stable no matter which module owns it.
function hashSeed(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
const mulberry32=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const rngFromSeed=seed=>mulberry32(hashSeed(String(seed))());

// ───────────────────────────── Task 1: the gap finder ─────────────────────────────
// Every gap 1.0..6.0 on the 0.1 lattice whose engine-measured jump-tick count is inside [min,max]. The cache matters:
// one pattern asks for the same window many times, and each measurement is a full 40-tick sweep of the engine.
// Entries keep their tick count so the per-step runs can be checked without measuring again.
const gapCache=new Map();
function measuredGaps({rise=0,width=3,depth=3,shift=0,startSurface='n',landSurface='n',sprint=true}={}){
  const key=[rise,width,depth,shift,startSurface,landSurface,sprint?1:0].join('|');
  const hit=gapCache.get(key);if(hit)return hit;
  const out=[];
  for(let i=10;i<=60;i++){
    const gap=i/10;
    out.push({gap,ticks:jumpTicks({gap,rise,width,depth,shift,startSurface,landSurface,sprint})});
  }
  gapCache.set(key,out);return out;
}
export function gapsForTicks({min,max,rise=0,width=3,depth=3,shift=0,startSurface='n',landSurface='n',sprint=true}={}){
  return measuredGaps({rise,width,depth,shift,startSurface,landSurface,sprint})
    .filter(e=>e.ticks>=min&&e.ticks<=max).map(e=>e.gap);
}
// The plan's fixed 1..2 window for the slab patterns still has to respect a gentler rank window (Intermediate 2..4).
const windowFor=(rank,lo,hi)=>({min:Math.max(lo,RANK_TARGETS[rank].min),max:Math.min(hi,RANK_TARGETS[rank].max)});
const need=(gaps,what)=>{if(!gaps.length)throw new Error(`no gap for ${what}`);return gaps};
const entriesFor=(spec,target)=>measuredGaps(spec).filter(e=>e.ticks>=target.min&&e.ticks<=target.max);
const maxRunFor=rank=>rank==='Insane'||rank==='Nightmare'?3:2;
const widthsFor=rank=>rank==='Beginner'?[3,4]:[2,3];

// ───────────────────────────── Task 2: the patterns ─────────────────────────────
const round1=x=>Math.round(x*10)/10;
const jumpCount=rng=>3+Math.floor(rng()*4);         // every pattern is 3-6 jumps
const pick=(rng,a)=>a[Math.floor(rng()*a.length)];
function shuffled(rng,a){const o=a.slice();for(let i=o.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[o[i],o[j]]=[o[j],o[i]]}return o}
const flat=(gap,extra)=>({gap,width:3,length:3,...extra});
const slab=(gap,rise)=>({gap,rise,height:.5,width:3,length:3});
// Pick from the hard half with probability bias, or from the top N gaps; `run` forces an easier gap after a 1-tick run.
function pickEntry(rng,entries,target,{run,maxRun,avoid}={}){
  let pool=entries;
  if(run!==undefined&&run>=maxRun){
    const easier=pool.filter(e=>e.ticks>1);if(!easier.length)return null;pool=easier;
  }
  let narrowed;
  if(target.top)narrowed=pool.slice(Math.max(0,pool.length-target.top));
  else{
    // The hard half is at least two gaps when the window has two, so a 2-gap window is not a single forced choice.
    const n=pool.length,hardN=Math.max(2,Math.floor(n/2)),soft=pool.slice(0,Math.max(0,n-hardN)),hard=pool.slice(Math.max(0,n-hardN));
    narrowed=rng()<target.bias&&hard.length?hard:(soft.length?soft:pool);
  }
  if(!narrowed.length)narrowed=pool;
  let cand=narrowed;
  if(avoid!==undefined){
    const alt=narrowed.filter(e=>e.gap!==avoid);if(alt.length)cand=alt;
    else{const all=pool.filter(e=>e.gap!==avoid);if(all.length)cand=all}
  }
  return pick(rng,cand);
}
// A pattern that stops early (the 1-tick run cap) can otherwise end with every scored gap equal. Change one
// scored step to another gap from its own window; never to a harder-to-chain 1-tick gap when the common gap was easier.
function vary(steps,choices,rng,target){
  if(choices.length<3)return;
  const gaps=choices.map(c=>steps[c.index].gap);
  if(new Set(gaps).size>1)return;
  const common=gaps[0],commonTicks=choices[0].ticks;
  for(const c of choices.slice().reverse()){
    const allowed=target?.top?c.entries.slice(Math.max(0,c.entries.length-target.top)):c.entries;
    const alt=allowed.filter(e=>e.gap!==common&&(commonTicks===1||e.ticks>1));
    if(alt.length){steps[c.index].gap=pick(rng,alt).gap;return}
  }
}

// ───────────────────────────── obstacle patterns (route search, not jumpTicks) ─────────────────────────────
// The jump-tick model is a straight jump at a clear landing; it cannot see a wall or a ceiling. These steps are
// graded by the same physics search Remix uses: the largest gap in 2.0..3.6 that the engine can actually route,
// minus the rank's safety slack (never below 2.0).
const SLACK={Beginner:.8,Intermediate:.8,Advanced:.5,Expert:.3,Master:.1,Insane:.05,Nightmare:0};
const probeCourse=steps=>({id:'pattern-probe',name:'pattern probe',difficulty:'Advanced',category:'course',estimate:'1 min',
  medals:[30,20,10],requires:[],techniques:[],sections:[{id:'main',steps:[...steps,{gap:2,width:3,length:3,role:'finish'}]}]});
const routeCache=new Map();
function routeOK(steps,sprint=true){
  const key=`${sprint?1:0}|${JSON.stringify(steps)}`;
  if(!routeCache.has(key))routeCache.set(key,routeReachable(probeCourse(steps),{sprint}).ok);
  return routeCache.get(key);
}
function obstacleStep(id,gap,width,i,side){
  if(id==='neo-series'){const s=side*(i%2?-1:1);
    return{gap,shift:s,width:3,obstacles:[{kind:'wall',anchor:'gap',lateral:s,length:1,width:1,height:6,topAbove:2}]}}
  if(id==='head-hitter-run')return{gap,width,length:6,
    obstacles:[{kind:'ceiling',anchor:'platform',clearance:2,length:3,width}]};
  return{gap,width:3,length:3,
    obstacles:[{kind:'ceiling',anchor:'platform',clearance:2.5,length:3,width:3}]};
}
const obstacleSteps=(id,gap,n,side)=>Array.from({length:n},(_,i)=>obstacleStep(id,gap,4,i,side));
const maxGapCache=new Map();
function obstacleGap(id,n,side,rank,sprint=true){
  const key=`${id}|${n}|${side}|${sprint?1:0}`;
  if(!maxGapCache.has(key)){
    let max=null;
    for(let i=36;i>=20;i--){const gap=i/10;if(routeOK(obstacleSteps(id,gap,n,side),sprint)){max=gap;break}}
    maxGapCache.set(key,max);
  }
  const max=maxGapCache.get(key);
  if(max===null)throw new Error(`no reachable gap for ${id} (${n} steps)`);
  return Math.max(2,round1(max-SLACK[rank]));
}
const gapRange=rankGap=>{const hi=Math.round(rankGap*10),lo=Math.max(20,hi-3),out=[];for(let k=lo;k<=hi;k++)out.push(k/10);return out};

// ───────────────────────────── the pattern builders ─────────────────────────────
// Every builder returns {steps,scored}; a rest step is a wide platform after a 1-tick run and is never scored.
function buildPrecision(t,rng,rank,{sprint=true}={}){
  const n=jumpCount(rng),widths=widthsFor(rank),maxRun=maxRunFor(rank),steps=[],choices=[];
  let run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    // Alternate a setup pad and a one-block target. Keep one width draw per step.
    const width=pick(rng,rank==='Master'&&i%2?[1]:widths);
    const entries=need(entriesFor({...t,width,sprint},t),'precision-line');
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(steps.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push(flat(e.gap,{width}));choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
  }
  vary(steps,choices,rng,t);
  return{steps,scored:steps.map((_,i)=>i)};
}
function buildZigzag(t,rng,rank,{sprint=true}={}){
  const n=jumpCount(rng),widths=widthsFor(rank),maxRun=maxRunFor(rank),steps=[],choices=[];
  const max=rank==='Beginner'||rank==='Intermediate'?2:3,s=1+Math.floor(rng()*max);
  let sign=rng()<.5?1:-1,run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    const width=pick(rng,widths),shift=sign*s;
    const entries=need(entriesFor({...t,width,shift,sprint},t),'zigzag');
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(steps.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push(flat(e.gap,{shift,width}));choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
    sign=-sign;
  }
  vary(steps,choices,rng,t);
  return{steps,scored:steps.map((_,i)=>i)};
}
function buildClimbAndDrop(t,rng,rank,{sprint=true}={}){
  const hard=rank==='Insane'||rank==='Nightmare',n=Math.min(jumpCount(rng),hard?5:6),drop=rng()<.5?-1:-2,maxRun=maxRunFor(rank);
  const steps=[],scored=[],choices=[];let run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    if(hard&&run>=maxRun){steps.push({gap:2,width:5,length:4});run=0}
    const rise=i%2?drop:1,entries=need(entriesFor({...t,rise,sprint},t),'climb-and-drop');
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(scored.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push(flat(e.gap,{rise}));scored.push(steps.length-1);choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
  }
  vary(steps,choices,rng,t);
  return{steps,scored};
}
function buildNarrow(t,rng,rank,{sprint=true}={}){
  const n=jumpCount(rng),maxRun=maxRunFor(rank),steps=[];
  const entries=need(entriesFor({...t,width:1,depth:1,sprint},t).filter(e=>e.gap>=2),'narrow-chain'); // sprint overshoots shorter hops onto a 1x1
  let run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    let order=shuffled(rng,entries);
    if(run>=maxRun){
      const easier=order.filter(e=>e.ticks>1);
      if(!easier.length){if(steps.length>=3)break;order=shuffled(rng,entries)}else order=easier;
    }
    if(i===n-1&&allSame&&first!==null){
      const diff=order.filter(e=>e.gap!==first);
      if(diff.length)order=[...diff,...order.filter(e=>e.gap===first)];
    }
    // Keep the course's finish reachable too: a 1x1 landing is only real if the next jump can leave it.
    const chosen=order.map(e=>({e,step:{gap:e.gap,width:1,length:1}})).find(x=>routeOK([...steps,x.step],sprint));
    if(!chosen)throw new Error('narrow-chain: no reachable gap in the window');
    steps.push(chosen.step);run=chosen.e.ticks===1?run+1:0;
    if(first===null)first=chosen.step.gap;else if(chosen.step.gap!==first)allSame=false;
  }
  return{steps,scored:steps.map((_,i)=>i)};
}
function buildIce(t,rng,rank,{sprint=true}={}){
  const hard=rank==='Insane'||rank==='Nightmare',n=Math.min(jumpCount(rng),hard?5:6),maxRun=maxRunFor(rank);
  const steps=[],scored=[],choices=[];let run=0,first=null,allSame=true,prevSurface='n';
  for(let i=0;i<n;i++){
    if(hard&&run>=maxRun){steps.push({gap:2,width:5,length:4});run=0;prevSurface='n'}
    // The first take-off is the course's stone start; every ice platform is 6 deep so the ice experiment applies.
    const entries=need(entriesFor({...t,width:3,depth:6,startSurface:prevSurface,landSurface:'ice',sprint},t),'ice-chain');
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(scored.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push({gap:e.gap,width:3,length:6,surface:'ice'});scored.push(steps.length-1);choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;prevSurface='ice';
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
  }
  vary(steps,choices,rng,t);
  return{steps,scored};
}
function buildSlabDrop(t,rng,rank,{sprint=true}={}){
  const hard=rank==='Insane'||rank==='Nightmare',maxRun=maxRunFor(rank);
  const entries=need(entriesFor({min:1,max:1,rise:-.5,width:3,depth:3,sprint},{min:1,max:1}).filter(e=>e.gap>4),'slab-drop-reach');
  const n=Math.min(jumpCount(rng),hard?5:4),steps=[],scored=[],choices=[];
  let run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    // The 0.5 drop is always a 1-tick jump, so a wide full-block drop is the rest step.
    if(run>=maxRun){steps.push({gap:4.1,rise:-1,width:5,length:4});run=0}
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(scored.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push(slab(e.gap,-.5));scored.push(steps.length-1);choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
  }
  vary(steps,choices,rng,t);
  return{steps,scored};
}
function buildSlabRise(rank,rng,{sprint=true}={}){
  const t=RANK_TARGETS[rank],w=windowFor(rank,1,2),hard=rank==='Insane'||rank==='Nightmare',maxRun=maxRunFor(rank);
  const entries=need(entriesFor({...w,rise:.5,width:3,depth:3,sprint},w),'slab-rise-short');
  const n=Math.min(jumpCount(rng),hard?5:6),steps=[],scored=[],choices=[];
  let run=0,first=null,allSame=true;
  for(let i=0;i<n;i++){
    if(hard&&run>=maxRun){steps.push({gap:2,width:5,length:4});run=0}
    let e=pickEntry(rng,entries,t,{run,maxRun,avoid:i===n-1&&allSame&&first!==null?first:undefined});
    if(!e){if(scored.length>=3)break;e=pickEntry(rng,entries,t,{})}
    steps.push(slab(e.gap,.5));scored.push(steps.length-1);choices.push({index:steps.length-1,entries,ticks:e.ticks});
    run=e.ticks===1?run+1:0;
    if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
  }
  vary(steps,choices,rng,t);
  return{steps,scored};
}
function buildSlabClimb(rank,rng,{sprint=true}={}){
  const t=RANK_TARGETS[rank],w=windowFor(rank,1,2),hard=rank==='Insane'||rank==='Nightmare',maxRun=maxRunFor(rank);
  const up=need(entriesFor({...w,rise:.5,width:3,depth:3,sprint},w),'slab-climb slab');
  const full=need(entriesFor({...w,rise:1,width:3,depth:3,sprint},w),'slab-climb full');
  const pairs=2+Math.floor(rng()*2); // 4 or 6 jumps: slab then full block, repeated
  const totalScored=hard?(pairs===2?3:5):pairs*2,steps=[],scored=[],choices=[];
  let run=0,first=null,allSame=true;
  for(let p=0;p<pairs;p++){
    for(const [entries,rise] of [[up,.5],[full,1]]){
      // At Insane/Nightmare every climb step is 1 tick: the second pair's full block becomes the wide rest step.
      if(hard&&p===1&&rise===1){steps.push({gap:2.5,rise:1,width:5,length:4});run=0;continue}
      let e=pickEntry(rng,entries,t,{run,maxRun,
        avoid:scored.length===totalScored-1&&allSame&&first!==null?first:undefined});
      if(!e){if(scored.length>=3)break;e=pickEntry(rng,entries,t,{})}
      steps.push(slab(e.gap,rise));scored.push(steps.length-1);choices.push({index:steps.length-1,entries,ticks:e.ticks});
      run=e.ticks===1?run+1:0;
      if(first===null)first=e.gap;else if(e.gap!==first)allSame=false;
    }
  }
  vary(steps,choices,rng,t);
  return{steps,scored};
}
function buildObstacle(id,t,rng,rank,{sprint=true}={}){
  const n=jumpCount(rng),side=id==='neo-series'?(rng()<.5?1:-1):0;
  const rankGap=obstacleGap(id,n,side,rank,sprint),cands=gapRange(rankGap),steps=[];
  let first=null,allSame=true;
  for(let i=0;i<n;i++){
    let order=shuffled(rng,cands);
    if(i===n-1&&allSame&&first!==null){
      const diff=order.filter(g=>g!==first);
      if(diff.length)order=[...diff,...order.filter(g=>g===first)];
    }
    const step=order.map(gap=>obstacleStep(id,gap,4,i,side)).find(s=>routeOK([...steps,s],sprint));
    if(!step)throw new Error(`${id}: no reachable gap in the rank window`);
    steps.push(step);
    if(first===null)first=step.gap;else if(step.gap!==first)allSame=false;
  }
  return{steps,scored:[]};
}

const walkCache=new Map();
function canWalk(id,rank){
  const key=`${rank}|${id}`;if(walkCache.has(key))return walkCache.get(key);
  let ok=false;
  for(const seed of ['walk-a','walk-b']){
    try{makePattern(id,rngFromSeed(seed),rank,{sprint:false});ok=true;break}catch{}
  }
  walkCache.set(key,ok);return ok;
}
// Accepted forms: patternIds(), patternIds(rank), patternIds({rank,sprint}), patternIds(rank,{sprint}).
// Without a rank, the walking form is the union over every rank that allows the pattern.
export function patternIds(rankOrOpts={},opts={}){
  const isObj=rankOrOpts&&typeof rankOrOpts==='object';
  const rank=isObj?rankOrOpts.rank:typeof rankOrOpts==='string'?rankOrOpts:undefined;
  const sprint=isObj?(rankOrOpts.sprint??true):(opts.sprint??true);
  if(rank&&!RANK_PATTERNS[rank])throw new Error(`unknown rank "${rank}"`);
  const base=rank?RANK_PATTERNS[rank]:Object.keys(TAGS);
  if(sprint)return base.slice();
  return base.filter(id=>{
    const ranks=rank?[rank]:Object.keys(RANK_TARGETS).filter(r=>RANK_PATTERNS[r].includes(id));
    return ranks.some(r=>canWalk(id,r));
  });
}
export function makePattern(id,rng,rank='Beginner',{sprint=true}={}){
  if(!RANK_PATTERNS[rank]?.includes(id))throw new Error(`pattern "${id}" is not allowed for ${rank}`);
  const t=RANK_TARGETS[rank];
  let r;
  switch(id){
    case 'precision-line': r=buildPrecision(t,rng,rank,{sprint});break;
    case 'zigzag': r=buildZigzag(t,rng,rank,{sprint});break;
    case 'climb-and-drop': r=buildClimbAndDrop(t,rng,rank,{sprint});break;
    case 'narrow-chain': r=buildNarrow(t,rng,rank,{sprint});break;
    case 'ice-chain': r=buildIce(t,rng,rank,{sprint});break;
    case 'slab-drop-reach': r=buildSlabDrop(t,rng,rank,{sprint});break;
    case 'slab-rise-short': r=buildSlabRise(rank,rng,{sprint});break;
    case 'slab-climb': r=buildSlabClimb(rank,rng,{sprint});break;
    case 'neo-series': case 'head-hitter-run': case 'slab-ceiling':
      r=buildObstacle(id,t,rng,rank,{sprint});break;
    default: throw new Error(`unknown pattern "${id}"`);
  }
  return{id,steps:r.steps,techniques:[TAGS[id]],scored:r.scored};
}
