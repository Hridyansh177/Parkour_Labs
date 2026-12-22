import assert from 'node:assert/strict';
import {generateMixed,mixedId,obstacleLayout} from '../src/mixed.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {createRuntime} from '../src/mechanics.js';

const difficulty='Intermediate',samples=new Map(),sets=new Set();
for(let i=0;i<128;i++){
  const seed=String(i),plan=obstacleLayout(seed,difficulty);
  assert.deepEqual(obstacleLayout(seed,difficulty),plan);
  assert.equal(new Set(plan.order).size,7);
  sets.add([...plan.order].sort().join());
  const devices=plan.deck<0?'none':plan.hatch?'hatch':'ladder';
  const key=[devices,plan.order.includes('perch'),plan.order.includes('pins')].join('/');
  if(!samples.has(key))samples.set(key,{plan,seed});
}
assert.equal(samples.size,12);
assert.ok(sets.size>50);
for(const key of samples.keys()){
  const {seed,plan}=samples.get(key);
  const opts={seed,difficulty,randomObstacles:true,mods:{noSprint:key.startsWith('ladder')}};
  const {course,sources}=generateMixed(opts);
  assert.deepEqual(validateCourse(course),[]);
  assert.equal(course.id,mixedId(seed,difficulty,opts.mods,opts));
  assert.notEqual(course.id,mixedId(seed,difficulty,opts.mods));
  assert.deepEqual(sources.map(s=>s.split('-')[0]),plan.order);
  const comp=buildCourse(course),rt=createRuntime(comp);
  assert.equal(rt.ladders.length,Number(plan.deck>=0));
  assert.equal(rt.trapdoors.length,Number(plan.hatch));
  assert.equal(comp.solids.some(p=>p.id==='mixed-fence'),plan.order.includes('perch'));
  assert.equal(comp.solids.some(p=>p.id==='mixed-pot'),plan.order.includes('pins'));
  assert.equal(comp.solids.filter(p=>p.t==='cp').length,2);
  assert.ok(comp.solids.length<=55);
  console.log(seed,key);
}
console.log(sets.size+' different section sets, all 12 equipment combinations passed');
