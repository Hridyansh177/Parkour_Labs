// Remix: endless seeded courses built from the measured patterns in src/patterns.js.
// Pure data -> data (no DOM, no Three.js). The same (seed, difficulty, options) always gives the same course.
//
// Pipeline
//   1. Pick 3-7 patterns from the rank's allowed list, never the same twice in a row, with enough distinct techniques.
//   2. Build each pattern at the rank's jump-tick window, optionally MIRROR it (seeded).
//   3. Join them with rest platforms (connectors, a checkpoint in the middle) and a finish platform.
//   4. VALIDATE the whole course against the real engine: schema, technique floor, course pixel share, and a physics
//      search that every consecutive platform pair has a reachable jump. A course that fails is discarded and the next
//      deterministic attempt for the same seed is tried, so a seed always maps to one valid course.
//
// Slabs are half-block platforms: `height:.5` with a half-block `rise`. 1.18.1 step height is 0.6, so a 0.5 rise can be
// walked up without jumping, while a half-block drop or a mid-air landing on a slab is a different judgement from a full block.
import {normalizeCourse,buildCourse,validateCourse,defaultLength} from './course-builder.js';
import {createState,tick,bounds} from './physics.js';
import {COURSES} from './courses.js';
import {TRAINING_COURSES} from './training-courses.js';
import {jumpTicks} from './hardness.js';
import {makePattern,patternIds,RANK_PATTERNS,RANK_TECHNIQUES,RANK_TARGETS,PATTERN_PACE} from './patterns.js';

import {RANKS,MODIFIERS,MODIFIER_IDS,randomSeed,runRules} from './remix-rules.js';
export {RANKS,MODIFIERS,MODIFIER_IDS,randomSeed,runRules};
const MOD_CODE={noSprint:'ns',noSneak:'nk',timeAttack:'ta',threeLives:'l3',noCheckpoints:'nc',oneLife:'ol',goldOrBust:'gb'};
const MAX_ATTEMPTS=40;
// Insane/Nightmare need a few more deterministic retries because their pixel-share floor is high.
const HARD_ATTEMPTS={5:60,6:90};

