import assert from 'node:assert/strict';
import {RANKS} from '../src/remix.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {generateMixed,obstacleLayout} from '../src/mixed.js';

for(let i=0;i<64;i++){
  const plan=obstacleLayout(String(i),'Beginner');
  assert.ok(!plan.order.some(k=>['perch','pins','weave'].includes(k)));
  assert.ok(!plan.hatch);
}
for(const walk of [false,true]){
  let previous=Infinity;
  for(const [rank,difficulty] of RANKS.slice(0,6).entries()){
    const opts={seed:walk?'42':'31',difficulty,mods:{noSprint:walk},randomObstacles:true,slabs:!walk,mirror:!walk,jitter:!walk};
    const {course,sources}=generateMixed(opts);
    assert.deepEqual(validateCourse(course),[]);
    assert.deepEqual(sources.map(s=>s.split('-')[0]),obstacleLayout(opts.seed,difficulty).order);
    const steps=course.sections[0].steps;
    assert.equal(steps.filter(p=>p.role==='checkpoint').length,2);
    const links=steps.filter(p=>p.role==='normal');
    assert.equal(links.length,4);
    const area=links.reduce((a,p)=>a+p.width*p.length,0);
    assert.ok(area<previous,difficulty+' landing area');
    previous=area;
    const turns=links.filter(p=>p.heading!=='N');
    if(rank===0)assert.ok(links.every(p=>p.width>=3&&!p.shift));
    if(rank===1)assert.ok(links.every(p=>Math.abs(p.shift)>=1));
    if(rank===2)assert.deepEqual(new Set(links.map(p=>p.rise)),new Set([-1,1]));
    if(rank===3||rank===5){
      assert.equal(turns.length,2);
      for(const p of turns)assert.equal(steps[steps.indexOf(p)+1].heading,'N');
    }
    if(rank===4)assert.ok(links.every(p=>p.width<=1.25&&Math.abs(p.shift)>=1));
    if(rank===5)assert.ok(links.every(p=>p.width===1&&p.length===1));
    assert.ok(buildCourse(course).solids.length<=55);
  }
}
console.log('12 Mixed progression checks passed');
