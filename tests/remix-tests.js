// Remix tests: determinism, validity of every generated course against the real engine, mirror symmetry,
// modifier rules, the pattern/rank contract and slab geometry. These are regression checks on generated data,
// not real-client parity proof.
// Run: npm test   (or: node tests/remix-tests.js)
import {generateRemix,RANKS,MODIFIER_IDS,MODIFIERS,mirrorSteps,routeReachable,runRules,remixId} from '../src/remix.js';
import {buildCourse,validateCourse,defaultLength} from '../src/course-builder.js';
import {COURSES} from '../src/courses.js';
import {RANK_PATTERNS,RANK_TARGETS,RANK_TECHNIQUES} from '../src/patterns.js';
import {jumpTicks} from '../src/hardness.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
import {generateClassic,classicId} from '../src/remix.js';
function checkClassic(){
 for(const difficulty of RANKS){
  const opts={seed:'4821',difficulty},a=generateClassic(opts),st=a.course.sections[0].steps;
  ok(difficulty+' classic uses varied sources and one midpoint checkpoint',new Set(a.sources).size>=2&&
    st.filter(s=>s.role==='checkpoint').length===1&&st[a.starts[Math.floor(a.sources.length/2)]-1].role==='checkpoint');
  ok(difficulty+' classic is repeatable, reachable and has separate records',JSON.stringify(a)===JSON.stringify(generateClassic(opts))&&
    a.course.id===classicId(opts.seed,difficulty)&&a.course.id!==remixId(opts.seed,difficulty)&&!validateCourse(a.course).length&&routeReachable(a.course).ok);
 }
}
const steps=r=>r.course.sections[0].steps;
const sig=r=>JSON.stringify(steps(r));
const route=c=>buildCourse(c).solids.filter(p=>p.kind==='platform');
const surface=s=>s==='ice'||s==='slime'?s:'stone';
const spec=(st,i,sprint=true)=>({gap:st[i].gap,rise:st[i].rise||0,width:st[i].width,
  depth:st[i].length??defaultLength(st[i].role||'normal',st[i].surface||'stone'),shift:st[i].shift||0,
  startSurface:i?surface(st[i-1].surface):'stone',landSurface:surface(st[i].surface),sprint});
const scoredTicks=(r,sprint=true)=>r.scored.map(i=>jumpTicks(spec(steps(r),i,sprint)));

// ── generation time (first, so the number is a cold run) ──
{const t=performance.now();for(const d of RANKS)generateRemix({seed:'1',difficulty:d});
 const ms=Math.round(performance.now()-t);
 ok('generating all seven ranks (seed 1) takes under 8 s',ms<8000,`${ms} ms`)}

// ── determinism ──
checkClassic();
{const a=generateRemix({seed:'4821',difficulty:'Advanced'}),b=generateRemix({seed:'4821',difficulty:'Advanced'});
 ok('same seed + options gives the identical course',JSON.stringify(a.course)===JSON.stringify(b.course));
 const c=generateRemix({seed:'4822',difficulty:'Advanced'});
 ok('a different seed gives a different course',sig(a)!==sig(c));
 const d=generateRemix({seed:'4821',difficulty:'Expert'});
 ok('a different difficulty gives a different course and id',sig(a)!==sig(d)&&a.course.id!==d.course.id);
 ok('ids encode seed, difficulty, options and modifiers',remixId('9','Master',{noSprint:true,timeAttack:true},{slabs:false})==='remix-m-9-mj-nsta',remixId('9','Master',{noSprint:true,timeAttack:true},{slabs:false}));}

