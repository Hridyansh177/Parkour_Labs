// Pattern generator tests: gaps chosen from a measured jump-tick window, one pattern per technique (design doc
// sections 3, 4 and 5). Everything is pure data; obstacle patterns are checked with the real route search.
// Run: npm test   (or: node tests/patterns-tests.js)
import {jumpTicks} from '../src/hardness.js';
import {validateCourse} from '../src/course-builder.js';
import {routeReachable} from '../src/remix.js';
import {RANK_TARGETS,RANK_PATTERNS,RANK_TECHNIQUES,PATTERN_PACE,gapsForTicks,patternIds,makePattern,rngFromSeed} from '../src/patterns.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const RANKS=Object.keys(RANK_TARGETS),SEEDS=Array.from({length:12},(_,i)=>String(i+1));

// ── Task 1: the gap finder ──
{const one=gapsForTicks({min:1,max:1});
 ok('gapsForTicks({min:1,max:1}) is non-empty',one.length>0,JSON.stringify(one));
 ok('every 1-tick flat gap is in 3.8..4.0',one.length>0&&one.every(g=>g>=3.8&&g<=4.0),JSON.stringify(one));}
{const two=gapsForTicks({min:2,max:2});
 ok('gapsForTicks({min:2,max:2}) is non-empty',two.length>0,JSON.stringify(two));
 ok('every 2-tick flat gap is in 3.5..3.7',two.length>0&&two.every(g=>g>=3.5&&g<=3.7),JSON.stringify(two));}
{const four=gapsForTicks({min:1,max:4});
 ok('a min>=1 query never returns an impossible (0-tick) gap',four.length>0&&four.every(g=>jumpTicks({gap:g})>=1),JSON.stringify(four));}
{const drop=gapsForTicks({min:1,max:1,rise:-.5});
 ok('a half-block drop extends the 1-tick window past the flat limit (contains 4.2)',drop.includes(4.2),JSON.stringify(drop));}
{const rise=gapsForTicks({min:1,max:1,rise:.5});
 ok('a half-block rise shortens the 1-tick window (contains 3.3 and 3.4)',rise.includes(3.3)&&rise.includes(3.4),JSON.stringify(rise));
 ok('a half-block rise has no 1-tick gap above 3.4',rise.length>0&&rise.every(g=>g<=3.4),JSON.stringify(rise));}
{const a=gapsForTicks({min:1,max:2}),b=gapsForTicks({min:1,max:2});
 ok('gapsForTicks returns ascending gaps',a.every((g,i)=>!i||g>a[i-1]),JSON.stringify(a));
 ok('gapsForTicks is deterministic on a second call',JSON.stringify(a)===JSON.stringify(b));}

// ── Task 2: the patterns ──
const surface=s=>s==='ice'||s==='slime'?s:'stone';
// The jump a step really asks for: the previous platform's surface is the take-off, the step's own surface is the landing.
const specOf=(steps,i)=>{const s=steps[i];return{gap:s.gap,rise:s.rise||0,width:s.width,depth:s.length??(s.surface==='ice'?4:2),
 shift:s.shift||0,startSurface:i?surface(steps[i-1].surface):'stone',landSurface:surface(s.surface)}};
const tickMemo=new Map();
const ticksOf=(steps,i)=>{const spec=specOf(steps,i),k=JSON.stringify(spec);
 if(!tickMemo.has(k))tickMemo.set(k,jumpTicks(spec));return tickMemo.get(k)};
const patMemo=new Map();
const pat=(id,rank,seed)=>{const k=`${id}|${rank}|${seed}`;if(!patMemo.has(k))patMemo.set(k,makePattern(id,rngFromSeed(seed),rank));return patMemo.get(k)};
const courseFor=(rank,steps)=>({id:`pat-${rank}`,name:`pattern ${rank}`,difficulty:rank,category:'course',estimate:'1 min',
 medals:[30,20,10],requires:[],techniques:[],sections:[{id:'main',steps:[...steps,{gap:2,width:3,length:3,role:'finish'}]}]});

