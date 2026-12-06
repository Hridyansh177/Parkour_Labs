// Remix: endless seeded courses built from segments of the existing hand-made courses.
// Pure data -> data (no DOM, no Three.js). The same (seed, difficulty, options) always gives the same course.
//
// Pipeline
//   1. Cut every step-based course (campaign + training) into short SEGMENTS that start right after a rest platform.
//   2. Pick segments for the requested difficulty, optionally MIRROR / JITTER / SLABIFY them (seeded).
//   3. Join them with rest platforms (connectors, a checkpoint every other join) and a finish platform.
//   4. VALIDATE the whole course against the real engine: schema, per-step gap margin, and a physics search
//      that every consecutive platform pair has a reachable jump. A course that fails is discarded and the next
//      deterministic attempt for the same seed is tried, so a seed always maps to one valid course.
//
// Slabs are half-block platforms: `height:.5` with a half-block `rise`. 1.18.1 step height is 0.6, so a 0.5 rise can be
// walked up without jumping, while a half-block drop or a mid-air landing on a slab is a different judgement from a full block.
import {normalizeCourse,buildCourse,validateCourse,defaultLength} from './course-builder.js';
import {createState,tick} from './physics.js';
import {COURSES} from './courses.js';
import {TRAINING_COURSES} from './training-courses.js';

export const RANKS=['Beginner','Intermediate','Advanced','Expert','Master'];
export const MODIFIERS={
  noSprint:      {label:'No sprint',       desc:'The sprint key is disabled. Courses are built from walk-jumpable gaps only.',       medalMult:1.5},
  noSneak:       {label:'No sneak',        desc:'The sneak key is disabled (no edge-guard saves).',                                  medalMult:1.05},
  timeAttack:    {label:'Time attack',     desc:'Finish under the Silver time or the run restarts.',                                  medalMult:1},
  threeLives:    {label:'Three lives',     desc:'Three falls and the run is over.',                                                   medalMult:1},
  noCheckpoints: {label:'No checkpoints',  desc:'Every fall sends you back to the start.',                                            medalMult:1.15}
};
export const MODIFIER_IDS=Object.keys(MODIFIERS);
const MOD_CODE={noSprint:'ns',noSneak:'nk',timeAttack:'ta',threeLives:'l3',noCheckpoints:'nc'};
const MAX_ATTEMPTS=40;

