// Training-library tests: the 15 focused courses, their metadata, geometry sanity, and the
// mechanics they claim to train. These are regression checks, not real-client parity proof.
// Run: npm test   (or: node tests/training-tests.js)
import {TRAINING_COURSES} from '../src/training-courses.js';
import {COURSES} from '../src/courses.js';
import {validateCourseSet,validateCourse,buildCourse} from '../src/course-builder.js';
import {TECHNIQUE_IDS,techniqueById} from '../src/techniques.js';
import {createRuntime} from '../src/mechanics.js';
import {createState,tick,PROFILE,bounds} from '../src/physics.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-9)=>Math.abs(a-b)<e;
const route=c=>c.solids.filter(p=>p.kind==='platform');
const overlap=(a,b)=>{const A=bounds(a),B=bounds(b);return A[0]<B[1]-1e-9&&B[0]<A[1]-1e-9&&A[2]<B[3]-1e-9&&B[2]<A[3]-1e-9&&A[4]<B[5]-1e-9&&B[4]<A[5]-1e-9};

// ── registry ──
ok('15 training courses',TRAINING_COURSES.length===15,TRAINING_COURSES.map(c=>c.id).join(','));
ok('training course set validates',validateCourseSet(TRAINING_COURSES).length===0,validateCourseSet(TRAINING_COURSES).join('; '));
ok('training ids do not collide with campaign ids',TRAINING_COURSES.every(c=>!COURSES.some(k=>k.id===c.id)));
ok('training ids are unique',new Set(TRAINING_COURSES.map(c=>c.id)).size===15);
ok('difficulty split is 5 Beginner / 5 Intermediate / 5 Advanced',
  ['Beginner','Intermediate','Advanced'].every(d=>TRAINING_COURSES.filter(c=>c.difficulty===d).length===5));
ok('every course is a skill course and unlocked',TRAINING_COURSES.every(c=>c.category==='skill'&&Array.isArray(c.requires)&&c.requires.length===0));
ok('every course has a unique name',new Set(TRAINING_COURSES.map(c=>c.name)).size===15);

// ── metadata ──
ok('every course has at least one known technique tag',TRAINING_COURSES.every(c=>c.techniques.length>0&&c.techniques.every(t=>TECHNIQUE_IDS.includes(t))));
ok('technique tags are duplicate-free',TRAINING_COURSES.every(c=>new Set(c.techniques).size===c.techniques.length));
ok('no course tags the blocked ladder technique',TRAINING_COURSES.every(c=>!c.techniques.includes('ladder')));
ok('the quad tag is used only by Quad Run',TRAINING_COURSES.filter(c=>c.techniques.includes('quad')).map(c=>c.id).join(',')==='t-quad-run');
ok('every course has drill metadata with an objective',TRAINING_COURSES.every(c=>c.drill&&typeof c.drill.objective==='string'&&c.drill.objective.length>0));
ok('drill metadata validates for every course',TRAINING_COURSES.every(c=>validateCourse(c,{playable:true}).length===0));
ok('every course has exactly one finish and at least one checkpoint',
  TRAINING_COURSES.every(c=>{const b=buildCourse(c);return b.finishes.length===1&&b.checkpoints.length>=1&&b.finish===route(b).at(-1)}));
ok('every course has a start platform and finite bounds',
  TRAINING_COURSES.every(c=>{const b=buildCourse(c);return b.start.t==='start'&&Object.values(b.bounds.min).every(Number.isFinite)&&Object.values(b.bounds.max).every(Number.isFinite)}));
ok('medals are strictly decreasing for every course',TRAINING_COURSES.every(c=>c.medals.length===3&&c.medals[0]>c.medals[1]&&c.medals[1]>c.medals[2]));