ok('patternIds lists every pattern the ranks allow',patternIds().length===11&&RANKS.every(r=>RANK_PATTERNS[r].every(id=>patternIds().includes(id))),patternIds().join(','));
ok('the rank ladders are cumulative (Master allows every pattern)',RANK_PATTERNS.Master.length===11&&RANK_PATTERNS.Expert.length===11&&RANK_PATTERNS.Advanced.length===10,
 `${RANK_PATTERNS.Beginner.length}/${RANK_PATTERNS.Intermediate.length}/${RANK_PATTERNS.Advanced.length}/${RANK_PATTERNS.Expert.length}/${RANK_PATTERNS.Master.length}`);

for(const rank of RANKS){
  for(const id of RANK_PATTERNS[rank]){
    const outs=SEEDS.map(seed=>pat(id,rank,seed));
    // 1. shape, determinism, seed variety
    const badShape=outs.filter(o=>!Array.isArray(o.steps)||o.steps.length<3||o.steps.length>6||!o.techniques?.length||o.steps.some(s=>'role'in s));
    ok(`${rank}/${id}: 3-6 steps, non-empty techniques, no role`,badShape.length===0,`${badShape.length} bad`);
    const det=SEEDS.every(seed=>JSON.stringify(makePattern(id,rngFromSeed(seed),rank))===JSON.stringify(pat(id,rank,seed)));
    ok(`${rank}/${id}: deterministic for the same seed`,det);
    const sigs=new Set(outs.map(o=>JSON.stringify(o.steps)));
    // The plan's "different outputs" is ambiguous. A distinct-output reading is impossible for the fixed-gap
    // obstacle patterns (only step count, and neo's side, vary), so this counts seeds differing from seed 1 and
    // prints the distinct count; the conflict and exact numbers are in the report.
    const base=JSON.stringify(outs[0].steps),different=outs.filter(o=>JSON.stringify(o.steps)!==base).length;
    ok(`${rank}/${id}: at least 8 of 12 seeds give different outputs`,different>=8,`${different}/12 differ from seed 1; ${sigs.size} distinct`);

    // 2. every scored step sits in the rank's window; pixel share holds over the 12 seeds (the plan's averaging)
    const scoredOut=outs.flatMap(o=>o.scored.map(i=>ticksOf(o.steps,i)));
    const {min,max}=RANK_TARGETS[rank];
    ok(`${rank}/${id}: every scored step is inside the rank window`,scoredOut.every(t=>t>=min&&t<=max),JSON.stringify([...new Set(scoredOut)].sort((a,b)=>a-b)));
    if(scoredOut.length){
      const pixel=scoredOut.filter(t=>t===1).length,need=Math.floor(RANK_TARGETS[rank].pixelShare*scoredOut.length);
      ok(`${rank}/${id}: pixel share ${RANK_TARGETS[rank].pixelShare} of scored jumps (>=${need})`,pixel>=need,`${pixel}/${scoredOut.length}`);
    }

    // 3. a minimal course validates and every jump is reachable in the engine
    const badCourse=outs.map(o=>courseFor(rank,o.steps)).filter(c=>validateCourse(c).length||!routeReachable(c).ok);
    ok(`${rank}/${id}: the minimal course validates and is reachable`,badCourse.length===0,`${badCourse.length} bad`);

    // 4/5. pattern-specific guarantees
    for(const o of outs){
      const g=o.steps,i0=o.scored;
      if(id==='slab-drop-reach'){
        ok(`${rank}/${id}: every scored gap is past the flat limit`,g.every(s=>s.gap>4)&&i0.every(i=>jumpTicks({...specOf(g,i),rise:0})===0));
      }
      if(id==='slab-rise-short'){
        ok(`${rank}/${id}: the same jumps are strictly easier on flat stone`,i0.every(i=>jumpTicks({...specOf(g,i),rise:0})>ticksOf(g,i)));
      }
      if(id==='slab-climb'){
        const pairs=[];for(let i=0;i<g.length;i+=2)pairs.push([i,i+1]);
        const pairOK=pairs.every(([a,b])=>g[a].rise===.5&&g[b].rise===1&&Math.abs(g[a].rise+g[b].rise-1.5)<1e-9
          &&jumpTicks({gap:g[a].gap,rise:1.5})===0&&ticksOf(g,a)>0&&ticksOf(g,b)>0);
        ok(`${rank}/${id}: each slab+block pair is a 1.5 climb that no single jump clears`,pairOK);
      }
      if(id==='slab-ceiling'){
        ok(`${rank}/${id}: the ceiling is a half-block one (clearance 2.5)`,
          g.every(s=>s.obstacles?.length===1&&s.obstacles[0].kind==='ceiling'&&s.obstacles[0].clearance===2.5));
      }
      if(id==='neo-series'){
        const alt=g.every((s,i)=>s.obstacles?.length===1&&s.obstacles[0].kind==='wall'&&s.obstacles[0].anchor==='gap'
          &&s.obstacles[0].length===1&&s.obstacles[0].width===1&&s.obstacles[0].height===6&&s.obstacles[0].topAbove===2
          &&s.obstacles[0].lateral===s.shift&&Math.abs(s.shift)===1&&(!i||s.shift===-g[i-1].shift));
        ok(`${rank}/${id}: every step is the existing 1-wide neo with alternating sides`,g.length>=3&&alt);
      }
      if(id==='head-hitter-run'){
        const shape=g.every(s=>s.width===4&&s.length===6&&s.obstacles?.length===1
          &&JSON.stringify(s.obstacles[0])===JSON.stringify({kind:'ceiling',anchor:'platform',clearance:2,length:3,width:4}));
        ok(`${rank}/${id}: every step is the existing 2-high ceiling shape`,g.length>=3&&shape);
      }
    }
  }
}

