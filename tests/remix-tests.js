// Remix tests: determinism, validity of every generated course against the real engine, mirror symmetry,
// modifier rules, and slab geometry. These are regression checks on generated data, not real-client parity proof.
// Run: npm test   (or: node tests/remix-tests.js)
import {generateRemix,RANKS,MODIFIER_IDS,MODIFIERS,SLAB_SEGMENTS,mirrorSteps,jitterSteps,slabifySteps,routeReachable,runRules,usableSlabSegments,segmentCourse,remixId,gapLimit} from '../src/remix.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {COURSES} from '../src/courses.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const steps=r=>r.course.sections[0].steps;
const sig=r=>JSON.stringify(steps(r));
const route=c=>buildCourse(c).solids.filter(p=>p.kind==='platform');

// ── determinism ──
{const a=generateRemix({seed:'4821',difficulty:'Advanced'}),b=generateRemix({seed:'4821',difficulty:'Advanced'});
 ok('same seed + options gives the identical course',JSON.stringify(a.course)===JSON.stringify(b.course));
 const c=generateRemix({seed:'4822',difficulty:'Advanced'});
 ok('a different seed gives a different course',sig(a)!==sig(c));
 const d=generateRemix({seed:'4821',difficulty:'Expert'});
 ok('a different difficulty gives a different course and id',sig(a)!==sig(d)&&a.course.id!==d.course.id);
 ok('ids encode seed, difficulty, options and modifiers',remixId('9','Master',{noSprint:true,timeAttack:true},{slabs:false})==='remix-m-9-mj-nsta',remixId('9','Master',{noSprint:true,timeAttack:true},{slabs:false}));}

// ── input errors ──
{let e1='',e2='';try{generateRemix({seed:'1',difficulty:'Nope'})}catch(e){e1=e.message}try{generateRemix({seed:''})}catch(e){e2=e.message}
 ok('unknown difficulty is rejected',/unknown difficulty/.test(e1),e1);ok('empty seed is rejected',/seed is required/.test(e2),e2)}

// ── mirror ──
{const src=COURSES.find(c=>c.id==='neo').sections[0].steps;
 ok('mirror twice returns the original steps',JSON.stringify(mirrorSteps(mirrorSteps(src)))===JSON.stringify(src));
 const base={id:'m',name:'m',difficulty:'Beginner',category:'course',estimate:'1 min',medals:[3,2,1],requires:[],techniques:[]};
 const A=route({...base,sections:[{id:'a',steps:src}]}),B=route({...base,sections:[{id:'a',steps:mirrorSteps(src)}]});
 ok('a mirrored course is the exact left/right mirror of the original geometry',A.length===B.length&&A.every((p,i)=>Math.abs(p.x+B[i].x)<1e-9&&Math.abs(p.z-B[i].z)<1e-9&&p.y===B[i].y&&p.w===B[i].w));}

// ── transforms keep the level on slab round trips ──
{let rng=(()=>{let i=0;return()=>[.1,.9,.3,.5,.2,.7][i++%6]})();
 const flat=[{gap:2,width:3,length:3},{gap:2,width:3,length:3},{gap:2,width:3,length:3}];
 const s=slabifySteps(flat,()=>.0,1),total=s.reduce((a,x)=>a+(x.rise||0),0);
 ok('slabify changes one platform by half a block and restores the level',s.some(x=>x.height===.5)&&Math.abs(total)<1e-9);
 const j=jitterSteps([{gap:2,width:3,length:3,obstacles:[{kind:'wall',anchor:'gap',width:1}]}],()=>0,1);
 ok('jitter never touches obstacle steps',JSON.stringify(j)===JSON.stringify([{gap:2,width:3,length:3,obstacles:[{kind:'wall',anchor:'gap',width:1}]}]));}

// ── every generated course is valid and reachable ──
const SEEDS=['1','7','42','4821','90210','alpha'];
for(const d of RANKS){let bad=[],maxPlat=0,cp=0;
  for(const seed of SEEDS){const r=generateRemix({seed,difficulty:d}),c=r.course;
    const errs=validateCourse(c);const b=buildCourse(c);const R=b.solids.filter(p=>p.kind==='platform');
    maxPlat=Math.max(maxPlat,R.length);
    if(errs.length||!b.start||!b.finish||!b.checkpoints.length||!routeReachable(c).ok)bad.push(seed);if(b.checkpoints.length)cp++}
  ok(`${d}: ${SEEDS.length} seeds build, validate, have start+checkpoint+finish and every jump is reachable`,bad.length===0,bad.join(',')+` (max ${maxPlat} platforms)`)}

