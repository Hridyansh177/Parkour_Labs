import assert from 'node:assert/strict';
import {buildCourse} from '../src/course-builder.js';
import {trials,trialRun} from '../src/trials.js';
let count=0;
function eq(a,b){assert.deepEqual(a,b);count++}
eq(trials.length,13);
const names=new Set();
for(const leg of trials){
  const c=buildCourse(leg);
  eq(c.checkpoints.length+1,leg.stages.length);
  eq(c.finishes.length,1);
  eq(c.solids[0].role,'start');
  for(const s of leg.stages)names.add(s.name);
  for(const p of c.solids)assert.ok(p.y>-20);
}
eq(names.size,37);
function clear(r){for(let i=0;i<3;i++)r.land(i)}
function main(bonuses){
  const r=trialRun();
  for(let i=0;i<5;i++){
    eq(r.leg,i*2);r.land(1);eq(r.points,i*(bonuses?9:3));
    clear(r);eq(r.phase,'fork');r.land(2);
    if(bonuses){r.choose(2);eq(r.leg,i*2+1);clear(r)}
    else r.choose(1);
  }
  eq(r.phase,'pick');return r;
}
for(const [choice,score] of [[1,56.25],[2,67.5],[3,90]]){
  const r=main(true);eq(r.points,45);r.choose(choice);clear(r);
  eq(r.score,score);eq(r.phase,'done');r.advance(900);eq(r.score,score);
}
const r=trialRun();clear(r);r.choose(2);r.land(0);r.land(0);eq(r.points,4);
r.land(1);eq(r.step,2);r.leave();eq(r.points,6);eq(r.leg,2);
r.advance(899);eq(r.phase,'main');r.advance(1);eq(r.score,6);eq(r.phase,'done');
const s=main(false);s.choose(3);s.land(0);s.advance(51);s.leave();eq(s.phase,'pick');
s.choose(1);eq(s.remaining,849);s.land(0);eq(s.score,18.75);
const t=main(true);t.choose(2);t.land(0);t.advance(901);t.land(1);eq(t.score,45);
const u=main(false);u.choose(3);u.land(0);u.leave();u.choose(2);eq(u.step,0);
u.land(0);u.land(1);u.leave();u.choose(3);eq(u.step,1);
u.leave();u.choose(2);eq(u.step,2);u.land(2);eq(u.score,22.5);
import {trialMap,trialContact,trialSpawn} from '../src/trials.js';
const map=trialMap();
eq(map.legs.length,13);
for(const bonus of [false,true]){
  const run=trialRun();
  for(let i=0;i<10;i+=2){
    const leg=map.legs[i],side=map.legs[i+1];
    eq(trialSpawn(run,map),leg.start);
    for(const pad of leg.goals)eq(trialContact(run,map,pad),null);
    eq(run.phase,'fork');eq(trialSpawn(run,map),leg.goals[2]);
    eq(side.start.x-leg.goals[2].x,7.5);
    const next=i===8?map.hub:map.legs[i+2].start;
    if(bonus){
      eq(trialContact(run,map,side.start),null);eq(run.phase,'bonus');
      trialContact(run,map,side.goals[0]);eq(trialSpawn(run,map),side.goals[0]);
      trialContact(run,map,side.goals[1]);eq(trialContact(run,map,side.goals[2]),next);
    }else eq(trialContact(run,map,next),null);
    eq(trialSpawn(run,map),next);
  }
  eq(run.phase,'pick');trialContact(run,map,map.legs[12].start);
  eq(run.leg,12);trialContact(run,map,map.legs[12].goals[0]);
  run.leave();eq(trialSpawn(run,map),map.hub);
  eq(trialContact(run,map,map.legs[12].start),map.legs[12].goals[0]);
  run.leave();trialContact(run,map,map.legs[10].start);
  trialContact(run,map,map.legs[10].goals[0]);eq(run.score,bonus?56.25:18.75);
}
const back=trialRun();clear(back);
const fork=map.legs[0].goals[2];
trialContact(back,map,map.legs[1].start);trialContact(back,map,fork);
eq(back.phase,'fork');trialContact(back,map,map.legs[2].start);
eq(back.phase,'main');trialContact(back,map,fork);eq(back.phase,'fork');
trialContact(back,map,map.legs[1].start);trialContact(back,map,map.legs[1].goals[0]);
back.leave();trialContact(back,map,fork);trialContact(back,map,map.legs[1].start);
trialContact(back,map,map.legs[1].goals[0]);eq(back.points,4);
import {createRuntime} from '../src/mechanics.js';
import {createState,tick,PROFILE} from '../src/physics.js';
const rt=createRuntime(map);
function jump(from,to,turn,forward=0){
  const p=createState(from.x,from.y,from.z-forward);
  p.ground=true;p.on=from;
  for(let i=0;i<26;i++){
    tick(p,{f:true,sprintKey:true,jump:i===9,yaw:-turn*Math.PI/2},rt.world,PROFILE,rt.env);
    if(i>9&&p.ground)break;
  }
  eq(p.on===to,true);
}
for(let i=0;i<10;i+=2){
  const end=map.legs[i].goals[2];
  jump(end,map.legs[i+1].start,1);
  jump(end,i===8?map.hub:map.legs[i+2].start,0);
}
for(const turn of [-1,0,1])jump(map.hub,map.legs[11+turn].start,turn,6);
// Verify the resulting collision world, including the rotated east branches.
// A player can overhang by almost half their width, but not by more.
const precision=map.solids.filter(s=>s.precision);
function dropAt(p,x,z){
  const player=createState(x,p.y+.3,z);
  for(let i=0;i<6;i++)tick(player,{yaw:0},rt.world,PROFILE,rt.env);
  return player.ground&&player.y===p.y;
}
for(const [kind,width,height] of [['fence',4,24],['wall',8,24],['bars',2,16],['pane',2,16],
    ['openIron',3,16],['topIron',16,3],['bottomIron',16,3]]){
  const p=precision.find(s=>s.precision===kind&&!s.run);
  eq(!!p,true);
  eq([(p.turn?p.d:p.w)*16,(p.turn?p.w:p.d)*16,p.th*16],[width,kind==='openIron'?16:width,height]);
  const edge=width/32+PROFILE.w/2;
  const at=d=>dropAt(p,p.x+(p.turn?0:d),p.z+(p.turn?d:0));
  eq(at(0),true);eq(at(edge-.001),true);eq(at(edge+.001),false);
}
for(const [kind,width,length] of [['bars',2,34],['pane',2,34],['fence',4,36],['wall',6,24]]){
  const p=precision.find(s=>s.precision===kind&&s.run==='span');
  eq(!!p,true);eq([(p.turn?p.d:p.w)*16,(p.turn?p.w:p.d)*16],[width,length]);
  eq(dropAt(p,p.x,p.z),true);
}
eq(precision.some(p=>p.turn===1&&p.precision==='openIron'),true);
eq(precision.some(p=>p.turn===0&&p.precision==='openIron'),true);
// Trials interaction tests run on the actual course and BoxWorld.
import {climbableAt} from '../src/physics.js';
const devices=rt.devices||[];
eq(devices.length>0,true);
function walk(s,yaw,n,jump=false){
  for(let i=0;i<n;i++)tick(s,{yaw,f:true,jump},rt.world,PROFILE,rt.env);
}
for(const turn of [0,1]){
  const device=type=>devices.find(d=>d.type===type&&d.turn===turn);
  const yaw=-turn*Math.PI/2;
  function behind(d,y,distance){
    return createState(d.x-turn*distance,y,d.z+(1-turn)*distance);
  }
  const gate=device('gate'),floor=gate.y-1;
  eq(gate.collider.th,1.5);eq(gate.collider.w,turn?.25:1);eq(gate.collider.d,turn?1:.25);
  const g=behind(gate,floor,2);
  walk(g,yaw,18);
  eq(g.lastHit,true);eq(rt.interact(g,yaw,-1.12).ok,true);
  eq(gate.collider,null);eq(rt.world.bySolid.has(gate.closedBox),false);
  eq(rt.interact(g,yaw,-1.12).open,false);
  rt.setOpen(gate,true);walk(g,yaw,10);eq(g.lastHit,false);
  const crawl=device('crawl'),s=behind(crawl,crawl.y-3/16-1,.1);
  eq(rt.interact(s,yaw,0).open,false);
  walk(s,yaw,2);eq(s.pose,'swim');
  walk(s,yaw,25);eq(s.pose,'swim');
  walk(s,yaw,65);eq(s.pose,'stand');
  const cap=device('extension'),l=behind(cap,cap.y-2.9,0);
  eq(climbableAt(rt.env,{...l,y:cap.y-.5}),null);
  eq(rt.interact(l,yaw,1.4).open,true);
  eq(climbableAt(rt.env,{...l,y:cap.y-.5})?.facing,turn?'W':'S');
  walk(l,yaw,34,true);eq(l.y>=cap.y,true);
  const hatch=device('bridge');
  eq(hatch.open,true);rt.setOpen(hatch,false);
  eq(hatch.collider.th,3/16);eq(hatch.collider.y,hatch.y);
  rt.setOpen(hatch,true);
  const start=behind(hatch,hatch.y,3);
  eq(rt.interact(start,yaw,-.55).open,false);
  eq(dropAt(hatch,hatch.x,hatch.z),true);
  eq(rt.interact(behind(hatch,hatch.y,6),yaw,-.35).ok,false);
  rt.reset();eq(gate.open,false);eq(crawl.open,true);eq(hatch.open,true);
  eq(climbableAt(rt.env,{...l,x:cap.x,y:cap.y-.5,z:cap.z}),null);
}
// Walk into the open panel from outside, as on a retry.
const entrance=devices.find(d=>d.type==='crawl'&&!d.turn);
const approach=createState(entrance.x,entrance.y-1-3/16,entrance.z+2);
walk(approach,0,22);
eq(rt.interact(approach,0,0).open,false);
walk(approach,0,5);eq(approach.pose,'swim');
for(let i=0;i<110&&approach.pose==='swim';i++)walk(approach,0,1);
eq(approach.pose,'stand');eq(approach.ground,true);eq(approach.z<entrance.z-3,true);
const ext=map.interactives.find(d=>d.type==='extension'&&!d.turn);
const mismatch=createRuntime({...map,interactives:[{...ext,hinge:'S',open:true}]});
eq(climbableAt(mismatch.env,{x:ext.x,y:ext.y-.5,z:ext.z}),null);
// Contact widths include the player's overhang, even on the lantern shoulder.
for(const [k,run,w,h] of [['head',null,8,8],['pot',null,6,6],['bamboo',null,3,16],
    ['carpet','rug',16,1],['lantern','body',6,7],['lantern','cap',4,2]]){
  const p=precision.find(p=>p.precision===k&&(!run||p.run===run));
  eq(!!p,true);eq([p.w*16,p.d*16,p.th*16],[w,w,h]);
  const edge=PROFILE.w/2+p.w/2;
  eq(dropAt(p,p.x+edge-.001,p.z),true);
  eq(dropAt(p,p.x+edge+.001,p.z),false);
}
for(const turn of [0,1]){
  const stair=precision.find(p=>p.turn===turn&&p.precision==='stairs'&&p.run==='upper');
  eq(!!stair,true);
  eq([stair.w,stair.d,stair.th],turn?[.5,1,.5]:[1,.5,.5]);
  const rug=precision.find(p=>p.leg===stair.leg&&p.run==='rug'&&p.x===stair.x-1.25*turn&&p.z===stair.z+1.25*(1-turn));
  eq(stair.y-rug.y,15/16);
  const walker=createState(rug.x,rug.y,rug.z);
  walker.ground=true;walker.on=rug;
  const heights=[];
  for(let i=0;i<9;i++){
    walk(walker,-turn*Math.PI/2,1);
    heights.push(walker.y);
  }
  eq(heights.includes(stair.y-.5),true);eq(heights.includes(stair.y),true);
}
const stalks=precision.filter(p=>p.precision==='bamboo');
eq(stalks.length>=3,true);
eq(stalks.map(p=>[p.x,p.z]),trialMap().solids.filter(p=>p.precision==='bamboo').map(p=>[p.x,p.z]));
eq(stalks.every(p=>p.x!==p.cellX&&p.z!==p.cellZ&&Math.abs(p.x-p.cellX)<=.25&&Math.abs(p.z-p.cellZ)<=.25),true);

