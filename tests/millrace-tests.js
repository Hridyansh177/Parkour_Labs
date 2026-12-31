import assert from 'node:assert/strict';
import {createMillrace,millraceRows} from '../src/millrace.js';
import {bodyBox,climbableAt,PROFILE} from '../src/physics.js';

// Check geometry and the race state machine directly, without driving a player.
const race=createMillrace(),map=race.createCourse();
const at=id=>race.checkpoint(id);
const forks=[
  {base:0,turn:1,main:[0,1,3],bonus:[0,1,1],portal:{x:103,y:1,z:0}},
  {base:20,turn:-1,main:[6,8,9],bonus:[6,8,9],portal:{x:-103,y:10,z:106}},
  {base:40,turn:1,main:[12,13,15],bonus:[12,12,14],portal:{x:103,y:15,z:212}},
  {base:60,turn:-1,main:[17,18,20],bonus:[17,18,19],portal:{x:-150,y:20,z:318}},
  {base:80,turn:1,main:[22,24,26],bonus:[22,23,25],portal:{x:150,y:27,z:468}}
];
function checkFloor(id,p){
  map.near(p);
  assert.equal(map.rt.world.query(bodyBox(p.x,p.y,p.z,PROFILE)).length,0,'Clearance at '+id);
  assert.ok(map.rt.world.query(bodyBox(p.x,p.y-.01,p.z,PROFILE)).length,'Floor at '+id);
}
function checkSpawn(id,height,turn){
  const p=at(id);
  assert.equal(p.y,height,'Height of checkpoint '+id);
  assert.equal(p.turn,turn,'Facing at checkpoint '+id);
  checkFloor(id,p);
}
for(const {base,main,bonus,turn,portal} of forks){
  checkSpawn(base,main[0],-2);
  main.forEach((height,i)=>checkSpawn(base+11+i,height,-2));
  bonus.forEach((height,i)=>checkSpawn(base+1+i,height,turn));
  checkFloor('portal '+base,portal);
  assert.equal(race.checkpoint(base,at(base+1)).turn,turn);
}
checkSpawn(100,29,-2);
// Critical landings between checkpoints. These check collision geometry only.
for(const [x,y,z] of [
  [-5,1,22],[-4,1,27],[-1,2,27],[2,1,27],[5,1,27],[4,2,30],
  [-2,3,80],[-4,4,83],[-1,4,85],[2,3,87],[0,3,90],
  [-4,9,162],[-2,10,165],[-57,10,106],[-59,9,104],[-4,13,237],[-2,12,241],
  [3,4,56],[0,4,57],[-3,4,57],[-4,5,60],[3,6,95],[4,7,97],
  [23,1,-1],[26,1,1],[29,2,1],[32,2,-1],[65,2,2],
  [83,1,0],[85,1,0],[91,1,0],[93,1,0],[95,2,2],[98,3,0],
  [-4,7,137],[-1,8,137],[2,8,137],[1,9,168],[2,9,171],[-4,6,194],
  [-23,8,103],[-28,9,108],[-34,9,110],[-60,9,107],[-63,9,107],[-92,11,103],
  [4,13,242],[5,14,245],[7,15,278],[-4,15,296],[-1,16,304],[0,16,309],
  [36,12,210],[36,12,214],[62,15,212],[64,15,212],[83,6,213],[98,15,213]
])checkFloor([x,y,z].join(','),{x,y,z});
map.near(at(13));
// The former crouch gates have open sky above the new takeoffs.
for(const [x,y,z] of [[-2,3,80],[-4,9,162],[-57,10,106],[-4,13,237]]){
  map.near({x,y,z});
  const bb=bodyBox(x,y,z,PROFILE);
  bb.maxY+=1.25;
  assert.equal(map.rt.world.query(bb).length,0);
}
map.near(at(13));
assert.equal(map.rt.env.climbables.filter(c=>c.z===91).length,9);
const beam=z=>map.rt.world.query(bodyBox(53,1.99,z,PROFILE)).length>0;
const frames=new Set();
let updates=0;
map.onDraw=()=>updates++;
for(let beat=0;beat<164;beat++){
  map.beat=beat;
  map.near(at(2));
  const arm=map.draw.find(tile=>tile.key==='arm0'||tile.key==='arm1');
  assert.ok(arm);
  frames.add(arm);
  assert.equal(beam(-1),beat%82<41);
  assert.equal(beam(1),beat%82>=41);
  assert.equal(map.rhythm('2',at(2)).ticks,41-beat%41);
}
assert.equal(frames.size,2);
assert.equal(updates,4);
// The first obstacle in each sequence should repeat its warning in sync
// with its own frame, even when later obstacles are staggered.
for(const [id,period,count] of [['41',21,2],['52',34,4],['62',34,4],['81',21,2]]){
  const p=at(id),outlines=new Set();
  for(let beat=0;beat<period*count*2;beat++){
    map.beat=beat;
    map.near(p);
    const signal=map.rhythm(id,p);
    assert.ok(signal,'Missing timing indicator at '+id);
    assert.equal(signal.period,period);
    assert.equal(signal.ticks,period-beat%period);
    assert.ok(signal.lines.length>0&&signal.lines.length<=160);
    outlines.add(signal.lines);
  }
  assert.equal(outlines.size,count,'Reuse cached outlines for '+id);
}
// The reset islands and press lips must be usable standing upright.
for(const [x,y,z] of [
  [-1,17,338],[-3,17,347],[2,19,386],[-3,19,395],[0,19,428],[-4,20,433],[2,22,447],
  [-20,17,320],[-30,17,318],[-44,18,319],[-70,18,319],[-77,18,318],[-84,18,317],
  [-91,18,317],[-116,21,318],[-128,22,318],[-140,22,319],[-146,20,318],
  [0,23,488],[-1,23,500],[2,24,505],[1,24,512],[-2,25,514],
  [-1,24,535],[1,25,543],[-1,25,551],[5,27,560],[0,27,585],[3,21,593],[-3,24,597],[0,29,610],
  [25,22,468],[34,21,468],[43,22,468],[66,26,469],[78,27,467],[89,27,469],
  [112,25,468],[114,25,468],[125,26,468],[136,27,467],[147,27,468]
])checkFloor([x,y,z].join(','),{x,y,z});
for(const [x,y,z,kind] of [[-1,17,338,'ice'],[-20,17,320,'ice'],[3,21,593,'slime']]){
  map.near({x,y,z});
  assert.ok(map.rt.world.tiles.some(t=>t.blocks.some(b=>b.x===x&&b.y===y&&b.z===z&&b.t===kind)));
}
const waveTiles=new Set(),waveRows=map.bridge.filter(row=>row.blocks.length);
assert.ok(waveRows.length>0);
const anchor=waveRows[0].blocks[0];
for(let beat=0;beat<108;beat++){
  map.beat=beat;map.near(anchor);
  const tile=map.draw.find(t=>t.key.startsWith('wave'));
  waveTiles.add(tile);
  const signal=map.rhythm('91',anchor);
  assert.equal(signal.action,tile.blocks.includes(anchor)?'Drops':'Returns');
  assert.ok(signal.ticks>0&&signal.ticks<=signal.period&&signal.lines.length<=160);
  for(const {blocks} of waveRows)for(const b of blocks){
    const bb=bodyBox(b.x,b.y-.01,b.z,PROFILE);
    assert.equal(map.rt.world.query(bb).length>0,tile.blocks.includes(b),'Wave contact at '+b.z);
  }
}
assert.equal(waveTiles.size,18);
map.near(at(0));updates=0;
for(let beat=0;beat<108;beat++){map.beat=beat;map.near(at(0))}
assert.equal(updates,0,'Distant mechanisms should not refresh the spawn');
// Ordered triggers only. Leaving after Bronze and retrying all three medals
// must not pay Bronze twice, or reset the score from previous junctions.
for(const [index,{base,portal}] of forks.entries()){
  assert.equal(race.phase,'fork');
  race.move(portal);
  race.move(at(base+13));
  assert.equal(race.cp,String(base));
  assert.equal(race.points,9*index);
  race.move(at(base+1));race.move(at(base+2));race.leave();
  assert.equal(race.points,9*index+1);
  assert.equal(race.cp,String(base));
  for(const offset of [1,2,3])race.move(at(base+offset));
  assert.equal(race.points,9*index+3);
  race.move(forks[(index+1)%forks.length].portal);
  assert.equal(race.cp,String(base+3));
  assert.equal(race.move(portal),true);
  assert.equal(race.cp,String(base));
  assert.equal(race.points,9*index+6);
  for(const offset of [11,12,13,20])race.move(at(base+offset));
  assert.equal(race.points,9*(index+1));
}
assert.equal(race.phase,'approach');
assert.equal(race.cp,'100');
const rain={x:65,y:32,z:640},sun={x:0,y:39,z:790},storm={x:-124,y:54,z:640};
const endings=[
  {ids:['e1e'],turn:1,heights:[29],portal:rain},
  {ids:['e1m','e2m','e3m'],turn:-2,heights:[29,32,35],portal:sun},
  {ids:['e1h','e2h','e3h'],turn:-1,heights:[29,33,36],portal:storm}
];
checkSpawn(101,29,-2);
for(const {ids,heights,turn,portal} of endings){
  ids.forEach((id,i)=>checkSpawn(id,heights[i],turn));
  checkFloor('finish',portal);
  assert.equal(race.checkpoint(101,at(ids[0])).turn,turn);
}
// Each ending has a continuous approach from the selector and standing
// room on the key catches, including the narrow catches around the motor.
for(const [x,y,z] of [
  [0,29,621],[0,29,634],[8,29,640],[-8,29,640],[0,29,648],
  [20,28,642],[24,28,644],[27,29,642],[31,30,640],[35,30,638],[39,31,636],
  [42,30,638],[46,30,640],[50,31,642],[54,31,645],[57,32,643],[61,32,640],
  [-2,29,660],[-4,30,662],[0,31,665],[4,31,674],[-3,31,680],[3,32,692],
  [4,32,708],[5,31,711],[4,34,711],[-6,32,723],[-5,35,723],[6,33,735],
  [0,35,748],[0,29,752],[1,31,755],[6,33,757],[0,36,761],[0,30,765],[-1,32,768],
  [0,37,774],[0,31,778],[0,38,786],[0,39,790],
  [-20,29,638],[-26,32,639],[-34,33,642],[-43,34,638],[-45,35,642],[-51,34,641],
  [-66,33,638],[-72,33,637],[-78,33,638],[-83,35,642],[-88,35,643],[-93,35,641],
  [-97,35,640],[-23,30,637],[-31,31,644],[-40,32,638],[-48,33,643],
  [-110,36,640],[-113,37,642],[-115,37,644],[-118,37,646],
  [-121,38,645.85],[-124,39,645.85],[-127,40,645.85],[-130,41,646],
  [-130.1,42,643],[-130.1,43,640],[-130.1,44,637],[-130,45,634],
  [-127,46,633.9],[-124,47,633.9],[-121,48,633.9],[-118,49,634],
  [-118,51,637],[-117.9,52,640],[-117.9,53,643],[-118,54,646]
])checkFloor([x,y,z].join(','),{x,y,z});
// The last ladder must engage at contact, then release at the copper cap.
assert.ok(climbableAt(map.rt.env,{x:-117,y:49,z:637}));
assert.equal(climbableAt(map.rt.env,{x:-117,y:51,z:637}),null);
const crownBlocked=(x,y,z)=>map.rt.world.query(bodyBox(x,y,z,PROFILE)).length>0;
assert.ok(crownBlocked(-130.1,43,641.5),'Fin covers the direct line');
assert.ok(crownBlocked(-130.25,43,641.5),'Fin blocks even a takeoff at the rim edge');
assert.ok(!crownBlocked(-130.75,43,641.5),'Outside line clears the fin');
assert.ok(!crownBlocked(-130.5,41.99,643),'No invisible floor beyond rim');
assert.ok(crownBlocked(-119,54,643),'Roof rail blocks the direct cut');
assert.ok(!crownBlocked(-119,54,645),'Roof corner stays open');
for(const [x,y,z] of [[-34,30,643],[-43,31,637],[-45,32,641]]){
  map.near({x,y,z});
  assert.ok(climbableAt(map.rt.env,{x,y,z}),'Airborne ladder catch at '+x);
  assert.ok(!crownBlocked(x,y-.01,z),'No perch under the ladder at '+x);
}
const summit=createMillrace('mill-e3h');
summit.move({x:-124,y:53,z:640});
assert.equal(summit.phase,'practice');
summit.move(storm);
assert.equal(summit.phase,'done');
const shutters=[[-68,33,638,0],[-74,33,638,18],[-85,35,642,0],[-90,35,642,14],[-95,35,641,28]];
for(const [x,y,z,delay] of shutters){
  const p={x:x+1,y,z};
  for(let beat=0;beat<42;beat++){
    map.beat=beat;map.near(p);
    const phase=(beat+42-delay)%42,closed=phase<21;
    const signal=map.rhythm('e2h',p);
    assert.equal(signal.action,closed?'Opens':'Closes');
    assert.equal(signal.ticks,21-phase%21);
    assert.equal(map.rt.world.query(bodyBox(x,y,z,PROFILE)).length>0,closed);
    assert.equal(map.draw.some(t=>t.blocks.some(b=>b.x===x&&b.y===y+1&&b.z===z)),closed);
  }
}
race.move(at('e1h'));assert.equal(race.cp,'100');
race.move(at(101));assert.equal(race.phase,'pick');
race.move(at('e1h'));race.move(storm);race.move(at('e3h'));
assert.equal(race.cp,'e1h');
race.move(at('e2h'));race.leave();
assert.equal(race.cp,'101');
race.move(at('e1m'));race.move(at('e2m'));race.move(at('e3m'));race.leave();
race.move(at('e1e'));race.move(at(101));
assert.equal(race.phase,'pick');
assert.equal(race.move(at('e1m')),true);
assert.equal(race.cp,'e3m');race.leave();
assert.equal(race.move(at('e1h')),true);
assert.equal(race.cp,'e2h');
race.move(at('e3h'));race.move(sun);race.move(rain);
assert.equal(race.phase,'ending');race.move(storm);
assert.equal(race.phase,'done');
assert.equal(race.score,90);
assert.equal(race.multiplier,2);
assert.deepEqual(race.medals,[15,5,5,5]);
assert.equal(race.points,45);
assert.equal(race.maxPoints,45);
assert.equal(race.mainCount,15);
const direct=race.restart();
for(const {base} of forks)for(const offset of [11,12,13,20])direct.move(at(base+offset));
direct.move(at(101));direct.move(at('e1e'));direct.move(rain);
assert.equal(direct.phase,'done');
assert.equal(direct.score,18.75);
for(const timeout of [true,false]){
  const run=race.restart();
  for(const {base} of forks)for(const offset of [11,12,13,20])run.move(at(base+offset));
  for(const id of [101,'e1m','e2m','e3m'])run.move(at(id));
  if(timeout)run.advance(900);
  run.move(sun);
  assert.equal(run.score,timeout?15:22.5);
}
assert.deepEqual(direct.medals,[15,0,0,0]);
assert.equal(direct.points,15);
const fresh=race.restart();
fresh.advance(900);
assert.equal(fresh.phase,'done');
assert.equal(fresh.points,0);
const partial=race.restart();
partial.move(at(1));partial.move(at(2));partial.move(at(3));
partial.advance(900);
partial.move(forks[0].portal);
assert.equal(partial.phase,'done');
assert.equal(partial.points,3);
assert.equal(millraceRows.length,13);
for(const [leg,row] of millraceRows.entries()){
  if(leg>=10){
    const {ids,portal}=endings[leg-10];
    assert.equal(row.drills.length,ids.length);
    row.drills.forEach((d,i)=>{
      const drill=createMillrace(d.id);
      assert.equal(drill.cp,ids[i]);
      assert.equal(drill.leg,leg);
      assert.equal(drill.next,row.drills[i+1]?.id);
      drill.move(at(101));assert.equal(drill.phase,'practice');
      drill.move(ids[i+1]?at(ids[i+1]):portal);
      assert.equal(drill.phase,'done');
    });
    continue;
  }
  const {base,portal}=forks[Math.floor(leg/2)],bonus=leg%2===1;
  assert.equal(row.drills.length,3);
  for(const [i,d] of row.drills.entries()){
    const id=base+(bonus?1:11)+i;
    assert.equal(d.id,'mill-'+id);
    const drill=createMillrace(d.id);
    assert.equal(drill.cp,String(id));
    assert.equal(drill.leg,leg);
    assert.equal(drill.next,row.drills[i+1]?.id);
    drill.move(at(id));
    assert.equal(drill.phase,'practice');
    drill.move(i<2?at(id+1):bonus?portal:at(base+20));
    assert.equal(drill.phase,'done',d.name);
  }
}
console.log('Cloudcatcher geometry, timed frames, five forks, three endings and 37 drills passed');
