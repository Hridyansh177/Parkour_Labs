import assert from 'node:assert/strict';
import {generateMixed,mixedId,mixedLayout} from '../src/mixed.js';
import {classicId,RANKS,routeReachable} from '../src/remix.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {createRuntime} from '../src/mechanics.js';
import {createState,tick} from '../src/physics.js';

let count=0;
const layouts=Array.from({length:64},(_,i)=>mixedLayout(String(i),'Intermediate'));
assert.ok(new Set(layouts.slice(0,10).map(l=>l.order.join(','))).size>=9);
assert.deepEqual(mixedLayout('0','Intermediate'),layouts[0]);
assert.ok(new Set(layouts.map(l=>l.order[0])).size>=5);
assert.ok(new Set(layouts.map(l=>l.order.at(-1))).size>=5);
assert.ok(new Set(layouts.map(l=>l.deck)).size>=5);
assert.equal(new Set(layouts.map(l=>l.split)).size,2);
assert.equal(new Set(layouts.map(l=>l.bypass)).size,2);
for(const difficulty of RANKS)for(const walk of [false,true]){
  const opts={seed:'quay-'+difficulty,difficulty,mods:{noSprint:walk},mirror:!walk,jitter:!walk,slabs:!walk};
  const {course,sources}=generateMixed(opts);
  assert.deepEqual(generateMixed(opts).course,course);
  assert.equal(course.id,mixedId(opts.seed,difficulty,opts.mods,opts));
  assert.notEqual(course.id,classicId(opts.seed,difficulty,opts.mods,opts));
  assert.deepEqual(validateCourse(course),[]);
  assert.equal(new Set(sources).size,sources.length);
  assert.ok(sources.length>=6);
  // The builder omits th for full blocks. Inspect effective collision thickness.
  const solids=buildCourse(course).solids.map(p=>({th:1,...p}));
  const plan=mixedLayout(opts.seed,difficulty);
  assert.deepEqual(sources.map(s=>s.split('-')[0]),plan.order);
  const postIndex=id=>solids.findIndex(s=>s.id===id);
  assert.equal(Math.abs(postIndex('mixed-fence')-postIndex('mixed-pot'))>2,plan.split);
  assert.equal(solids.some(s=>s.id==='mixed-stair-1'),plan.bypass);
  assert.ok(solids.length<=55);
  assert.equal(solids.filter(s=>s.t==='cp').length,2);
  assert.ok(solids.some(s=>s.t==='ice'));
  assert.ok(solids.some(s=>s.kind==='wall'));
  assert.ok(solids.some(s=>s.kind==='ceiling'));
  const rt=createRuntime(buildCourse(course));
  assert.equal(rt.ladders.length,1);
  assert.equal(rt.trapdoors.length,1);
  const [l]=rt.ladders;
  const s=createState(l.x,l.y-3,l.z+1);
  assert.equal(rt.interact(s,0,Math.atan2(3-1.62,1)).ok,true);
  assert.ok(rt.trapdoors[0].open);
  let climbed=false;
  for(let i=0;i<50;i++){
    tick(s,{yaw:0,f:true,jump:true},rt.world,undefined,rt.env);
    if(s.ladder)climbed=true;
    if(s.z<l.z-.6&&s.y>=l.y)break;
  }
  assert.ok(climbed&&s.z<l.z-.6&&s.y>=l.y,'climb through the hatch');
  rt.reset();
  assert.equal(rt.trapdoors[0].open,false);
  assert.ok(solids.some(p=>p.id==='mixed-fence'&&p.w===.25&&p.d===.25));
  assert.ok(solids.some(p=>p.id==='mixed-pot'&&p.w===.375&&p.d===.375));
  if(walk)assert.ok(solids.filter(p=>p.kind==='platform').every(p=>p.th===1));
  assert.ok(routeReachable(course,{sprint:!walk,firstFailure:true}).ok);
  count++;
}
assert.notDeepEqual(generateMixed({seed:'a'}).sources,generateMixed({seed:'b'}).sources);
console.log(count+' Mixed rank and movement combinations passed');