// ───────────────────────────── seeded RNG ─────────────────────────────
function hashSeed(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
const mulberry32=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rngFor=str=>mulberry32(hashSeed(str)());
const pick=(rng,a)=>a[Math.floor(rng()*a.length)];
function shuffled(rng,a){const o=a.slice();for(let i=o.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[o[i],o[j]]=[o[j],o[i]]}return o}

// ───────────────────────────── whole-course reachability (physics search) ─────────────────────────────
const gridPts=(p,inset,n)=>{const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({
  x:p.x-p.w/2+inset+(p.w-2*inset)*(n===1?.5:i/(n-1)),z:p.z-p.d/2+inset+(p.d-2*inset)*(n===1?.5:j/(n-1))});return out};
// Probe layouts never move. Keep full boxes and source order, including ties at seams.
// Index only the long axis. A query spanning strips uses the original list once.
export function probeWorld(solids){
  const strips=new Map(),all=solids.map((src,seq)=>{
    const [minX,maxX,minY,maxY,minZ,maxZ]=bounds(src);
    return {minX,maxX,minY,maxY,minZ,maxZ,src,seq};
  });
  const empty=[];
  for(const box of all){
    const first=Math.floor(box.minZ/8),last=Math.floor(box.maxZ/8);
    if(last-first>512||!Number.isSafeInteger(last)||!Number.isSafeInteger(first)){strips.clear();break}
    for(let i=first;i<=last;i++){
      if(!strips.has(i))strips.set(i,[]);
      strips.get(i).push(box);
    }
  }
  return {
    query(b){
      const hits=[],i=Math.floor(b.minZ/8);
      const list=strips.size&&i===Math.floor(b.maxZ/8)?strips.get(i)||empty:all;
      for(const p of list)if(b.maxZ>p.minZ&&b.minZ<p.maxZ&&b.maxX>p.minX&&b.minX<p.maxX&&b.maxY>p.minY&&b.minY<p.maxY)hits.push(p);
      return hits;
    },
    columnPieces(x,z){
      const hits=[],list=strips.size?strips.get(Math.floor(z/8))||empty:all;
      for(const p of list)if(x>=p.minX&&x<p.maxX&&z>=p.minZ&&z<p.maxZ)hits.push(p);
      return hits;
    }
  };
}
function pairReachable(A,B,world,sprint){
  const v=sprint?.28:.216; // arrival speed: sprint vs walk
  // Probe the facing edges first, retaining the full grid for awkward jumps.
  const near=p=>(a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z);
  const targets=gridPts(B,.4,3).sort(near(A));
  for(const st of gridPts(A,.4,3).sort(near(B)))for(const tg of targets){
    const dx=tg.x-st.x,dz=tg.z-st.z,D=Math.hypot(dx,dz);if(D<.2)continue;
    // All later takeoffs share the exact same run-up. Branch before the jump tick.
    const run=createState(st.x,A.y+.001,st.z);run.ground=true;run.on=A;run.sprint=sprint;run.vx=dx/D*v;run.vz=dz/D*v;
    for(let jumpAt=0;jumpAt<=24;jumpAt++){
      const s={...run};
      for(let t=jumpAt;t<80;t++){
        const yaw=Math.atan2(-(tg.x-s.x),-(tg.z-s.z));
        tick(s,{yaw,f:true,sprintKey:sprint,jump:t===jumpAt},world);
        if(s.ground&&s.on===B)return true;
        if(s.y<-8)break}
      if(jumpAt===24)break;
      tick(run,{yaw:Math.atan2(-(tg.x-run.x),-(tg.z-run.z)),f:true,sprintKey:sprint},world);
      if(run.ground&&run.on===B)return true;
      if(run.y<-8)break}}
  return false}
export function routeReachable(def,{sprint=true,firstFailure=false}={}){
  const b=buildCourse(def),R=b.solids.filter(p=>p.kind==='platform'),bad=[],world=probeWorld(b.solids);
  for(let i=0;i<R.length-1;i++){const A=R[i],B=R[i+1];
    if(B.y-A.y>1.25||A.y-B.y>4)continue;
    if(!pairReachable(A,B,world,sprint)){
      bad.push(`${A.id}->${B.id}`);if(firstFailure)break}}
  return{ok:bad.length===0,bad}
}

// ───────────────────────────── transforms ─────────────────────────────
const clone=o=>JSON.parse(JSON.stringify(o));
const flipTurn=t=>t===undefined?t:({left:'right',right:'left','-90':'90','90':'-90'}[String(t)]??t);
export function mirrorSteps(steps){
  return steps.map(s=>{const c=clone(s);
    if(c.shift)c.shift=-c.shift;
    if(c.turn!==undefined)c.turn=flipTurn(c.turn);
    for(const o of c.obstacles||[])if(o.lateral)o.lateral=-o.lateral;
    return c})}

// ───────────────────────────── assembly ─────────────────────────────
const SLAB_PATTERNS=new Set(['slab-drop-reach','slab-rise-short','slab-climb','slab-ceiling']);
const BASE_COUNT=[3,4,4,5,5,6,6];
const connector=(checkpoint)=>checkpoint?{gap:2,width:5,length:4,role:'checkpoint'}:{gap:2,width:4,length:4};
// Short offset landings between measured patterns. Leave room to line up the next long jump.
function linkSteps(rank,cp,k,mirror,sprint){
  if(cp||!sprint||(rank!==1&&rank!==6))return [connector(cp)];
  const hard=rank===6,side=mirror&&k%2?-1:1,width=hard?1:2;
  const link=[{gap:2,width,length:hard?1:2,shift:side},{gap:1,width,length:1,shift:-side}];
  if(hard)link.push({gap:2,width,length:1,shift:-side});
  link.push({gap:2,width:3,length:3});
  return link;
}
const FINISH={gap:2,width:6,length:6,role:'finish'};
const surfaceCode=s=>s==='ice'||s==='slime'?s:'stone';
// A pattern's scored steps are the ones the jump-tick experiment measured; obstacle patterns are route-graded instead.
function stepTicks(step,prevSurface,sprint){
  return jumpTicks({gap:step.gap,rise:step.rise||0,width:step.width,
    depth:step.length??defaultLength(step.role||'normal',step.surface||'stone'),
    shift:step.shift||0,sprint,startSurface:prevSurface,landSurface:surfaceCode(step.surface)});
}
// Enough distinct patterns first, so the rank's technique floor is guaranteed; later slots may repeat a pattern.
function pickPatterns(rng,pool,rank){
  const n=BASE_COUNT[rank]+(rng()<.5?1:0),need=RANK_TECHNIQUES[rank];
  if(pool.length<need)return null;
  const bag=shuffled(rng,pool),ids=bag.slice(0,Math.min(need,n)),used=new Set(ids);
  while(ids.length<n){
    const last=ids.at(-1),fresh=pool.filter(id=>id!==last&&!used.has(id));
    const cand=fresh.length?fresh:pool.filter(id=>id!==last);
    if(!cand.length)return null;
    const id=pick(rng,cand);ids.push(id);used.add(id);
  }
  return ids;
}
export function assemble(rng,{rank,sprint,mirror,slabs,jitter}){
  const name=RANKS[rank],base=sprint?RANK_PATTERNS[name]:patternIds(name,{sprint:false});
  const pool=slabs?base:base.filter(id=>!SLAB_PATTERNS.has(id));
  const ids=pickPatterns(rng,pool,rank);if(!ids)return null;
  const steps=[],scored=[],spans=[],techniques=new Set();let restCount=0,cps=0;
  const mid=Math.floor(ids.length/2);
  for(let k=0;k<ids.length;k++){
    if(k>0){
      const cp=k===mid||(ids.length>=5&&k===ids.length-1&&cps===0);
      const link=linkSteps(rank,cp,k,mirror,sprint);
      if(cp)cps++;steps.push(...link);restCount+=link.length;
    }
    const id=ids[k],p=makePattern(id,jitter?rng:()=>0,name,{sprint});
    let st=mirror&&rng()<.5?mirrorSteps(p.steps):p.steps.map(clone);
    const baseIndex=steps.length;
    steps.push(...st);
    scored.push(...p.scored.map(i=>baseIndex+i));
    // Rest steps are the wide landing platforms inside a pattern; obstacle patterns have no scored steps at all.
    if(p.scored.length)restCount+=st.length-p.scored.length;
    spans.push({id,jumps:st.length,start:baseIndex});
    techniques.add(p.techniques[0]);
  }
  if(cps===0)return null;
  steps.push(FINISH);
  const ticks=scored.map(i=>stepTicks(steps[i],i&&steps[i-1].surface?surfaceCode(steps[i-1].surface):'stone',sprint));
  const oneTick=ticks.filter(t=>t===1).length;
  const stats={scored:scored.length,ticks,oneTick,pixelShare:scored.length?oneTick/scored.length:1,
    meanTicks:scored.length?ticks.reduce((a,b)=>a+b,0)/scored.length:0};
  return{steps,scored,patterns:ids,techniques:[...techniques].sort(),spans,restCount,stats};
}

const slug=s=>String(s).trim().replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'')||'0';
export const modsKey=mods=>MODIFIER_IDS.filter(m=>mods&&mods[m]).map(m=>MOD_CODE[m]).join('');
export function remixId(seed,difficulty,mods={},opts={}){
  const flags=`${opts.mirror===false?'':'m'}${opts.slabs===false?'':'s'}${opts.jitter===false?'':'j'}`;
  return `remix-${difficulty[0].toLowerCase()}-${slug(seed)}-${flags||'x'}${modsKey(mods)?'-'+modsKey(mods):''}`}