// ───────────────────────────── seeded RNG ─────────────────────────────
function hashSeed(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
const mulberry32=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rngFor=str=>mulberry32(hashSeed(str)());
const pick=(rng,a)=>a[Math.floor(rng()*a.length)];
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
// Largest gap a step may use. Rises above one block cannot be jumped. Drops follow the campaign rule (flat limit + 0.4).
function gapLimit(dy,sprint){
  if(dy>1)return 0;
  const lim=dy<0?Math.min(maxGap(sprint,dy),maxGap(sprint,0)+.4):maxGap(sprint,dy);
  return lim-(sprint?.5:.3)}
// A step is fine when its gap is inside the margin. Slime launches and obstacle steps are judged by the physics search instead.
function stepOK(step,prevSurface,sprint){
  if(!(step.width>=1)||!(step.gap>=1))return false;
  if(prevSurface==='slime'||step.surface==='slime')return true;
  return step.gap<=gapLimit(step.rise||0,sprint)}

// ───────────────────────────── whole-course reachability (physics search) ─────────────────────────────
const gridPts=(p,inset,n)=>{const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({
  x:p.x-p.w/2+inset+(p.w-2*inset)*(n===1?.5:i/(n-1)),z:p.z-p.d/2+inset+(p.d-2*inset)*(n===1?.5:j/(n-1))});return out};
function pairReachable(A,B,world,sprint){
  const v=sprint?.28:.216; // arrival speed: sprint vs walk
  for(const st of gridPts(A,.4,3))for(const tg of gridPts(B,.4,3)){
    const dx=tg.x-st.x,dz=tg.z-st.z,D=Math.hypot(dx,dz);if(D<.2)continue;
    for(let jumpAt=0;jumpAt<=24;jumpAt++){
      const s=createState(st.x,A.y+.001,st.z);s.ground=true;s.on=A;s.sprint=sprint;s.vx=dx/D*v;s.vz=dz/D*v;
      for(let t=0;t<80;t++){
        const yaw=Math.atan2(-(tg.x-s.x),-(tg.z-s.z));
        tick(s,{yaw,f:true,sprintKey:sprint,jump:t===jumpAt},world);
        if(s.ground&&s.on===B)return true;
        if(s.y<-8)break}}}
  return false}
export function routeReachable(def,{sprint=true}={}){
  const b=buildCourse(def),R=b.solids.filter(p=>p.kind==='platform'),bad=[];
  for(let i=0;i<R.length-1;i++){const A=R[i],B=R[i+1];
    if(B.y-A.y>1.25||A.y-B.y>4)continue;
    if(!pairReachable(A,B,b.solids,sprint))bad.push(`${A.id}->${B.id}`)}
  return{ok:bad.length===0,bad}}

// ───────────────────────────── transforms ─────────────────────────────
const clone=o=>JSON.parse(JSON.stringify(o));
const flipTurn=t=>t===undefined?t:({left:'right',right:'left','-90':'90','90':'-90'}[String(t)]??t);
export function mirrorSteps(steps){
  return steps.map(s=>{const c=clone(s);
    if(c.shift)c.shift=-c.shift;
    if(c.turn!==undefined)c.turn=flipTurn(c.turn);
    for(const o of c.obstacles||[])if(o.lateral)o.lateral=-o.lateral;
    return c})}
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
  {id:'slab-climb',    rank:3,steps:[SLAB({gap:2,rise:.5,width:2,length:2}),SLAB({gap:2,rise:.5,width:2,length:2}),{gap:2,rise:.5,width:2,length:2},{gap:3,rise:-1.5,width:3,length:3}]}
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
  const slab=slabs?SLAB_SEGMENTS.map(s=>({id:s.id,source:'slab',rank:s.rank,steps:s.steps.map(neutral),share:.25,medals:[40,28,18],slab:true})).filter(ok):[];
  const res=[...base,...slab];poolCache.set(k,res);return res}

// ───────────────────────────── assembly ─────────────────────────────
const connector=(checkpoint)=>checkpoint?{gap:2,width:5,length:4,role:'checkpoint'}:{gap:2,width:4,length:4};
const FINISH={gap:2,width:6,length:6,role:'finish'};
const segCountFor=(rank,rng)=>[3,4,4,5,5][rank]+(rng()<.5?1:0);

function assemble(rng,{rank,sprint,mirror,slabs,jitter}){
  const pool=poolFor(sprint,slabs);
  const lo=Math.max(0,rank-1),cand=pool.filter(s=>s.rank>=lo&&s.rank<=rank);
  if(cand.length<6)return null;
  const n=segCountFor(rank,rng),steps=[],used=new Set(),sources=[],times=[0,0,0];let prevSource=null,cps=0;
  const mid=Math.floor(n/2);
  for(let k=0;k<n;k++){
    const free=cand.filter(s=>!used.has(s.id)&&s.source!==prevSource);
    const seg=weighted(rng,free.length?free:cand,s=>s.slab?6:s.rank===rank?3:1);
    used.add(seg.id);prevSource=seg.source;sources.push(seg.source);
    let st=seg.steps.map(clone);
    if(mirror&&rng()<.5)st=mirrorSteps(st);
    if(jitter&&rank>=1){const j=jitterSteps(st,rng,.3);if(j.every((s,i)=>stepOK(s,i?j[i-1].surface:'stone',sprint)))st=j}
    if(slabs&&!seg.slab){const sl=slabifySteps(st,rng,.35);if(sl.every((s,i)=>stepOK(s,i?sl[i-1].surface:'stone',sprint)))st=sl}
    if(k>0){const cp=k===mid||(n>=5&&k===n-1&&cps===0);if(cp)cps++;steps.push(connector(cp))}
    steps.push(...st);
    for(let m=0;m<3;m++)times[m]+=seg.medals[m]*seg.share;
  }
  if(cps===0)return null;
  steps.push(FINISH);
  return{steps,sources,times}}