// ── hard ranks ──
{const a=generateRemix({seed:'hard',difficulty:'Insane'}),b=generateRemix({seed:'hard',difficulty:'Insane'});
 ok('Insane is deterministic for a fixed seed',JSON.stringify(a.course)===JSON.stringify(b.course));
 const m=generateRemix({seed:'hard',difficulty:'Master'}),n=generateRemix({seed:'hard',difficulty:'Nightmare'}),n2=generateRemix({seed:'hard',difficulty:'Nightmare'});
 const ca=buildCourse(a.course),cn=buildCourse(n.course);
 ok('Insane and Nightmare stand at the top of the pattern/technique ladder',
   a.patterns.length>=m.patterns.length&&n.patterns.length>=m.patterns.length&&
   RANK_TECHNIQUES.Nightmare>RANK_TECHNIQUES.Insane,
   `${m.patterns.length}/${a.patterns.length}/${n.patterns.length} patterns, ${RANK_TECHNIQUES.Master}/${RANK_TECHNIQUES.Insane}/${RANK_TECHNIQUES.Nightmare} techniques`);
 ok('hard ranks use a tighter jump-tick window than Master',
   RANK_TARGETS.Insane.max<RANK_TARGETS.Master.max&&RANK_TARGETS.Nightmare.pixelShare>RANK_TARGETS.Master.pixelShare,
   `${RANK_TARGETS.Master.min}..${RANK_TARGETS.Master.max} / ${RANK_TARGETS.Insane.min}..${RANK_TARGETS.Insane.max}`);
 ok('hard rank courses have one or two checkpoints',ca.checkpoints.length>=1&&ca.checkpoints.length<=2&&cn.checkpoints.length>=1&&cn.checkpoints.length<=2,`${ca.checkpoints.length}/${cn.checkpoints.length}`);
 ok('Nightmare is deterministic and differs from Insane',JSON.stringify(n.course)===JSON.stringify(n2.course)&&sig(n)!==sig(a));}

// ── the generator contract replaces the old exact-output fingerprints ──
function checkShortLinks(r){
 const st=steps(r),mid=Math.floor(r.spans.length/2),hard=r.course.difficulty==='Nightmare';
 const links=r.spans.slice(1).map((span,i)=>st.slice(r.spans[i].start+r.spans[i].jumps,span.start));
 ok(r.course.difficulty+' keeps a single midpoint checkpoint',st.filter(s=>s.role==='checkpoint').length===1&&links[mid-1][0].role==='checkpoint');
 ok(r.course.difficulty+' mixes short offset landings with precision jumps',r.scored.some(i=>st[i].gap>=3)&&links.every((link,i)=>
   i===mid-1||link.length>=3&&link.slice(0,-1).every(s=>s.gap<=2&&s.width<=(hard?1:2)&&s.length<=2)&&link[0].shift*link[1].shift<0));
}
{const rs=RANKS.map(d=>generateRemix({seed:'4821',difficulty:d}));
 checkShortLinks(rs[1]);checkShortLinks(rs[6]);
 ok('every rank uses only patterns from its allowed list',rs.every((r,i)=>r.patterns.every(id=>RANK_PATTERNS[RANKS[i]].includes(id))));
 ok('every rank meets its technique floor for seed 4821',rs.every((r,i)=>r.techniques.length>=RANK_TECHNIQUES[RANKS[i]]),rs.map(r=>r.techniques.length).join(','));}

// ── input errors ──
{let e1='',e2='';try{generateRemix({seed:'1',difficulty:'Nope'})}catch(e){e1=e.message}try{generateRemix({seed:''})}catch(e){e2=e.message}
 ok('unknown difficulty is rejected',/unknown difficulty/.test(e1),e1);ok('empty seed is rejected',/seed is required/.test(e2),e2)}

// ── mirror ──
{const src=COURSES.find(c=>c.id==='neo').sections[0].steps;
 ok('mirror twice returns the original steps',JSON.stringify(mirrorSteps(mirrorSteps(src)))===JSON.stringify(src));
 const base={id:'m',name:'m',difficulty:'Beginner',category:'course',estimate:'1 min',medals:[3,2,1],requires:[],techniques:[]};
 const A=route({...base,sections:[{id:'a',steps:src}]}),B=route({...base,sections:[{id:'a',steps:mirrorSteps(src)}]});
 ok('a mirrored course is the exact left/right mirror of the original geometry',A.length===B.length&&A.every((p,i)=>Math.abs(p.x+B[i].x)<1e-9&&Math.abs(p.z-B[i].z)<1e-9&&p.y===B[i].y&&p.w===B[i].w));}

// ── jitter is the per-step variation switch ──
{const span=(r,id)=>r.spans.find(s=>s.id===id);
 const a=generateRemix({seed:'j1',difficulty:'Beginner',jitter:false}),b=generateRemix({seed:'j2',difficulty:'Beginner',jitter:false});
 const sa=span(a,'precision-line'),sb=span(b,'precision-line');
 ok('jitter off reuses the same first valid pattern choices',!!sa&&!!sb&&
   JSON.stringify(steps(a).slice(sa.start,sa.start+sa.jumps))===JSON.stringify(steps(b).slice(sb.start,sb.start+sb.jumps)));
 ok('jitter off still gives a different course for a different seed',sig(a)!==sig(b));}