// Run the movement fields and timer against the same world used during play.
import {trialMotion} from '../src/trials.js';
const course=trialMap(),runtime=createRuntime(course),motion=trialMotion(course,runtime);
const field=name=>course.effects.find(f=>f.type===name);
for(const kind of ['soul','web','scaffold','pool','pulse','hatch'])eq(!!field(kind),true);
const still={yaw:0};
const sand=field('soul'),slow=createState(sand.x,sand.y,sand.z);
slow.ground=true;slow.vx=.2;
motion.step(slow,still,0);
eq(Math.abs(slow.vx-.2*.6*.91*.4)<1e-8,true);
const web=field('web'),stuck=createState(web.x,web.y-.5,web.z);
stuck.vx=.24;stuck.vy=-.3;
motion.step(stuck,still,0);
eq(Math.abs(stuck.x-web.x-.06)<1e-7,true);
eq(Math.abs(stuck.y-web.y+.5+.015)<1e-7,true);
eq(stuck.vx,0);
const tower=field('scaffold'),climber=createState(tower.x,tower.y-2,tower.z);
for(let i=0;i<65;i++)motion.step(climber,{yaw:0,jump:climber.y<tower.y},i);
eq(climber.y,tower.y);eq(climber.ground,true);
for(let i=0;i<12;i++)motion.step(climber,{yaw:0,sneak:true},i);
eq(climber.y<tower.y-.5,true);
const pool=field('pool'),swimmer=createState(pool.x,pool.y-1,pool.z);
for(let i=0;i<20;i++)motion.step(swimmer,{yaw:0,jump:true},i);
eq(swimmer.y>pool.y-.25,true);
const paired=course.effects.filter(p=>p.type==='pulse'&&p.delay===0);
eq(paired.length>=2,true);
const hatch=field('hatch');
function cycle(n){motion.step(createState(),still,n)}
cycle(0);eq(paired.every(p=>runtime.world.bySolid.has(p.solid)),true);
cycle(43);eq(paired.every(p=>p.state==='warning'),true);eq(paired[0].changeIn,9);
cycle(55);eq(paired.every(p=>!runtime.world.bySolid.has(p.solid)),true);eq(paired[0].changeIn,25);
eq(runtime.world.bySolid.has(hatch.open),true);eq(runtime.world.bySolid.has(hatch.solid),false);
cycle(80);eq(paired.every(p=>runtime.world.bySolid.has(p.solid)),true);
eq(runtime.world.bySolid.has(hatch.open),false);
eq(runtime.world.bySolid.has(hatch.solid),true);

// Both rotated and straight pools must let the player reach the next deck.
for(const f of course.effects.filter(f=>f.type==='pool')){
  const u=f.turn,p=createState(f.x-u*3,f.y-1,f.z+(1-u)*3);
  const forward=()=>u?p.x-f.x:f.z-p.z;
  for(let i=0;i<120&&forward()<4.5;i++)motion.step(p,{f:true,jump:true,yaw:-u*Math.PI/2},i);
  eq(forward()>=4.5&&p.y>f.y,true);
}
const disappearing=paired[0].solid,standing=createState(disappearing.x,disappearing.y,disappearing.z);
standing.vy=-.08;
motion.step(standing,still,51);eq(standing.ground,true);
motion.step(standing,still,52);eq(standing.y<disappearing.y,true);
const lane=course.effects.find(f=>f.type==='pool'&&!f.bubbles);
const diver=createState(lane.x,lane.y-1.75,lane.z);
motion.step(diver,{f:true,sprintKey:true,yaw:-Math.PI/2,pitch:.5},0);
eq(diver.pose,'swim');eq(diver.vy>0,true);
motion.step(diver,still,1);eq(diver.pose,'stand');
console.log(count+' passed, 0 failed');