export function generateRemix({seed,difficulty='Intermediate',mods={},mirror=true,slabs=true,jitter=true}={}){
  const rank=RANKS.indexOf(difficulty);if(rank<0)throw new Error(`unknown difficulty "${difficulty}"`);
  if(seed===undefined||seed==='')throw new Error('a seed is required');
  const sprint=!mods.noSprint,id=remixId(seed,difficulty,mods,{mirror,slabs,jitter});
  const attempts=HARD_ATTEMPTS[rank]??MAX_ATTEMPTS,goldScale=rank===6?.68:rank===5?.8:1;
  const mult=MODIFIER_IDS.reduce((m,k)=>m*(mods[k]?MODIFIERS[k].medalMult:1),1);
  for(let attempt=0;attempt<attempts;attempt++){
    const rng=rngFor(`${id}#${attempt}`);
    const r=assemble(rng,{rank,sprint,mirror,slabs,jitter});if(!r)continue;
    if(r.techniques.length<RANK_TECHNIQUES[difficulty])continue;
    if(r.stats.pixelShare+1e-9<RANK_TARGETS[difficulty].pixelShare)continue;
    // Medals: each pattern's jumps at its pace, plus the rest/connector platforms, then modifier and gold scaling.
    let [b,s,g]=[0,1,2].map(i=>Math.max(8,Math.round((r.spans.reduce((t,sp)=>t+sp.jumps*PATTERN_PACE[sp.id][i],0)+r.restCount*2.5)*mult)));
    s=Math.min(s,b-2);
    if(goldScale<1)g=Math.max(8,Math.round(g*goldScale));
    g=Math.min(g,s-2);
    const course=normalizeCourse({
      id,name:`Remix ${difficulty} #${seed}`,difficulty,category:'course',estimate:`${Math.max(1,Math.round(b/45))} min`,
      medals:[b,s,g],requires:[],techniques:[],
      description:`Seed ${seed} · ${difficulty}${modsKey(mods)?' · '+MODIFIER_IDS.filter(m=>mods[m]).map(m=>MODIFIERS[m].label).join(', '):''}`,
      sections:[{id:'main',steps:r.steps}]});
    if(validateCourse(course).length)continue;
    if(!routeReachable(course,{sprint,firstFailure:true}).ok)continue;
    return{course,attempt,patterns:r.patterns,techniques:r.techniques,scored:r.scored,stats:r.stats,spans:r.spans,mods:{...mods},options:{mirror,slabs,jitter}}}
  throw new Error(`no valid remix for seed "${seed}" (${difficulty}) after ${attempts} attempts`)}

