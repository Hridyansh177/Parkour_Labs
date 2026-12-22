import assert from 'node:assert/strict';
import {RANKS} from '../src/remix.js';
import {generateMixed,mixedId,compileMixed} from '../src/mixed.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {jumpTicks} from '../src/hardness.js';
import {createRuntime} from '../src/mechanics.js';

const ranges=[[25,35],[35,45],[45,55],[50,65],[60,75],[70,90],[85,110]];
for(const [rank,difficulty] of RANKS.entries())for(const walk of [false,true]){
  const opts={seed:walk?'42':'31',difficulty,mods:{noSprint:walk},randomObstacles:true,fullRun:true,
    mirror:!walk,slabs:!walk,jitter:!walk};
  const {course}=generateMixed(opts);
  assert.equal(course.id,mixedId(opts.seed,difficulty,opts.mods,opts));
  assert.notEqual(course.id,mixedId(opts.seed,difficulty,opts.mods,{...opts,fullRun:false}));
  assert.deepEqual(validateCourse(course),[]);
  const steps=course.sections[0].steps;
  const [min,max]=ranges[rank];
  assert.ok(steps.length>=min&&steps.length<=max,difficulty+' '+steps.length);
  const checkpoints=steps.flatMap((p,i)=>p.role==='checkpoint'?[i]:[]);
  assert.ok(checkpoints.length>=2);
  assert.ok(checkpoints.concat(steps.length).every((i,k)=>i-(checkpoints[k-1]??0)<=32));
  const precise=steps.filter(p=>p.id?.startsWith('timing-'));
  if(rank===3||rank===4){
    const pairs=steps.filter((p,i)=>p.id?.startsWith('timing-')&&steps[i+1]?.id?.startsWith('timing-'));
    assert.equal(pairs.length,rank===4?4:0,difficulty+' linked takeoffs');
    assert.ok(pairs.every(p=>p.rise!==steps[steps.indexOf(p)+1].rise));
    assert.ok(course.id.includes(rank===4?'-mixed9-':'-mixed8-'));
  }
  assert.ok(precise.length>=[0,0,5,7,10,14,21][rank]);
  for(const p of precise){
    const window=jumpTicks({...p,depth:p.length,sprint:!walk});
    assert.ok(window>0&&window<=2,'timing window '+window);
  }
  const compiled=buildCourse(course),solids=compiled.solids;
  if(rank>=4){
    assert.ok(solids.some(p=>p.t==='slime'));
    assert.ok(solids.some(p=>p.kind==='wall'&&p.d===2));
    const rt=createRuntime(compiled);
    if(rt.ladders.length)assert.ok(rt.ladders.some(l=>l.facing==='E'||l.facing==='W'));
  }
  if(rank>=5){
    assert.ok(solids.some(p=>p.id.startsWith('catch-')&&p.w===3/16));
    const runtime=compileMixed(course),rt=createRuntime(runtime);
    for(const p of solids.filter(p=>p.id.startsWith('catch-'))){
      const plate=rt.trapdoors.find(td=>td.id==='plate-'+p.id);
      assert.ok(plate.open);
      assert.ok(!runtime.solids.some(q=>q.id===p.id));
      for(const key of ['x','y','z','w','d','th'])assert.ok(Math.abs(plate.collider[key]-(p[key]??1))<1e-8);
    }
  }
  if(rank>=3){
    assert.ok(solids.some(p=>p.kind==='wall'));
    assert.ok(solids.some(p=>p.kind==='ceiling'));
  }
  if(rank>=4)assert.ok(steps.some(p=>p.turn));
  if(rank===6)assert.deepEqual(generateMixed(opts).course,course);
  console.log(difficulty,walk?'walk':'sprint',steps.length,precise.length);
}

import {obstacleLayout} from '../src/mixed.js';
{
  const samples=new Map();
  for(let i=0;i<100;i++){
    const plan=obstacleLayout(String(i),'Advanced',true);
    assert.equal(new Set(plan.order).size,7);
    for(const kind of plan.order)samples.set(kind,String(i));
  }
  for(const kind of ['spring','shutters','dogleg','brakes']){
    assert.ok(samples.has(kind),'missing '+kind);
    const seed=samples.get(kind),difficulty='Advanced';
    const {course,sources}=generateMixed({seed,difficulty,randomObstacles:true,fullRun:true});
    assert.deepEqual(sources.map(s=>s.split('-')[0]),obstacleLayout(seed,difficulty,true).order);
    const compiled=compileMixed(course);
    if(kind==='spring')assert.ok(compiled.solids.some(p=>p.t==='slime'));
    if(kind==='shutters'){
      const rt=createRuntime(compiled),plate=rt.trapdoors.find(t=>t.id==='swing-landing');
      assert.ok(plate.open);
      assert.ok(!compiled.solids.some(p=>p.id==='swing-landing'));
      const s={x:plate.x,y:plate.y,z:plate.z+2.5,pose:'stand'};
      assert.ok(rt.interact(s,0,-Math.atan2(1.62,2.5)).ok);
      assert.ok(!plate.open);
      assert.equal(plate.collider.th,3/16);
    }
  }
  console.log('Mixed section pool, preview and movable landing passed');
}

// Nightmare's one-block run-up used to overshoot the shutter on every retry.
for(const seed of ['6','7','12']){
  const opts={seed,difficulty:'Nightmare',randomObstacles:true,fullRun:true};
  const {course,attempt}=generateMixed(opts);
  assert.equal(attempt,0,'reachable without retries for '+seed);
  const pads=buildCourse(course).solids.filter(p=>p.kind==='platform');
  const i=pads.findIndex(p=>p.id==='swing-proxy');
  assert.ok(i>0);
  const start=pads[i-1],rt=createRuntime(compileMixed(course));
  const hinge=rt.trapdoors.find(t=>t.id==='swing-landing');
  const player={x:start.x,y:start.y,z:start.z,pose:'stand'};
  assert.ok(rt.interact(player,0,-Math.atan2(1.62,start.z-hinge.z)).ok);
  assert.equal(hinge.open,false);
  assert.equal(hinge.collider.z,pads[i].z);
}
console.log('Nightmare shutter seeds start and can lower the trapdoor from the approach');

// Compare the actual first three landings, ignoring left/right mirroring.
const starts={Insane:new Set(),Nightmare:new Set()};
for(const seed of ['1','2','3','4','5','6','7','8','9','10','11','12','121324','123456','363533','956017']){
 const shapes=[];
 for(const difficulty of Object.keys(starts)){
  const opts={seed,difficulty,fullRun:true,randomObstacles:true};
  const {course}=generateMixed(opts);
  const steps=course.sections[0].steps;
  const first=steps.slice(0,3);
  assert.ok(first.every(p=>!p.turn),difficulty+' starts on a corner, seed '+seed);
  assert.ok(steps.slice(3).some(p=>p.turn));
  const shape=first.map(p=>[p.rise||0,p.surface||'',p.obstacles?.[0]?.kind||'',p.width].join('/')).join('|');
  starts[difficulty].add(shape);shapes.push(shape);
  if(seed==='1')assert.deepEqual(generateMixed(opts).course,course);
 }
 assert.notEqual(shapes[0],shapes[1],'same start at both ranks for '+seed);
}
for(const [rank,shapes] of Object.entries(starts))assert.ok(shapes.size>=4,rank+' needs varied openings');
console.log('Insane and Nightmare opening variety passed');