// ── H2b Task 1: seven ranks, bias and technique counts ──
const RANK_NAMES=['Beginner','Intermediate','Advanced','Expert','Master','Insane','Nightmare'];
ok('the seven ranks exist in ladder order',JSON.stringify(Object.keys(RANK_TARGETS))===JSON.stringify(RANK_NAMES),Object.keys(RANK_TARGETS).join(','));
ok('every rank has a bias in 0..1',RANK_NAMES.every(r=>typeof RANK_TARGETS[r].bias==='number'&&RANK_TARGETS[r].bias>=0&&RANK_TARGETS[r].bias<=1));
ok('RANK_TECHNIQUES is the planned ladder',JSON.stringify(RANK_NAMES.map(r=>RANK_TECHNIQUES[r]))===JSON.stringify([1,2,3,4,5,5,6]));
ok('Insane and Nightmare use Master\'s pattern list',JSON.stringify(RANK_PATTERNS.Insane)===JSON.stringify(RANK_PATTERNS.Master)&&JSON.stringify(RANK_PATTERNS.Nightmare)===JSON.stringify(RANK_PATTERNS.Master));
const meanTicksOf=(rank,id)=>{const v=SEEDS.flatMap(seed=>pat(id,rank,seed).scored.map(i=>ticksOf(pat(id,rank,seed).steps,i)));
  return v.reduce((a,b)=>a+b,0)/v.length};