const slug=s=>String(s).trim().replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'')||'0';
export const modsKey=mods=>MODIFIER_IDS.filter(m=>mods&&mods[m]).map(m=>MOD_CODE[m]).join('');
export function remixId(seed,difficulty,mods={},opts={}){
  const flags=`${opts.mirror===false?'':'m'}${opts.slabs===false?'':'s'}${opts.jitter===false?'':'j'}`;
  return `remix-${difficulty[0].toLowerCase()}-${slug(seed)}-${flags||'x'}${modsKey(mods)?'-'+modsKey(mods):''}`}

export function generateRemix({seed,difficulty='Intermediate',mods={},mirror=true,slabs=true,jitter=true}={}){
  const rank=RANKS.indexOf(difficulty);if(rank<0)throw new Error(`unknown difficulty "${difficulty}"`);
  if(seed===undefined||seed==='')throw new Error('a seed is required');
  const sprint=!mods.noSprint,id=remixId(seed,difficulty,mods,{mirror,slabs,jitter});
  for(let attempt=0;attempt<MAX_ATTEMPTS;attempt++){
    const rng=rngFor(`${id}#${attempt}`);
    const r=assemble(rng,{rank,sprint,mirror,slabs,jitter});if(!r)continue;
    // medals: summed source pace, scaled by modifiers; strictly decreasing whole seconds
    const mult=MODIFIER_IDS.reduce((m,k)=>m*(mods[k]?MODIFIERS[k].medalMult:1),1);
    const extra=r.steps.length*.6; // connectors/finish walking time
    let [b,s,g]=r.times.map(t=>Math.max(8,Math.round((t+extra)*mult)));
    s=Math.min(s,b-2);g=Math.min(g,s-2);
    const course=normalizeCourse({
      id,name:`Remix ${difficulty} #${seed}`,difficulty,category:'course',estimate:`${Math.max(1,Math.round(b/45))} min`,
      medals:[b,s,g],requires:[],techniques:[],
      description:`Seed ${seed} · ${difficulty}${modsKey(mods)?' · '+MODIFIER_IDS.filter(m=>mods[m]).map(m=>MODIFIERS[m].label).join(', '):''}`,
      sections:[{id:'main',steps:r.steps}]});
    if(validateCourse(course).length)continue;
    let ok=true;
    for(let i=0;i<r.steps.length&&ok;i++)ok=r.steps[i].role==='finish'||stepOK(r.steps[i],i?r.steps[i-1].surface:'stone',sprint)||r.steps[i].obstacles?.length>0;
    if(!ok)continue;
    if(!routeReachable(course,{sprint}).ok)continue;
    return{course,attempt,sources:r.sources,mods:{...mods},options:{mirror,slabs,jitter}}}
  throw new Error(`no valid remix for seed "${seed}" (${difficulty}) after ${MAX_ATTEMPTS} attempts`)}

export const randomSeed=()=>String(Math.floor(Math.random()*900000)+100000);

// What a run must enforce for the chosen modifiers. Pure, so the game and the tests share one definition.
export function runRules(mods={},course=null){
  return{
    sprintAllowed:!mods.noSprint,
    sneakAllowed:!mods.noSneak,
    checkpointsActive:!mods.noCheckpoints,
    lives:mods.threeLives?3:Infinity,
    timeLimit:mods.timeAttack&&course?course.medals[1]:Infinity}}
// Slab segments that survive the margin filter for a movement mode (a test guards against one silently dropping out).
export function usableSlabSegments(sprint=true){return poolFor(sprint,true).filter(s=>s.slab).map(s=>s.id)}
// The same segment placed between a rest platform and a finish, for physics checks in tests.
export function segmentCourse(segmentId){
  const seg=SLAB_SEGMENTS.find(s=>s.id===segmentId);if(!seg)throw new Error(`unknown segment ${segmentId}`);
  return normalizeCourse({id:`seg-${segmentId}`,name:segmentId,difficulty:'Beginner',category:'course',estimate:'1 min',medals:[30,20,10],requires:[],techniques:[],
    sections:[{id:'main',steps:[connector(true),...seg.steps.map(neutral),FINISH]}]})}
export {gapLimit,maxGap};