// Classic Remix uses the original hand-built segments and shares the physics validator above.
function weighted(rng,items,wf){const ws=items.map(wf),sum=ws.reduce((a,b)=>a+b,0);let r=rng()*sum;for(let i=0;i<items.length;i++){r-=ws[i];if(r<=0)return items[i]}return items.at(-1)}

// ───────────────────────────── jump envelope (engine-measured, cached) ─────────────────────────────
// Same experiment as tests/physics-tests.js: the longest edge-to-edge gap a player can clear onto a 3x3 landing `dy` higher.
function crosses(gap,sprint,dy){
  const A={x:0,y:0,z:0,w:6,d:6,t:'n'},B={x:0,y:dy,z:-3-gap-1.5,w:3,d:3,t:'n'},W=[A,B];
  for(let th=-1.6;th>=-3.2;th-=.02){const s=createState(0,0,2.6);let jumped=false;
    for(let t=0;t<90;t++){const go=!jumped&&s.z<=th;tick(s,{yaw:0,f:true,sprintKey:sprint,jump:go},W);if(go)jumped=true;
      if(s.ground&&s.on===B)return true;if(s.y<-5)break}}
  return false}
const envCache=new Map();
function maxGap(sprint,dy){
  const k=`${sprint?1:0}|${dy}`;if(envCache.has(k))return envCache.get(k);
  let g=1;while(crosses(g+.1,sprint,dy)&&g<8)g=+(g+.1).toFixed(2);
  envCache.set(k,g);return g}
// Per-rank safety margin below the measured jump envelope. Insane/Nightmare deliberately sit close to the true limit.
const HARD_MARGIN={5:{sprint:.2,walk:.15},6:{sprint:.08,walk:.05}};
export const marginFor=(rank,sprint)=>rank>=5?HARD_MARGIN[rank][sprint?'sprint':'walk']:(sprint?.5:.3);
// Largest gap a step may use. Rises above one block cannot be jumped. Drops follow the campaign rule (flat limit + 0.4).
function gapLimit(dy,sprint,margin){
  if(dy>1)return 0;
  const lim=dy<0?Math.min(maxGap(sprint,dy),maxGap(sprint,0)+.4):maxGap(sprint,dy);
  return lim-(margin??(sprint?.5:.3))}
// A step is fine when its gap is inside the margin. Slime launches and obstacle steps are judged by the physics search instead.
function stepOK(step,prevSurface,sprint,margin){
  if(!(step.width>=1)||!(step.gap>=1))return false;
  if(prevSurface==='slime'||step.surface==='slime')return true;
  return step.gap<=gapLimit(step.rise||0,sprint,margin)}

// Small seeded nudges to obstacle-free steps (gap, width, shift by one block). The caller re-validates every changed step.
export function jitterSteps(steps,rng,p=.3){
  return steps.map(s=>{
    if(s.obstacles?.length||rng()>p)return s;
    const c=clone(s),kind=pick(rng,['gap','width','shift']),d=rng()<.5?-1:1;
    if(kind==='gap')c.gap=Math.max(1,c.gap+d);
    else if(kind==='width')c.width=Math.min(6,Math.max(1,c.width+d));
    else c.shift=Math.max(-3,Math.min(3,(c.shift||0)+d));
    return c})}
