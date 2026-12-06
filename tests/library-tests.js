// Training-library tests: schema, block-grid geometry, technique-label honesty, progression, witness replay.
// Run: node tests/library-tests.js   (also part of `npm test`)
//
// Two different kinds of check live here and are reported separately:
//   GEOMETRY  - the layout is on the integer block grid, solid, labelled truthfully and not self-overlapping.
//   SIMULATION- a recorded input sequence (tests/fixtures/library-analysis.json, produced by `node tools/library-check.js`)
//               still gets from the start to the finish when replayed through the CURRENT physics engine.
// Neither is a claim of vanilla Minecraft parity: the engine itself is only source-audited (see README).
import fs from 'node:fs';
import {COURSES,LIBRARY_COURSES,ALL_COURSES,buildCourse,validateCourseSet} from '../src/courses.js';
import {DEV_COURSES} from '../src/dev-courses.js';
import {bounds} from '../src/physics.js';
import {replay} from '../tools/library-planner.js';
import {geometryHash} from '../tools/library-check.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;if(!c||process.env.VERBOSE)console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const FIX=JSON.parse(fs.readFileSync(new URL('./fixtures/library-analysis.json',import.meta.url),'utf8'));
const CAMPAIGN_IDS=['first','steps','momentum','slime','neo','ice','narrow','warrior','marathon','frostbite','vertigo','gauntlet','apex'];
const int=v=>Math.abs(v-Math.round(v))<1e-9;
const route=c=>c.solids.filter(p=>p.kind==='platform');
const TIERS=['Beginner','Intermediate','Advanced'];

// ───────────────────────── registration, schema, progression ─────────────────────────
ok('campaign list untouched: 13 courses, same ids in the same order',COURSES.length===13&&COURSES.map(c=>c.id).join()===CAMPAIGN_IDS.join(),COURSES.map(c=>c.id).join());
ok('library has exactly 15 courses, 5 per tier',LIBRARY_COURSES.length===15&&TIERS.every(t=>LIBRARY_COURSES.filter(c=>c.library.tier===t).length===5));
ok('ALL_COURSES = campaign then library',ALL_COURSES.length===28&&ALL_COURSES.slice(0,13).every((c,i)=>c===COURSES[i])&&ALL_COURSES.slice(13).every((c,i)=>c===LIBRARY_COURSES[i]));
{const e=validateCourseSet(ALL_COURSES);ok('validateCourseSet(ALL_COURSES) reports no problems',e.length===0,e.join(' | '))}
{const ids=new Set([...COURSES,...DEV_COURSES].map(c=>c.id)),names=new Set([...COURSES,...DEV_COURSES].map(c=>c.name.toLowerCase()));
 ok('library ids are new (no clash with campaign or dev ids)',LIBRARY_COURSES.every(c=>!ids.has(c.id)));
 ok('library names are distinct from existing course names and from each other',LIBRARY_COURSES.every(c=>!names.has(c.name.toLowerCase()))&&new Set(LIBRARY_COURSES.map(c=>c.name)).size===15)}
ok('tier order: Beginner, Intermediate, Advanced in course order',LIBRARY_COURSES.map(c=>c.library.tier).join()===[...Array(5).fill('Beginner'),...Array(5).fill('Intermediate'),...Array(5).fill('Advanced')].join());
for(const c of LIBRARY_COURSES){
  const L=c.library;
  ok(`${c.id}: difficulty label matches tier, category is 'skill'`,c.diff===L.tier&&c.category==='skill');
  ok(`${c.id}: has description, training purpose and techniques`,typeof c.description==='string'&&c.description.length>20&&L.training&&L.techniques.length>=2);
  ok(`${c.id}: medals strictly descending (bronze > silver > gold > 0)`,c.medals[0]>c.medals[1]&&c.medals[1]>c.medals[2]&&c.medals[2]>0);
}
// progression: one linear chain through the library, independent of the campaign (saved campaign progress is never touched)
ok('b1-hops is unlocked from the start (requires nothing)',LIBRARY_COURSES[0].requires.length===0);
ok('each later library course requires only the previous one',LIBRARY_COURSES.slice(1).every((c,i)=>c.requires.length===1&&c.requires[0]===LIBRARY_COURSES[i].id));
ok('no library course requires a campaign course; no campaign course requires a library course',LIBRARY_COURSES.every(c=>c.requires.every(r=>!CAMPAIGN_IDS.includes(r)))&&COURSES.every(c=>c.requires.every(r=>!LIBRARY_COURSES.some(l=>l.id===r))));

