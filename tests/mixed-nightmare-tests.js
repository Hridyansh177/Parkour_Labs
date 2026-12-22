import assert from 'node:assert/strict';
import {generateMixed} from '../src/mixed.js';
import {jumpTicks} from '../src/hardness.js';
import {buildCourse} from '../src/course-builder.js';

for(const walk of [false,true]){
  const opts={seed:walk?'1':'0',difficulty:'Nightmare',randomObstacles:true,mods:{noSprint:walk}};
  const {course}=generateMixed(opts);
  const steps=course.sections[0].steps;
  const links=steps.filter(p=>p.role==='normal'&&p.heading==='N');
  assert.equal(links.length,4);
  assert.ok(links.every(p=>p.width===1&&p.length===1),'no rest pads outside checkpoints');
  assert.equal(links.filter(p=>p.rise===1).length,2);
  for(const p of links){
    const ticks=jumpTicks({...p,depth:p.length,sprint:!walk});
    assert.ok(ticks>=1&&ticks<=2,'tight but reachable approach');
  }
  assert.equal(steps.filter(p=>p.role==='checkpoint').length,2);
  assert.ok(buildCourse(course).solids.length<=55);
  assert.ok(steps.filter(p=>p.obstacles?.some(o=>o.kind==='ceiling')).every(p=>p.width<=2));
  assert.ok(steps.filter(p=>p.obstacles?.some(o=>o.anchor==='gap')).every(p=>p.width<3));
}
console.log('Mixed Nightmare sprint and walk checks passed');