// ── geometry sanity ──
for(const c of TRAINING_COURSES){const b=buildCourse(c);
  const bad=[];for(let i=0;i<b.solids.length;i++)for(let j=i+1;j<b.solids.length;j++)if(overlap(b.solids[i],b.solids[j]))bad.push(`${b.solids[i].id}/${b.solids[j].id}`);
  ok(`no overlapping solids: ${c.id}`,bad.length===0,bad.slice(0,3).join(', '));
}
const whole=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v-Math.round(v))<1e-9;
{
  const bad=[];
  for(const c of TRAINING_COURSES)for(const s of c.sections.flatMap(sec=>sec.steps||[])){
    for(const k of ['gap','width','rise','shift','length'])if(s[k]!==undefined&&!whole(s[k]))bad.push(`${c.id}:${s.id??'step'}:${k}=${s[k]}`);
    for(const o of s.obstacles||[])for(const k of ['lateral','along','length','width','height','topAbove','clearance'])if(o[k]!==undefined&&!whole(o[k]))bad.push(`${c.id}:${s.id??'step'}:obstacle.${k}=${o[k]}`);
  }
  ok('training geometry uses whole-block units',bad.length===0,bad.slice(0,4).join(', '));
}
ok('every non-4-block step is within the measured sprint-jump margin',
  TRAINING_COURSES.every(c=>c.sections.flatMap(s=>s.steps||[]).every(s=>s.gap<=3.5||s.gap===4)));
ok('4-block gaps appear only in the two jump-4 courses',
  TRAINING_COURSES.filter(c=>c.sections.flatMap(s=>s.steps||[]).some(s=>s.gap===4)).map(c=>c.id).sort().join(',')==='t-four-block,t-quad-run');
ok('every 4-block gap has a runway of at least 5 blocks before it',
  TRAINING_COURSES.every(c=>{const steps=c.sections.flatMap(s=>s.steps||[]);return steps.every((s,i)=>s.gap!==4||i>0&&(steps[i-1].length??2)>=5)}));

// ── technique coverage ──
const tagged=new Set(TRAINING_COURSES.flatMap(c=>c.techniques));
ok('training library covers the ready jump family',['basic','sprint','diagonal','jump-3','jump-4','head-hitter','momentum'].every(t=>tagged.has(t)));
ok('training library covers the neo/corner/combo families',['neo-1','neo-2','corner','combo'].every(t=>tagged.has(t)));
ok('training library covers the quad training label',tagged.has('quad'));

// ── mechanics claimed by the courses ──
ok('head-hitter courses contain 2-high ceilings over their platforms',['t-low-ceiling','t-final-mix'].every(id=>{
  const b=buildCourse(TRAINING_COURSES.find(c=>c.id===id));
  return b.solids.some(p=>p.kind==='ceiling'&&(()=>{const top=p.y-(p.th||1)-2;
    return b.solids.some(q=>q.kind==='platform'&&near(q.y,top)&&near(q.x,p.x)&&near(q.z,p.z))})());
}));
{const c=TRAINING_COURSES.find(c=>c.id==='t-low-ceiling'),b=buildCourse(c),ce=b.solids.find(p=>p.kind==='ceiling');
 const top=ce.y-(ce.th||1)-2;const s=createState(ce.x,top+.01,ce.z);s.ground=true;s.on=b.solids.find(p=>p.kind==='platform'&&near(p.y,top));
 tick(s,{yaw:0,jump:true},b.solids);let apex=0;for(let i=0;i<8;i++){apex=Math.max(apex,s.y-top);tick(s,{yaw:0},b.solids)}
 ok('the authored head-hitter caps a jump at 0.2',apex<=.2+1e-6,`apex=${apex.toFixed(3)}`);}
ok('neo/corner courses contain mid-gap pillars',['t-neo-intro','t-corner-cut','t-double-neo','t-final-mix'].every(id=>{
  const c=TRAINING_COURSES.find(c=>c.id===id);return c.sections.flatMap(s=>s.steps||[]).some(s=>(s.obstacles||[]).some(o=>o.kind==='wall'&&o.anchor==='gap'));
}));
ok('momentum courses contain ice platforms',['t-momentum-line','t-ice-chain','t-final-mix'].every(id=>{
  const c=TRAINING_COURSES.find(c=>c.id===id);return c.sections.flatMap(s=>s.steps||[]).some(s=>s.surface==='ice');
}));