// Turn one plain step into a half-block slab and put the next step back on the original level, so later geometry is unchanged.
export function slabifySteps(steps,rng,p=.4){
  const out=steps.map(clone);
  if(out.length<2||rng()>p)return out;
  const cands=[];for(let i=0;i<out.length-1;i++)if(!out[i].obstacles?.length&&!out[i+1].obstacles?.length&&out[i].surface!=='slime')cands.push(i);
  if(!cands.length)return out;
  const i=pick(rng,cands),up=rng()<.5?.5:-.5;
  out[i].rise=(out[i].rise||0)+up;out[i].height=.5;
  out[i+1].rise=(out[i+1].rise||0)-up;
  return out}
// Hard-mode-only transform: narrow/shorter landings, gaps nearer the measured limit, zigzag/corner steps, ice and more slabs.
// A changed step is kept only when it still passes stepOK with the rank's margin; the caller re-checks the whole course.
export function hardenSteps(steps,rng,{sprint=true,margin}={}){
  const m=margin??(sprint?.5:.3),out=steps.map(clone);
  for(let i=0;i<out.length;i++){
    const s=out[i];
    if(s.obstacles?.length||s.surface==='slime'||(i&&out[i-1].surface==='slime')||out[i+1]?.surface==='slime')continue;
    if(rng()>.82)continue;
    const c=clone(s),minW=sprint?1:2,minL=sprint?1:2;
    if(c.width>minW&&rng()<.8)c.width=Math.max(minW,c.width-(rng()<.45?1:2));
    if(c.length>minL&&rng()<.7)c.length=Math.max(minL,c.length-(rng()<.45?1:2));
    const roomy=c.width>=2&&c.length>=2;
    const turn=roomy&&c.turn===undefined&&rng()<.1;if(turn)c.turn=rng()<.5?'left':'right';
    // Keep tiny landings on the source gap; roomy landings can sit close to the measured limit.
    if(!turn&&roomy&&rng()<.72){const lim=gapLimit(c.rise||0,sprint,m);
      if(lim>=1&&c.gap<lim){const t=Math.min(lim,c.gap+(rng()<.35?2:1));c.gap=Math.max(1,Math.floor(t*100)/100-.01)}}
    if(rng()<.6){const d=rng()<.5?-1:1;c.shift=Math.max(-3,Math.min(3,(c.shift||0)+d))}
    if((c.surface||'stone')==='stone'&&roomy&&rng()<.25)c.surface='ice';
    if(c.height===undefined&&rng()<.35)c.height=.5;
    if(stepOK(c,i?out[i-1].surface:'stone',sprint,m))out[i]=c;
  }
  // Second slab pass: the whole array is re-validated because slabify changes two rises.
  const sl=slabifySteps(out,rng,.55);
  if(sl.every((s,i)=>stepOK(s,i?sl[i-1].surface:'stone',sprint,m)))return sl;
  return out}