const rankMeans=RANK_NAMES.map(r=>meanTicksOf(r,'precision-line'));
for(const seed of SEEDS){
  const expert=pat('precision-line','Expert',seed).steps,master=pat('precision-line','Master',seed).steps;
  ok('Expert keeps wide pads and Master alternates precision landings '+seed,
    expert.every(p=>p.width>=2)&&master.every((p,i)=>i%2?p.width===1:p.width>=2));
}
ok('precision-line mean working ticks never rise from Beginner to Nightmare',rankMeans.every((m,i)=>!i||m<=rankMeans[i-1]+1e-9),rankMeans.map(m=>m.toFixed(2)).join(' > '));
ok('Master precision-line is strictly harder than Beginner',rankMeans[4]<rankMeans[0],`${rankMeans[4].toFixed(2)} < ${rankMeans[0].toFixed(2)}`);
{const bad=SEEDS.filter(seed=>{
  const p=pat('precision-line','Nightmare',seed);
  return p.scored.some(i=>{const s=p.steps[i],top=gapsForTicks({min:1,max:1,width:s.width}).slice(-2);return !top.includes(s.gap)});
});
 ok('Nightmare precision-line only uses the top 2 gaps of each window',bad.length===0,`${bad.length} bad seeds`);}
{const ids=RANK_PATTERNS.Master.filter(id=>JSON.stringify(pat(id,'Expert','1').steps)!==JSON.stringify(pat(id,'Master','1').steps));
 ok('Expert and Master seed 1 differ in at least 4 patterns',ids.length>=4,`${ids.length} differ`);}

// ── H2b Task 2: variety, independent gaps and 1-tick runs ──
for(const rank of RANKS){
  for(const id of RANK_PATTERNS[rank]){
    const outs=SEEDS.map(seed=>pat(id,rank,seed));
    const sigs=new Set(outs.map(o=>JSON.stringify(o.steps)));
    ok(`${rank}/${id}: at least 8 distinct outputs over 12 seeds`,sigs.size>=8,`${sigs.size} distinct`);
    const flat=outs.filter(o=>o.scored.length>=3&&new Set(o.scored.map(i=>o.steps[i].gap)).size===1);
    ok(`${rank}/${id}: gaps are not all equal when the rule applies`,flat.length===0,`${flat.length} flat`);
    const maxRun=rank==='Insane'||rank==='Nightmare'?3:2,badRun=outs.filter(o=>{
      const scored=new Set(o.scored);let run=0;
      for(let i=0;i<o.steps.length;i++){
        if(!scored.has(i)){run=0;continue}
        run=ticksOf(o.steps,i)===1?run+1:0;if(run>maxRun)return true;
      }
      return false});
    ok(`${rank}/${id}: no more than ${maxRun} consecutive 1-tick jumps`,badRun.length===0,`${badRun.length} bad`);
  }
}

// ── H2b Task 3: the same patterns with walking ──
const WALK_RANKS=['Beginner','Intermediate','Advanced','Expert'];
for(const rank of WALK_RANKS){
  const ids=patternIds(rank,{sprint:false});
  ok(`${rank}: precision-line and zigzag remain walkable`,ids.includes('precision-line')&&ids.includes('zigzag'),ids.join(','));
  const bad=[];
  for(const id of ids)for(const seed of SEEDS.slice(0,3)){
    try{
      const o=makePattern(id,rngFromSeed(seed),rank,{sprint:false});
      const outside=o.scored.filter(i=>{const t=jumpTicks({...specOf(o.steps,i),sprint:false});return t<RANK_TARGETS[rank].min||t>RANK_TARGETS[rank].max});
      if(outside.length||!routeReachable(courseFor(rank,o.steps),{sprint:false}).ok)bad.push(`${id}/${seed}`);
    }catch(e){bad.push(`${id}/${seed}: ${e.message}`)}
  }
  ok(`${rank}: every walkable pattern stays in the window and is walk-reachable`,bad.length===0,bad.slice(0,3).join(' '));
}

// ── H2b Task 4: the pace table ──
ok('PATTERN_PACE covers every pattern with bronze > silver > gold > 0',patternIds().every(id=>{
  const p=PATTERN_PACE[id];return Array.isArray(p)&&p.length===3&&p[0]>p[1]&&p[1]>p[2]&&p[2]>0}),
  patternIds().filter(id=>!PATTERN_PACE[id]).join(',')||'all covered');

console.log(`\n${pass} passed, ${fail} failed (patterns tests)`);process.exit(fail?1:0);