// ── ladder ascent: the course must actually be climbable without jump-off ──
{const c=TRAINING_COURSES.find(c=>c.id==='t-ladder-ascent'),comp=buildCourse(c),rt=createRuntime(comp);
 const base=comp.solids.find(p=>p.id==='approach.1'),s=createState(0,base.y+.01,base.z);s.ground=true;s.on=base;
 let top=false;for(let i=0;i<240&&!top;i++){tick(s,{yaw:0,f:true},rt.world,PROFILE,rt.env);if(s.ground&&s.on&&s.on.id==='ladder-top')top=true;if(s.y<-5)break}
 ok('ladder ascent reaches the top checkpoint by climbing (no jump-off)',top,`y=${s.y.toFixed(2)} on=${s.on&&s.on.id}`);}

// ── 4-block gaps: each must be clearable from its authored runway with the late-jump tick ──
function clearGap(A,B,startZ,off){
  const s=createState(0,A.y+.01,startZ);s.ground=true;s.on=A;let jumped=false;
  for(let t=0;t<140;t++){const go=!jumped&&s.z<=A.z-A.d/2+off;tick(s,{yaw:0,f:true,sprintKey:true,jump:go},[A,B]);if(go)jumped=true;
    if(s.ground&&s.on===B)return true;if(s.y<-5)return false}
  return false;
}
for(const id of ['t-four-block','t-quad-run']){const c=TRAINING_COURSES.find(c=>c.id===id),plats=route(buildCourse(c));let all=true;
  for(let i=1;i<plats.length;i++){const A=plats[i-1],B=plats[i];if(!near((A.z-A.d/2)-(B.z+B.d/2),4))continue;
    let ok=false;for(let off=-1;off<=2;off+=.02)if(clearGap(A,B,A.z+A.d/2-.6,off)){ok=true;break}
    all&&=ok}
  ok(`every 4-block gap clears from its runway: ${id}`,all);}

// ── route feasibility: every consecutive platform pair is reachable by a sprint jump ──
// Searches a small grid of take-off and landing points plus the jump tick. This catches a course
// whose pillars or ceilings leave no usable line, without pretending to be a human playthrough.
function grid(p,inset,n){const out=[];
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({
    x:p.x-p.w/2+inset+(p.w-2*inset)*(n===1?.5:i/(n-1)),
    z:p.z-p.d/2+inset+(p.d-2*inset)*(n===1?.5:j/(n-1))});
  return out}
function gapReachable(A,B,world){
  for(const st of grid(A,.4,3))for(const tg of grid(B,.4,3)){
    const dx=tg.x-st.x,dz=tg.z-st.z,D=Math.hypot(dx,dz);if(D<.2)continue;
    for(let jumpAt=0;jumpAt<=24;jumpAt++){
      const s=createState(st.x,A.y+.001,st.z);s.ground=true;s.on=A;s.sprint=true;
      s.vx=dx/D*.28;s.vz=dz/D*.28; // arrive at sprint speed, as a player would after a landing
      for(let t=0;t<80;t++){
        const yaw=Math.atan2(-(tg.x-s.x),-(tg.z-s.z));
        tick(s,{yaw,f:true,sprintKey:true,jump:t===jumpAt},world);
        if(s.ground&&s.on===B)return true;
        if(s.y<-8)break;
      }
    }
  }
  return false}
for(const c of TRAINING_COURSES){const b=buildCourse(c),plats=route(b),bad=[];
  for(let i=0;i<plats.length-1;i++){const A=plats[i],B=plats[i+1];
    if(B.y-A.y>1.25)continue; // the ladder transition is a climb, tested above
    if(!gapReachable(A,B,b.solids))bad.push(`${A.id}->${B.id}`)}
  ok(`every jump gap is reachable: ${c.id}`,bad.length===0,bad.join(', '));}

console.log(`\n${pass} passed, ${fail} failed (training tests)`);
process.exit(fail?1:0);