// ───────────────────────────── hand-authored slab segments ─────────────────────────────
// These are the only new geometry in Remix; everything else is recombined from existing courses.
const SLAB=(over)=>({width:3,length:3,height:.5,...over});
export const SLAB_SEGMENTS=[
  {id:'slab-stairs',   rank:0,steps:[SLAB({gap:1,rise:.5}),SLAB({gap:1,rise:.5}),SLAB({gap:1,rise:.5}),{gap:2,rise:-1.5,width:3,length:3}]},
  {id:'slab-hops',     rank:1,steps:[SLAB({gap:2,rise:.5,width:2,length:2,shift:1}),{gap:2,rise:-.5,width:2,length:2,shift:-1},SLAB({gap:2,rise:.5,width:2,length:2,shift:1}),{gap:2,rise:-.5,width:3,length:3}]},
  {id:'slab-sprint',   rank:1,steps:[SLAB({gap:2,rise:.5}),{gap:3,rise:-.5,width:3,length:2},SLAB({gap:2,rise:.5,width:2,length:2}),{gap:3,rise:-.5,width:3,length:3}]},
  {id:'slab-narrow',   rank:2,steps:[SLAB({gap:2,rise:.5,width:1,length:2}),{gap:2,rise:-.5,width:1,length:2},SLAB({gap:2,rise:.5,width:1,length:2}),{gap:2,rise:-.5,width:3,length:3}]},
  {id:'slab-ice',      rank:2,steps:[SLAB({gap:2,rise:.5,surface:'ice',length:4}),{gap:3,rise:-.5,width:2,surface:'ice',length:4},SLAB({gap:2,rise:.5,width:2,surface:'ice',length:4}),{gap:3,rise:-.5,width:3,length:3}]},
  {id:'slab-drops',    rank:2,steps:[{gap:3,rise:-.5,width:3,length:2},{gap:3,rise:-.5,width:2,length:2},{gap:3,rise:-.5,width:2,length:2},{gap:2,rise:1,width:3,length:3}]},
  {id:'slab-ceiling',  rank:3,steps:[SLAB({gap:2,rise:.5,width:3,length:3,obstacles:[{kind:'ceiling',anchor:'gap',clearance:2.5,width:3}]}),{gap:2,rise:-.5,width:3,length:3,obstacles:[{kind:'ceiling',anchor:'gap',clearance:2.5,width:3}]},{gap:3,width:3,length:3}]},
  {id:'slab-climb',    rank:3,steps:[SLAB({gap:2,rise:.5,width:2,length:2}),SLAB({gap:2,rise:.5,width:2,length:2}),{gap:2,rise:.5,width:2,length:2},{gap:3,rise:-1.5,width:3,length:3}]},
  // Insane/Nightmare only: no rest, minimum-size landings, and half-block levels inside the chain.
  {id:'slab-needle',   rank:4,hard:true,steps:[SLAB({gap:2,rise:.5,width:1,length:2}),{gap:2,rise:-.5,width:1,length:1},SLAB({gap:2,rise:.5,width:1,length:2,shift:1}),{gap:2,rise:-.5,width:1,length:1,shift:-1},SLAB({gap:2.5,rise:.5,width:2,length:2}),{gap:3,rise:-1.5,width:3,length:3}]},
  {id:'slab-ice-needle',rank:4,hard:true,steps:[SLAB({gap:2,rise:.5,width:2,length:2,surface:'ice'}),{gap:2,rise:-.5,width:1,length:2,surface:'ice'},SLAB({gap:2,rise:.5,width:1,length:2,surface:'ice'}),{gap:3,rise:-.5,width:1,length:2,surface:'ice'},SLAB({gap:2,rise:.5,width:2,length:2}),{gap:3,rise:-1.5,width:3,length:3}]},
  {id:'slab-climb-sprint',rank:4,hard:true,steps:[SLAB({gap:2,rise:.5,width:2,length:2}),SLAB({gap:2,rise:.5,width:2,length:2}),SLAB({gap:2,rise:.5,width:1,length:1}),{gap:2,rise:.5,width:2,length:2},{gap:3,rise:-2,width:3,length:2},{gap:3,width:3,length:2}]}
];

// ───────────────────────────── segment pool ─────────────────────────────
function expandRepeat(steps){return steps.flatMap(s=>{const n=s.repeat||1;const {repeat,...rest}=s;return Array.from({length:n},(_,i)=>i?{...clone(rest),turn:undefined}:clone(rest))})}
// Remove roles/ids but keep the platform length the role implied, so geometry is unchanged.
const neutral=s=>{const c=clone(s);delete c.id;delete c.heading;delete c.turn;
  c.length=c.length??defaultLength(c.role||'normal',c.surface||'stone');
  c.role='normal';return c};
const isRest=s=>s.role==='checkpoint'||s.role==='finish'||(s.width>=4&&(s.surface||'stone')==='stone');
function sourceCourses(){
  const all=[...COURSES,...TRAINING_COURSES];
  return all.filter(c=>c.sections.length===1&&!['origin','platforms','statics','volumes','interactives'].some(k=>c.sections[0][k])
      &&c.sections[0].steps&&c.sections[0].steps.every(s=>s.heading===undefined))
}
const rankOf=c=>Math.max(0,RANKS.indexOf(c.difficulty));
let POOL=null;
function buildPool(){
  if(POOL)return POOL;
  const out=[];
  for(const c of sourceCourses()){
    const E=expandRepeat(c.sections[0].steps),n=E.length;
    const starts=[0];E.forEach((s,i)=>{if(isRest(s)&&i+1<n)starts.push(i+1)});
    for(const st of starts)for(let L=3;L<=5&&st+L<=n;L++){
      const seg=E.slice(st,st+L).map(neutral);
      out.push({id:`${c.id}[${st}+${L}]`,source:c.id,rank:rankOf(c),steps:seg,share:L/n,medals:c.medals});
    }
  }
  POOL=out;return out}
