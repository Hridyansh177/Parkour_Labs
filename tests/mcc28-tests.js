import assert from 'node:assert/strict';
import {courseData,createCourse,createRace,checkpoint,practiceRows,createPractice} from '../src/mcc28.js';
import {createState} from '../src/physics.js';
let count=0;
function eq(a,b){assert.deepEqual(a,b);count++}
const {markers,names}=courseData;
eq(Object.keys(names).length,37);
eq(names['11'],'The Rail Tracks');
eq(names.e3h,'The Final Tower');
eq(markers['0'].slice(0,3),[-4.5,10,61.5]);
eq(markers.e3h.slice(0,3),[-42.5,8,1010.5]);
// The camera looks down -Z at yaw zero. Respawn converts turns to negative yaw.
function facing(id,from){
  const yaw=-checkpoint(id,from).turn*Math.PI/2;
  return [Math.round(-Math.sin(yaw))||0,Math.round(-Math.cos(yaw))||0];
}
for(let i=0;i<100;i+=20){
  for(let j=1;j<=3;j++)eq(facing(i+j),[-1,0]);
  eq(facing(i,{x:markers[i][0]-12,z:markers[i][2]}),[-1,0]);
  eq(facing(i,{x:markers[i][0]+4,z:markers[i][2]+14}),[0,1]);
}
eq(facing('101',{x:-34,z:921}),[-1,0]);
eq(facing('101',{x:14,z:921}),[1,0]);
eq(facing('101',{x:-9,z:931}),[0,1]);
for(const id of ['e1h','e2h','e3h'])eq(facing(id),[0,1]);
const map=createCourse();
map.near({x:.5,y:6,z:28.5});
eq(map.draw.some(t=>!t.world),true);
eq(map.rt.world.tiles.every(t=>!!t.world),true);
eq(map.draw.some(t=>t.key==='0,1'),true);
const start={x:.5,y:6,z:28.5};
const collision=()=>map.rt.world.tiles.map(t=>t.key);
const initial=collision(),compact=map.draw.length;
map.detail=true;map.near(start);
eq(map.draw.length>compact,true);
eq(collision(),initial);
map.detail=false;map.near(start);
eq(map.draw.length,compact);
eq(collision(),initial);
map.near({x:-9,y:1,z:768});
const wave=()=>map.draw.filter(t=>t.key.startsWith('wave')).map(t=>t.key);
const before=wave();
eq(map.bridge.length,45);
eq(map.bridge.every(t=>t.blocks.length===3),true);
eq(map.draw.filter(t=>t.key.startsWith('wave')).every(t=>map.bridge.includes(t)),true);
map.beat=3;map.near({x:-9,y:1,z:768});
eq(before.includes('wave771'),true);eq(wave().includes('wave771'),false);
eq(map.rt.world.tiles.some(t=>t.key==='wave771'),false);
for(const [id,[x,y,z]] of Object.entries(markers)){
  map.near({x,y,z});
  assert.ok(map.rt.world.raycast([x,y+.01,z],[0,-1,0],.02),'floor '+id);count++;
  eq(map.rt.world.raycast([x,y+.01,z],[0,1,0],1.78),null);
}
eq(Object.keys(courseData.portals).length,8);
function visit(r,id){
  const [x,y,z]=markers[id];
  return r.move({x,y,z});
}
eq(practiceRows.flatMap(row=>row.ids).sort(),Object.keys(names).sort());
for(const [leg,row] of practiceRows.entries())for(const id of row.ids){
  const p=createPractice(id);
  eq(p.leg,leg);
  eq(p.cp,id);
  visit(p,id);visit(p,'null');
  eq(p.phase,'practice');
  const n=Number(id);
  if(leg>=10){
    if(names['e'+(+id[1]+1)+id[2]])visit(p,'e'+(+id[1]+1)+id[2]);
    else p.move(courseData.portals[id[2]]);
  }else if(leg%2&&n%10===3)p.move(courseData.portals[n-3]);
  else visit(p,n%10===3?n+7:n+1);
  eq(p.phase,'done');
  eq(p.cp,id);
  eq(p.score,undefined);
}
for(const [ending,total] of [['e',56.25],['m',67.5],['h',90]]){
  const r=createRace();
  eq(r.cp,'null');visit(r,'0');
  for(let i=0;i<100;i+=20){
    visit(r,i+1);visit(r,i+2);visit(r,i+3);
    eq(r.points,i/20*9+3);
    r.move(courseData.portals[i]);eq(r.cp,String(i));
    visit(r,i+1);visit(r,i+2);r.leave();eq(r.points,i/20*9+6);
    for(const n of [11,12,13,20])visit(r,i+n);
  }
  eq(r.medals,[15,5,5,5]);
  visit(r,101);visit(r,'e1'+ending);
  if(ending!=='e'){visit(r,'e2'+ending);visit(r,'e3'+ending)}
  r.move(courseData.portals[ending]);eq(r.score,total);eq(r.phase,'done');
}
const race=createRace();visit(race,0);visit(race,1);visit(race,2);race.leave();
eq(race.cp,'0');race.advance(900);eq(race.score,1);
// A standing jump from the first trapdoor must clear the next one.
{
  const tower=createCourse(),s=createState(-43.65,9,1016);
  tower.near(s);
  s.ground=true;
  for(let i=0;i<6;i++)tower.motion.step(s,{yaw:Math.PI,jump:i===0},i);
  assert.ok(s.y>10,'First tower ledge needs a full block of jump clearance');
  count++;
}
// Continuous hard ending from the actual checkpoint, using only movement inputs.
// Alternate lengthwise jumps and a one-tick run-up across the shaft.
{
  const map=createCourse(),spawn=checkpoint('e3h');
  const s=createState(spawn.x,spawn.y+.01,spawn.z),practice=createPractice('e3h');
  let t=0;
  function move(x,z,jump=false,forward=true,sprint=false){
    map.near(s);
    map.motion.step(s,{yaw:Math.atan2(s.x-x,s.z-z),f:forward,sprintKey:sprint,jump},t++);
    practice.move(s);
  }
  for(let i=0;i<3;i++)move(0,0,false,false);
  while(s.z<1012.4&&t<25)move(-44.55,1016,false,true,true);
  for(let h=9;h<=26;h++){
   const x=h%4===1||h%4===2?-43.68:-41.32,z=h%4===1||h%4===0?1015.9:1018.1;
   if(h>9&&h%2===1)move(x,z,false,true,true);
   for(let i=0;i<18;i++){
     move(x,z,i===0,Math.hypot(x-s.x,z-s.z)>.32,true);
     if(s.ground)break;
   }
   eq(s.ground,true);eq(s.y,h);
   for(let i=0;i<16;i++)move(x,z,false,Math.hypot(x-s.x,z-s.z)>.09);
  }
  for(let i=0;i<120&&practice.phase!=='done';i++){
   move(-42.5,1041,i===1||i===23,true,true);
  }
  eq(practice.phase,'done');
}
// Cues come from the same frame clock as collision. Preview geometry must stay visual.
{
  const course=createCourse(),p=checkpoint('2');
  function cue(id,beat,at=checkpoint(id)){
    course.beat=beat;course.near(at);
    const before=course.rt.world.tiles.slice();
    const signal=course.rhythm(id,at);
    eq(course.rt.world.tiles.every((t,i)=>before[i]===t)&&before.length===course.rt.world.tiles.length,true);
    return signal;
  }
  eq(cue('11',0),null);
  for(const id of ['2','41','52','62','81','91','e2h']){
    const signal=cue(id,0);
    eq(signal.ticks>0&&signal.ticks<=signal.period,true);
    eq(signal.lines.length>0&&signal.lines.length<=640,true);
  }
  const first=cue('2',0,p);
  eq(first.ticks,41);
  eq(cue('2',40,p).ticks,1);
  eq(cue('2',41,p).ticks,41);
  eq(cue('2',82,p).lines,first.lines);
  eq(cue('e2h',0).action,'Opens');
  eq(cue('e2h',21).action,'Closes');
  const wave=cue('91',0);
  eq(wave.lines.some(l=>l.z===771.5&&l.type==='leaving'),true);
  eq(cue('91',3).lines.some(l=>l.z===771.5&&l.type==='leaving'),false);
  eq(cue('2',0,checkpoint('3')),null);
  // Walk past every timed group, including all independently phased segments.
  const seen=new Map();
  for(const id of ['2','41','52','62','81','91','e2h']){
    const start=checkpoint(id),west=['2','41','62','81'].includes(id);
    for(let i=0;i<65;i++){
      const p={x:start.x-(west?i:0),z:start.z+(west?0:i)};
      for(let beat=0;beat<140;beat++){
        course.beat=beat;
        const q=course.rhythm(id,p);
        if(!q)break;
        if(seen.has(q.key))assert.equal(seen.get(q.key),q.lines);
        else seen.set(q.key,q.lines);
      }
    }
  }
  eq(seen.size,66);
  for(const lines of seen.values()){
    eq(lines.length>0&&lines.length<=160,true);
    eq(lines.every(l=>[l.x,l.y,l.z,l.w,l.h,l.d].every(Number.isFinite)&&l.w>0&&l.h>0&&l.d>0),true);
  }
}
console.log(count+' passed, 0 failed (MCC 28)');