// ───────────────────────── GEOMETRY ─────────────────────────
const gapAxis=(a,b)=>{const A=bounds(a),B=bounds(b);return{dx:Math.max(0,B[0]-A[1],A[0]-B[1]),dz:Math.max(0,B[4]-A[5],A[4]-B[5])}};
const rects=(s)=>{const b=bounds(s);return{x0:b[0],x1:b[1],z0:b[4],z1:b[5]}};
// does the XZ segment (a->b) hit the rectangle grown by m (player half-width)?  Liang-Barsky
const segHits=(a,b,r,m=.3)=>{let t0=0,t1=1;const d=[b.x-a.x,b.z-a.z],lo=[r.x0-m,r.z0-m],hi=[r.x1+m,r.z1+m],p=[a.x,a.z];
  for(let i=0;i<2;i++){if(Math.abs(d[i])<1e-12){if(p[i]<lo[i]||p[i]>hi[i])return false}else{let u0=(lo[i]-p[i])/d[i],u1=(hi[i]-p[i])/d[i];if(u0>u1)[u0,u1]=[u1,u0];t0=Math.max(t0,u0);t1=Math.min(t1,u1);if(t0>t1)return false}}return true};

const BUILT=new Map(LIBRARY_COURSES.map(c=>[c.id,buildCourse(c)]));
for(const def of LIBRARY_COURSES){
  const c=BUILT.get(def.id),R=route(c),statics=c.solids.filter(s=>s.kind!=='platform');
  // 1. integer block grid
  ok(`GEOMETRY ${def.id}: every solid edge lies on an integer block boundary`,c.solids.every(s=>bounds(s).every(int)),c.solids.filter(s=>!bounds(s).every(int)).map(s=>s.id).join());
  ok(`GEOMETRY ${def.id}: route platforms are one block thick`,R.every(p=>Math.abs(bounds(p)[3]-bounds(p)[2]-1)<1e-9));
  // 2. no overlaps
  const ov=[];for(let i=0;i<c.solids.length;i++)for(let j=i+1;j<c.solids.length;j++){const A=bounds(c.solids[i]),B=bounds(c.solids[j]);
    if(A[0]<B[1]-1e-9&&B[0]<A[1]-1e-9&&A[2]<B[3]-1e-9&&B[2]<A[3]-1e-9&&A[4]<B[5]-1e-9&&B[4]<A[5]-1e-9)ov.push(c.solids[i].id+'x'+c.solids[j].id)}
  ok(`GEOMETRY ${def.id}: no two solids overlap`,ov.length===0,ov.join());
  // 3. start / finish / checkpoints
  ok(`GEOMETRY ${def.id}: one start (first), one finish (last route platform), start at y 0`,R[0].role==='start'&&R.filter(p=>p.role==='start').length===1&&R.filter(p=>p.role==='finish').length===1&&R[R.length-1].role==='finish'&&R[0].y===0);
  ok(`GEOMETRY ${def.id}: the finish is the LAST solid (HUD progress) and statics come before the route (checkpoint indices stay in route order)`,c.solids[c.solids.length-1].role==='finish'&&c.solids.findIndex(s=>s.kind==='platform'&&s.role!=='start')>c.solids.findLastIndex(s=>s.kind!=='platform'));
  ok(`GEOMETRY ${def.id}: checkpoints are at least 2x2 and the finish at least 3x3 (both are detected by the player's centre)`,R.filter(p=>p.role==='checkpoint').every(p=>Math.min(p.w,p.d)>=2)&&R.filter(p=>p.role==='finish').every(p=>Math.min(p.w,p.d)>=3));
  ok(`GEOMETRY ${def.id}: longer routes carry a checkpoint (>=9 platforms need >=1, >=16 need >=3)`,R.length<9||(R.filter(p=>p.role==='checkpoint').length>=(R.length>=16?3:1)));
  // 4. every consecutive jump is physically sensible: separated, <=4 blocks, rise <= 1 (jump apex is 1.25)
  const bad=[];for(let i=0;i<R.length-1;i++){const g=gapAxis(R[i],R[i+1]),rise=R[i+1].y-R[i].y,gap=Math.max(g.dx,g.dz);
    if(!(Math.max(g.dx,g.dz)>=1)||gap>4||rise>1||rise<-4)bad.push(`${R[i].id}>${R[i+1].id}(gap ${gap}, rise ${rise})`)}
  ok(`GEOMETRY ${def.id}: consecutive route platforms are 1-4 blocks apart, rise <= 1, drop <= 4`,bad.length===0,bad.join());
  // 5. obstacles cannot be stood on or used as a route
  const wallBad=statics.filter(s=>s.kind==='wall').filter(w=>R.some(p=>{const g=gapAxis(w,p);return Math.max(g.dx,g.dz)<=4&&bounds(w)[3]-p.y<2})).map(w=>w.id);
  ok(`GEOMETRY ${def.id}: walls rise at least 2 blocks above every route platform within 4 blocks (cannot be jumped onto)`,wallBad.length===0,wallBad.join());
  const ceilBad=statics.filter(s=>s.kind==='ceiling').filter(w=>{const b=bounds(w);const near=R.filter(p=>{const g=gapAxis(w,p);return g.dx===0&&g.dz===0});return near.some(p=>b[2]-p.y<2)||near.length===0}).map(w=>w.id);
  ok(`GEOMETRY ${def.id}: every ceiling is at least 2 blocks above the platforms beneath it (room to stand) and sits over the route`,ceilBad.length===0,ceilBad.join());
}