// Per-mode pool: every step must already be inside the margin for that mode (walk mode keeps only walk-jumpable segments).
const poolCache=new Map();
function poolFor(sprint,slabs){
  const k=`${sprint?1:0}${slabs?1:0}`;if(poolCache.has(k))return poolCache.get(k);
  const ok=seg=>seg.steps.every((s,i)=>stepOK(s,i?seg.steps[i-1].surface:'stone',sprint));
  const base=buildPool().filter(ok);
  const slab=slabs?SLAB_SEGMENTS.map(s=>({id:s.id,source:'slab',rank:s.rank,steps:s.steps.map(neutral),share:.25,medals:[40,28,18],slab:true,hard:!!s.hard})).filter(ok):[];
  const res=[...base,...slab];poolCache.set(k,res);return res}
// Hard ranks get the unfiltered source pool: their own margin check (and the walk-only gap cap) sits in assemble.
const hardPoolCache=new Map();
function hardPoolFor(slabs){
  const k=slabs?1:0;if(hardPoolCache.has(k))return hardPoolCache.get(k);
  const slab=slabs?SLAB_SEGMENTS.filter(s=>s.hard).map(s=>({id:s.id,source:'slab',rank:s.rank,steps:s.steps.map(neutral),share:.25,medals:[40,28,18],slab:true,hard:true})):[];
  const res=[...buildPool(),...slab];hardPoolCache.set(k,res);return res}

// ───────────────────────────── assembly ─────────────────────────────
const hardConnector=(rng,checkpoint)=>checkpoint?{gap:2,width:3,length:2,role:'checkpoint'}:{gap:2,width:rng()<.5?2:3,length:rng()<.35?2:1};
const segCountFor=(rank,rng)=>rank===5?9+Math.floor(rng()*4):rank===6?14+Math.floor(rng()*5):[3,4,4,5,5][rank]+(rng()<.5?1:0);
const HARD_TRAINING=new Set(['t-four-block','t-quad-run','t-final-mix']);
// Walk-only hard runs keep the hard segment shapes but shorten their gaps into the walk envelope.
const walkifySteps=(steps,sprint,margin)=>steps.map(s=>{const c=clone(s),lim=gapLimit(c.rise||0,sprint,margin);
  if(lim>=1&&c.gap>lim)c.gap=Math.max(1,Math.floor(lim*100)/100-.01);return c});

function assembleClassic(rng,{rank,sprint,mirror,slabs,jitter}){
  const hard=rank>=5,margin=marginFor(rank,sprint),pool=hard?hardPoolFor(slabs):poolFor(sprint,slabs);
  const lo=hard?2:Math.max(0,rank-1),cand=pool.filter(s=>s.rank>=lo&&s.rank<=rank
    &&(hard?(!s.slab||s.hard):!s.hard)
    &&(!hard||(!s.steps.some(x=>x.obstacles?.length||x.surface==='slime')
      &&(!sprint?s.steps.every(x=>(x.rise||0)<=1&&x.width>=2):s.steps.every((x,i)=>stepOK(x,i?s.steps[i-1].surface:'stone',sprint,margin))))));
  if(cand.length<6)return null;
  const n=segCountFor(rank,rng),steps=[],used=new Set(),sources=[],times=[0,0,0];let prevSource=null,cps=0;
  const starts=[];
  const mid=Math.floor(n/2);
  for(let k=0;k<n;k++){
    const free=cand.filter(s=>!used.has(s.id)&&s.source!==prevSource);
    const seg=weighted(rng,free.length?free:cand,s=>segmentWeight(s,rank,sources));
    used.add(seg.id);prevSource=seg.source;sources.push(seg.source);
    let st=seg.steps.map(clone);
    if(hard&&!sprint)st=walkifySteps(st,sprint,margin);
    if(mirror&&rng()<.5)st=mirrorSteps(st);
    if(jitter&&rank>=1){const j=jitterSteps(st,rng,.3);if(j.every((s,i)=>stepOK(s,i?j[i-1].surface:'stone',sprint,margin)))st=j}
    if(slabs&&!seg.slab){const sl=slabifySteps(st,rng,hard?.55:.35);if(sl.every((s,i)=>stepOK(s,i?sl[i-1].surface:'stone',sprint,margin)))st=sl}
    if(hard){const hd=hardenSteps(st,rng,{sprint,margin});if(hd.every((s,i)=>stepOK(s,i?hd[i-1].surface:'stone',sprint,margin)))st=hd}
    if(k>0){
      if(hard){const cp=k===mid;if(cp)cps++;steps.push(hardConnector(rng,cp))}
      else{const cp=k===mid||(n>=5&&k===n-1&&cps===0);if(cp)cps++;steps.push(connector(cp))}}
    starts.push(steps.length);steps.push(...st);
    for(let m=0;m<3;m++)times[m]+=seg.medals[m]*seg.share;
  }
  if(cps===0)return null;
  steps.push(FINISH);
  return{steps,sources,times,starts}}