// ── every generated course is valid and reachable ──
const SEEDS=['1','7','42','4821','90210','alpha'];
for(const d of RANKS){let bad=[],maxPlat=0,cp=0;
  for(const seed of SEEDS){const r=generateRemix({seed,difficulty:d}),c=r.course;
    const errs=validateCourse(c);const b=buildCourse(c);const R=b.solids.filter(p=>p.kind==='platform');
    maxPlat=Math.max(maxPlat,R.length);
    if(errs.length||!b.start||!b.finish||!b.checkpoints.length||!routeReachable(c).ok)bad.push(seed);if(b.checkpoints.length)cp++}
  ok(`${d}: ${SEEDS.length} seeds build, validate, have start+checkpoint+finish and every jump is reachable`,bad.length===0,bad.join(',')+` (max ${maxPlat} platforms)`)}
{let bad=[];
 for(const d of RANKS){for(const seed of ['1','2','3','4','5','6']){
   const r=generateRemix({seed,difficulty:d}),b=buildCourse(r.course),floor=RANK_TECHNIQUES[d],allowed=RANK_PATTERNS[d];
   if(validateCourse(r.course).length||!b.start||!b.finish||!b.checkpoints.length||!routeReachable(r.course).ok)bad.push(`${d}/${seed}`);
   if(r.techniques.length<floor||new Set(r.techniques).size!==r.techniques.length||!r.patterns.every(id=>allowed.includes(id)))bad.push(`${d}/${seed}:tech`);
   if(r.patterns.length<[3,4,4,5,5,6,6][RANKS.indexOf(d)])bad.push(`${d}/${seed}:count`);}}
 ok('every rank and seed 1-6 meets the pattern count, technique floor and reachability',bad.length===0,bad.slice(0,4).join(','));}
{let bad=[];const means={};
 for(const d of RANKS){const all=[];for(const seed of ['1','2','3','4','5','6']){
   const r=generateRemix({seed,difficulty:d}),ticks=scoredTicks(r),share=ticks.filter(t=>t===1).length/ticks.length;
   if(share+1e-9<RANK_TARGETS[d].pixelShare)bad.push(`${d}/${seed}:${share.toFixed(2)}`);all.push(...ticks)}
   means[d]=all.reduce((a,b)=>a+b,0)/all.length}
 ok('every rank and seed 1-6 reaches the course pixel share',bad.length===0,bad.slice(0,4).join(','));
 ok('mean working ticks never increase from Beginner to Nightmare',RANKS.every((d,i)=>!i||means[RANKS[i-1]]>=means[d]),RANKS.map(d=>`${d} ${means[d].toFixed(2)}`).join(' · '));}
{let bad=[],ticksBad=[],checked=0;
 for(const d of ['Beginner','Intermediate','Advanced','Expert']){for(const seed of ['1','7','42']){
   const r=generateRemix({seed,difficulty:d,mods:{noSprint:true}}),ticks=scoredTicks(r,false),t=RANK_TARGETS[d];
   checked+=ticks.length;
   ticks.forEach((n,i)=>{if(n<t.min||n>t.max)ticksBad.push(`${d}/${seed}#${i} ${n}`)});
   if(!routeReachable(r.course,{sprint:false}).ok)bad.push(d+seed)}}
 ok('no-sprint courses at Beginner..Expert can be finished by walk-jumping every gap',bad.length===0,bad.join(','));
 ok('no-sprint courses keep every scored step inside the rank’s walking window',ticksBad.length===0&&checked>40,ticksBad.slice(0,4).join('; ')+` (${checked} steps checked)`);}

// ── variety ──
{const sigs=new Set();for(let i=0;i<60;i++)sigs.add(sig(generateRemix({seed:String(1000+i),difficulty:'Intermediate'})));
 ok('60 consecutive seeds give 60 distinct courses',sigs.size===60,`${sigs.size} distinct`);}
{const used=new Set();for(let i=0;i<30;i++)generateRemix({seed:'v'+i,difficulty:'Advanced'}).patterns.forEach(s=>used.add(s));
 ok('Advanced remixes draw on many patterns',used.size>=6,[...used].join(','))}