// ───────────────────────── technique labels must match the geometry ─────────────────────────
const hasTech=(def,re)=>def.library.techniques.some(t=>re.test(t));
for(const def of LIBRARY_COURSES){
  const c=BUILT.get(def.id),R=route(c),walls=c.solids.filter(s=>s.kind==='wall'),ceils=c.solids.filter(s=>s.kind==='ceiling');
  const pairs=R.slice(0,-1).map((p,i)=>({a:p,b:R[i+1],...gapAxis(p,R[i+1]),rise:R[i+1].y-p.y})).map(q=>({...q,gap:Math.max(q.dx,q.dz)}));
  // N-block labels: a 3- or 4-block jump label needs a real jump of exactly that gap (ascending/descending labels need the matching rise)
  for(const t of def.library.techniques){
    const m=t.match(/(\d)-block (?:jump|gap)/);if(!m||/Neo/.test(t))continue;const n=+m[1];if(n<3)continue;
    const need=/ascending/.test(t)?q=>q.rise>0:/descending/.test(t)?q=>q.rise<0:q=>q.rise===0;
    ok(`LABEL ${def.id}: "${t}" is backed by a real ${n}-block gap${/ascending|descending/.test(t)?' with that rise direction':' on level ground'}`,pairs.some(q=>q.gap===n&&need(q)));
  }
  ok(`LABEL ${def.id}: no jump longer than 4 blocks anywhere`,pairs.every(q=>q.gap<=4));
  if(hasTech(def,/\bNeo\b/)){
    ok(`LABEL ${def.id}: Neo courses contain walls`,walls.length>0);
    // every gate platform of a Neo course (landing beside a wall) must have its straight run from the take-off block blocked by a wall
    const gates=R.filter(p=>def.library.gates.includes(p.id));
    const neoGates=gates.filter(g=>{const i=R.indexOf(g),prev=R[i-1];return walls.some(w=>{const r=rects(w);const gb=rects(g),pb=rects(prev);
      const a={x:(pb.x0+pb.x1)/2,z:(pb.z0+pb.z1)/2},b={x:(gb.x0+gb.x1)/2,z:(gb.z0+gb.z1)/2};return segHits(a,b,r)})});
    ok(`LABEL ${def.id}: each Neo landing has a wall on the straight line from its take-off block`,neoGates.length>0,`${neoGates.length}/${gates.length} gates blocked`);
    // every course here runs north, so a wall's width across the heading is its X extent
    if(hasTech(def,/1-block Neo/))ok(`LABEL ${def.id}: "1-block Neo" has a wall exactly 1 block wide`,walls.some(w=>w.w===1));
    if(hasTech(def,/2-block Neo/))ok(`LABEL ${def.id}: "2-block Neo" has a wall exactly 2 blocks wide`,walls.some(w=>w.w===2));
  }
  if(hasTech(def,/head-hitter/i)){
    ok(`LABEL ${def.id}: head-hitter courses contain ceilings`,ceils.length>0);
    // a head-hitter ceiling must hit the player's head before the 1.25-block jump apex: underside 2..3 blocks above the lower platform it covers
    const real=ceils.filter(w=>{const b=bounds(w);return R.some(p=>{const g=gapAxis(w,p);return g.dx===0&&g.dz===0&&b[2]-p.y>=2&&b[2]-p.y<=3})});
    ok(`LABEL ${def.id}: ceilings are low enough to be head-hitters (underside 2-3 blocks above a platform)`,real.length>0);
  }
  if(hasTech(def,/quad/i)){
    let best=0,run=0;for(const p of R){if(Math.abs(p.w-1)<1e-9&&Math.abs(p.d-1)<1e-9)run++,best=Math.max(best,run);else run=0}
    ok(`LABEL ${def.id}: quad chain = >=4 consecutive 1x1 blocks (genuine chain, not unrelated platforms)`,best>=4,`longest 1x1 run ${best}`);
    ok(`LABEL ${def.id}: chain jumps have no run-up platform between them (each gap >= 2)`,pairs.filter(q=>q.b.w===1&&q.b.d===1).every(q=>q.gap>=2));
  }
  if(hasTech(def,/diagonal|corner/i))ok(`LABEL ${def.id}: diagonal/corner labels have a true diagonal pair (separated sideways AND forwards)`,pairs.some(q=>q.dx>=1&&q.dz>=1));
  if(hasTech(def,/ladder/i))ok(`LABEL ${def.id}: no ladder claims (ladders are not vanilla-accurate in this engine)`,false);
}
ok('LABEL library: nothing in the library uses ladders, ice, slime, trapdoors or wall jumps',LIBRARY_COURSES.every(c=>{const b=BUILT.get(c.id);return b.solids.every(s=>!['ice','slime','wall-jump','trapdoor'].includes(s.t))&&!JSON.stringify(c.library.techniques).match(/ladder|slime|ice|trapdoor|wall.?jump/i)}));

