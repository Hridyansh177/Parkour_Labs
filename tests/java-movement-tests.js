import assert from 'node:assert/strict';
import {tick,createState} from '../src/physics.js';
import {BoxWorld} from '../src/box-world.js';

import {trialMotion} from '../src/trials.js';

let checks=0;
function equal(a,b){assert.equal(a,b);checks++}
const floor={x:0,y:0,z:0,w:80,d:80,t:'n'};
const grounded=()=>Object.assign(createState(),{ground:true,vy:-.08*Math.fround(.98),on:floor});
const step=(s,input={},world=[floor])=>tick(s,{yaw:0,...input},world);
for(const world of [[floor],BoxWorld.fromSolids([floor])]){
  const s=grounded();
  step(s,{jump:true},world);
  equal(s.y,Math.fround(.42));
  equal(s.vy,(Math.fround(.42)-.08)*Math.fround(.98));
  for(let i=1;i<6;i++)step(s,{},world);
  equal(s.y,1.2522033402537238);
  for(const delay of [6,7]){
    const t=grounded();
    step(t,{f:true},world);
    for(let i=1;i<delay;i++)step(t,{},world);
    step(t,{f:true},world);
    equal(t.sprint,delay===6);
  }
  const t=grounded();
  step(t,{f:true,b:true,sprintKey:true},world);
  equal(t.sprint,false);
  step(t,{f:true},world);step(t,{},world);step(t,{f:true,sprintAllowed:false},world);
  equal(t.sprint,false);
  // The pre-overhaul game held the player in place high above the ground.
  const legacy=grounded();
  const run={f:true,sprintKey:true,classicSneak:true};
  step(legacy,{...run,jump:true},world);
  step(legacy,run,world);
  const before=legacy.z;
  step(legacy,{...run,sneak:true},world);
  equal(legacy.ground,false);
  equal(legacy.pose,'crouch');
  equal(legacy.sprint,true);
  equal(legacy.z,before);
  step(legacy,run,world);
  equal(legacy.pose,'stand');
  equal(legacy.z<before,true);
  const freeFall=createState(0,3,0);
  freeFall.vx=.2;
  step(freeFall,{sneak:true},world);
  equal(freeFall.x,.2);
  const edge=createState(40.25,.1,0);
  edge.vx=.2;
  step(edge,{sneak:true},world);
  equal(edge.x<40.3,true);
}
const honey={...floor,t:'honey',w:7/8,d:7/8,th:15/16};
const jump=grounded();jump.vx=.2;
step(jump,{jump:true},[honey]);
equal(jump.y,Math.fround(.42)*.5);
equal(jump.vx,.2*Math.fround(.4)*Math.fround(Math.fround(.6)*Math.fround(.91)));
const slide=createState(.74,0,0);
slide.vy=-.2;slide.vz=.1;
tick(slide,{yaw:0},[honey],undefined,{honey:[honey]});
equal(slide.vy,(-.05-.08)*Math.fround(.98));
equal(slide.vz,.025*Math.fround(.91));
const field=type=>trialMotion({effects:[{type,x:0,y:2,z:0,w:4,d:4,th:4}]},
  {world:BoxWorld.fromSolids([]),env:{climbables:[]}});
const swim=createState();swim.vx=.1;swim.vy=.1;
field('pool').step(swim,{yaw:0},0);
equal(swim.vx,.1*Math.fround(.8));
equal(swim.vy,.1*Math.fround(.8)-.005);
const stuck=createState();stuck.vy=-.3;
field('web').step(stuck,{yaw:0},0);
equal(stuck.y,-.3*Math.fround(.05));
equal(stuck.vy,-.08*Math.fround(.98));
console.log(checks+' passed, 0 failed (Java movement)');