// ── medals ──
{let good=true;for(const d of RANKS){const m=generateRemix({seed:'med',difficulty:d}).course.medals;if(!(m[0]>m[1]&&m[1]>m[2]&&m[2]>=8&&m.every(Number.isInteger)))good=false}
 ok('medal times are whole seconds, strictly decreasing, with a sane floor',good);
 const a=generateRemix({seed:'x',difficulty:'Beginner'}).course.medals[0],b=generateRemix({seed:'x',difficulty:'Beginner',mods:{noSprint:true}}).course.medals[0];
 ok('a no-sprint course has more generous medal times',b>a,`${a} -> ${b}`);}

// ── modifiers ──
{const r=runRules({noSprint:true,noSneak:true,threeLives:true,noCheckpoints:true,timeAttack:true},{medals:[90,60,40]});
 ok('rules: every modifier is enforced',!r.sprintAllowed&&!r.sneakAllowed&&!r.checkpointsActive&&r.lives===3&&r.timeLimit===60,JSON.stringify(r));
 const n=runRules({});ok('rules: no modifiers means no restrictions',n.sprintAllowed&&n.sneakAllowed&&n.checkpointsActive&&n.lives===Infinity&&n.timeLimit===Infinity);
 const h=runRules({oneLife:true,goldOrBust:true},{medals:[90,60,40]});
 ok('rules: oneLife ends on the first fall and goldOrBust uses the Gold time',h.lives===1&&h.timeLimit===40,JSON.stringify(h));
 const both=runRules({threeLives:true,timeAttack:true,goldOrBust:true},{medals:[90,60,40]});
 ok('rules: oneLife overrides threeLives and goldOrBust tightens timeAttack',runRules({threeLives:true,oneLife:true},{medals:[90,60,40]}).lives===1&&both.timeLimit===40);
 ok('new modifiers are appended last and encode as ol/gb',MODIFIER_IDS.slice(-2).join(',')==='oneLife,goldOrBust'&&remixId('9','Nightmare',{oneLife:true,goldOrBust:true})==='remix-n-9-msj-olgb');
 ok('every modifier has a label, description and medal multiplier',MODIFIER_IDS.every(k=>MODIFIERS[k].label&&MODIFIERS[k].desc&&MODIFIERS[k].medalMult>=1));}

// ── slabs ──
{const slabId=r=>steps(r).some(s=>s.height===.5||(s.rise&&Math.abs(s.rise*2-Math.round(s.rise*2))<1e-9&&Math.abs(s.rise-Math.round(s.rise))>1e-9));
 let withSlabs=0,withoutSlabs=0;
 for(let i=0;i<24;i++){if(slabId(generateRemix({seed:'sl'+i,difficulty:'Advanced'})))withSlabs++;if(slabId(generateRemix({seed:'sl'+i,difficulty:'Advanced',slabs:false})))withoutSlabs++}
 ok('slabs on: a good share of courses contain half-block platforms',withSlabs>=8,`${withSlabs}/24`);
 ok('slabs off: no half-block platforms appear',withoutSlabs===0,`${withoutSlabs}/24`);}
{const slabIds=['slab-drop-reach','slab-rise-short','slab-climb','slab-ceiling'];
 const hits={};let withSlab=null;
 for(const d of RANKS.slice(2)){hits[d]=0;for(let i=0;i<12;i++){const r=generateRemix({seed:'sp'+i,difficulty:d});
   if(r.patterns.some(id=>slabIds.includes(id))){hits[d]++;withSlab=withSlab||r}}}
 ok('slabs on: at least half of 12 seeds at Advanced+ contain a slab pattern',RANKS.slice(2).every(d=>hits[d]>=6),RANKS.slice(2).map(d=>`${d} ${hits[d]}/12`).join(' · '));
 const half=withSlab?steps(withSlab).filter(s=>s.height===.5).length:0;
 const solids=withSlab?buildCourse(withSlab.course).solids.filter(s=>s.kind==='platform'&&s.th===.5):[];
 ok('slab pattern platforms are half-block thick',half>0&&solids.length===half,`${half} steps / ${solids.length} solids`);}

console.log(`\n${pass} passed, ${fail} failed (remix tests)`);process.exit(fail?1:0);