// ── variety ──
{const sigs=new Set();for(let i=0;i<60;i++)sigs.add(sig(generateRemix({seed:String(1000+i),difficulty:'Intermediate'})));
 ok('60 consecutive seeds give 60 distinct courses',sigs.size===60,`${sigs.size} distinct`);}
{const used=new Set();for(let i=0;i<30;i++)generateRemix({seed:'v'+i,difficulty:'Advanced'}).sources.forEach(s=>used.add(s));
 ok('Advanced remixes draw on many source courses',used.size>=6,[...used].join(','))}

// ── medals ──
{let good=true;for(const d of RANKS){const m=generateRemix({seed:'med',difficulty:d}).course.medals;if(!(m[0]>m[1]&&m[1]>m[2]&&m[2]>=8&&m.every(Number.isInteger)))good=false}
 ok('medal times are whole seconds, strictly decreasing, with a sane floor',good);
 const a=generateRemix({seed:'x',difficulty:'Beginner'}).course.medals[0],b=generateRemix({seed:'x',difficulty:'Beginner',mods:{noSprint:true}}).course.medals[0];
 ok('a no-sprint course has more generous medal times',b>a,`${a} -> ${b}`);}

// ── modifiers ──
{const r=runRules({noSprint:true,noSneak:true,threeLives:true,noCheckpoints:true,timeAttack:true},{medals:[90,60,40]});
 ok('rules: every modifier is enforced',!r.sprintAllowed&&!r.sneakAllowed&&!r.checkpointsActive&&r.lives===3&&r.timeLimit===60,JSON.stringify(r));
 const n=runRules({});ok('rules: no modifiers means no restrictions',n.sprintAllowed&&n.sneakAllowed&&n.checkpointsActive&&n.lives===Infinity&&n.timeLimit===Infinity);
 ok('every modifier has a label, description and medal multiplier',MODIFIER_IDS.every(k=>MODIFIERS[k].label&&MODIFIERS[k].desc&&MODIFIERS[k].medalMult>=1));}
{let bad=[],over=[],checked=0;
 for(const d of ['Beginner','Intermediate','Advanced']){for(const seed of ['1','7','42']){
   const r=generateRemix({seed,difficulty:d,mods:{noSprint:true}}),st=steps(r);
   st.forEach((s,i)=>{if(s.role==='finish'||s.surface==='slime'||(i&&st[i-1].surface==='slime')||s.obstacles?.length)return;checked++;
     if(s.gap>gapLimit(s.rise||0,false))over.push(`${d}${seed}#${i} gap ${s.gap}`)});
   if(!routeReachable(r.course,{sprint:false}).ok)bad.push(d+seed)}}
 ok('no-sprint courses can be finished by walk-jumping every gap',bad.length===0,bad.join(','));
 ok('no-sprint courses keep every plain step inside the measured walk-jump margin',over.length===0&&checked>40,over.slice(0,4).join('; ')+` (${checked} steps checked)`);}

// ── slabs ──
{const slabId=r=>steps(r).some(s=>s.height===.5||(s.rise&&Math.abs(s.rise*2-Math.round(s.rise*2))<1e-9&&Math.abs(s.rise-Math.round(s.rise))>1e-9));
 let withSlabs=0,withoutSlabs=0;
 for(let i=0;i<24;i++){if(slabId(generateRemix({seed:'sl'+i,difficulty:'Advanced'})))withSlabs++;if(slabId(generateRemix({seed:'sl'+i,difficulty:'Advanced',slabs:false})))withoutSlabs++}
 ok('slabs on: a good share of courses contain half-block platforms',withSlabs>=8,`${withSlabs}/24`);
 ok('slabs off: no half-block platforms appear',withoutSlabs===0,`${withoutSlabs}/24`);}
{const usable=usableSlabSegments(true);
 ok('every authored slab segment passes the margin filter (none silently drops out)',SLAB_SEGMENTS.every(s=>usable.includes(s.id)),SLAB_SEGMENTS.filter(s=>!usable.includes(s.id)).map(s=>s.id).join(','));
 const bad=SLAB_SEGMENTS.filter(s=>!routeReachable(segmentCourse(s.id)).ok).map(s=>s.id);
 ok('every authored slab segment is reachable by the real engine',bad.length===0,bad.join(','));
 const half=SLAB_SEGMENTS.filter(s=>route(segmentCourse(s.id)).some(p=>Math.abs(p.y*2-Math.round(p.y*2))<1e-9&&Math.abs(p.y-Math.round(p.y))>1e-9));
 ok('slab segments really put platform tops on half-block heights',half.length>=6,`${half.length}/${SLAB_SEGMENTS.length}`);
 const sl=route(segmentCourse('slab-stairs')).filter(p=>p.th===.5);ok('slab platforms are half-block thick',sl.length>=3,`${sl.length} slabs`)}

console.log(`\n${pass} passed, ${fail} failed (remix tests)`);process.exit(fail?1:0);