export function generateClassic({seed,difficulty='Intermediate',mods={},mirror=true,slabs=true,jitter=true}={}){
  const rank=RANKS.indexOf(difficulty);if(rank<0)throw new Error(`unknown difficulty "${difficulty}"`);
  if(seed===undefined||seed==='')throw new Error('a seed is required');
  const sprint=!mods.noSprint,id=classicId(seed,difficulty,mods,{mirror,slabs,jitter});
  const attempts=({5:90,6:150})[rank]??MAX_ATTEMPTS,margin=marginFor(rank,sprint),goldScale=rank===6?.68:rank===5?.8:1;
  for(let attempt=0;attempt<attempts;attempt++){
    const rng=rngFor(`${id}#${attempt}`);
    const r=assembleClassic(rng,{rank,sprint,mirror,slabs,jitter});if(!r)continue;
    // medals: summed source pace, scaled by modifiers; strictly decreasing whole seconds, with a sharper Gold on hard ranks
    const mult=MODIFIER_IDS.reduce((m,k)=>m*(mods[k]?MODIFIERS[k].medalMult:1),1);
    const extra=r.steps.length*.6; // connectors/finish walking time
    let [b,s,g]=r.times.map(t=>Math.max(8,Math.round((t+extra)*mult)));
    s=Math.min(s,b-2);
    if(goldScale<1)g=Math.max(8,Math.round(g*goldScale));
    g=Math.min(g,s-2);
    const course=normalizeCourse({
      id,name:`Remix ${difficulty} #${seed}`,difficulty,category:'course',estimate:`${Math.max(1,Math.round(b/45))} min`,
      medals:[b,s,g],requires:[],techniques:[],
      description:`Seed ${seed} · ${difficulty}${modsKey(mods)?' · '+MODIFIER_IDS.filter(m=>mods[m]).map(m=>MODIFIERS[m].label).join(', '):''}`,
      sections:[{id:'main',steps:r.steps}]});
    if(validateCourse(course).length)continue;
    let ok=true;
    for(let i=0;i<r.steps.length&&ok;i++)ok=r.steps[i].role==='finish'||stepOK(r.steps[i],i?r.steps[i-1].surface:'stone',sprint,margin)||r.steps[i].obstacles?.length>0;
    if(!ok)continue;
    if(!routeReachable(course,{sprint,firstFailure:true}).ok)continue;
    return{course,attempt,sources:r.sources,starts:r.starts,mods:{...mods},options:{mirror,slabs,jitter}}}
  throw new Error(`no valid remix for seed "${seed}" (${difficulty}) after ${attempts} attempts`)}
// Prefer fresh sources, then increasingly reward compact, technical sections within each rank's pool.
function segmentWeight(s,rank,sources){
  const precision=s.steps.filter(x=>x.width<=2||x.length<=2||x.shift).length/s.steps.length;
  const base=s.slab?6:rank>=5?(s.rank>=4?8:s.rank===3?4:1):s.rank===rank?3:1;
  const training=HARD_TRAINING.has(s.source)?1.5:1;
  return base*training*(1+precision*[.25,.75,1,1.25,1.5,1.75,2][rank])/(1+sources.filter(id=>id===s.source).length*3);
}
export const classicId=(...args)=>remixId(...args)+'-classic';