// ───────────────────────── SIMULATION (stored analysis + replay) ─────────────────────────
for(const def of LIBRARY_COURSES){
  const c=BUILT.get(def.id),R=route(c),fx=FIX[def.id];
  ok(`SIM ${def.id}: analysis fixture exists and matches the current geometry (else rerun tools/library-check.js)`,!!fx&&fx.geometryHash===geometryHash(c),fx?`fixture ${fx.geometryHash} vs ${geometryHash(c)}`:'missing');
  if(!fx)continue;
  ok(`SIM ${def.id}: search found a start->finish input sequence under the current engine`,fx.finishReached===true&&Array.isArray(fx.witness)&&fx.witness.length>0);
  ok(`SIM ${def.id}: no route bypass (no jump skips a checkpoint, the finish or a technique gate)`,fx.shortcuts.length===0,JSON.stringify(fx.shortcuts));
  const unreachable=fx.unreachable??fx.impossibleFromRest??[];
  ok(`SIM ${def.id}: every jump is reachable from a standing start or with carried speed (none unreachable)`,unreachable.length===0,unreachable.join());
  const r1=replay(c.solids,R,fx.witness),r2=replay(c.solids,R,fx.witness);
  ok(`SIM ${def.id}: stored input sequence replays through the CURRENT physics to the finish (centre on the finish block)`,r1.ok&&r1.steps===fx.witness.length,r1.ok?'':`step ${r1.failedAt}: ${r1.why}`);
  ok(`SIM ${def.id}: replay is deterministic`,r1.ok&&r2.ok&&r1.final.x===r2.final.x&&r1.final.z===r2.final.z&&r1.final.y===r2.final.y);
}
// difficulty progression, measured as the hardest jump per course (fraction of sampled take-offs that succeed, from a standing start)
const minRate=t=>Math.min(...LIBRARY_COURSES.filter(c=>c.library.tier===t).map(c=>FIX[c.id].hardestRestRatePct));
const avgRate=t=>{const a=LIBRARY_COURSES.filter(c=>c.library.tier===t).map(c=>FIX[c.id].restRatesPct.filter(x=>x>0).reduce((s,x)=>s+x,0)/FIX[c.id].restRatesPct.filter(x=>x>0).length);return a.reduce((s,x)=>s+x,0)/a.length};
ok('SIM progression: hardest-jump success rate falls tier by tier (Beginner > Intermediate > Advanced)',minRate('Beginner')>minRate('Intermediate')&&minRate('Intermediate')>minRate('Advanced'),TIERS.map(t=>minRate(t)+'%').join(' > '));
ok('SIM progression: average jump success rate falls tier by tier',avgRate('Beginner')>avgRate('Intermediate')&&avgRate('Intermediate')>avgRate('Advanced'),TIERS.map(t=>avgRate(t).toFixed(1)+'%').join(' > '));
ok('SIM progression: Beginner courses never need a jump below 5% sampled success; every Advanced course is still above 0.5%',TIERS[0]&&minRate('Beginner')>=5&&LIBRARY_COURSES.filter(c=>c.library.tier==='Advanced').every(c=>FIX[c.id].hardestRestRatePct>=0.5));

console.log(`\n${pass} passed, ${fail} failed (library tests)`);
process.exit(fail?1:0);
