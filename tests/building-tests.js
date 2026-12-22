// Phase 2 block placing: pure rules (no DOM). Run: node tests/building-tests.js
import {BUILD,eyeOf,aimRay,pickBlock,placementCell,canPlace,createBuilder} from '../src/building.js';
import {createState,PROFILE,tick} from '../src/physics.js';
import {BoxWorld} from '../src/box-world.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-9)=>Math.abs(a-b)<e;

// ══════════════ Task 1: constants and the aim ray ══════════════
ok('BUILD constants match the spec',BUILD.REACH===4.5&&BUILD.REPEAT_TICKS===4
  &&BUILD.EYE.stand===1.62&&BUILD.EYE.crouch===1.27&&BUILD.EYE.swim===0.4
  &&BUILD.WOOL.t==='wool'&&BUILD.WOOL.kind==='block');
{const s=createState(2,3,4);
 ok('eyeOf stand=1.62 crouch=1.27 swim=0.4',eyeOf(s)===1.62&&eyeOf({...s,pose:'crouch'})===1.27&&eyeOf({...s,pose:'swim'})===0.4);
 const flat=aimRay(s,0,0),down=aimRay(s,0,-Math.PI/2);
 ok('aimRay yaw 0 pitch 0 looks toward -Z',near(flat.dir[0],0)&&near(flat.dir[1],0)&&flat.dir[2]===-1);
 ok('pitch -π/2 looks straight down',near(down.dir[0],0)&&down.dir[1]===-1&&near(down.dir[2],0));
 ok('origin = [x, y+eye, z]',flat.origin[0]===2&&near(flat.origin[1],4.62)&&flat.origin[2]===4);
 ok('crouched origin uses the crouch eye',near(aimRay({...s,pose:'crouch'},0,0).origin[1],3+1.27));}

// ══════════════ Task 2: picking a block and the target cell ══════════════
const floor=()=>BoxWorld.fromSolids([{x:0,y:0,z:0,w:6,d:6,th:1,t:'n',kind:'platform'}]);
{const w=floor(),s=createState(.5,0,2.5);s.pose='crouch';
 const hit=pickBlock(w,aimRay(s,0,-Math.PI/2)),cell=placementCell(hit);
 ok('standing crouched at (0.5, 0, 2.5) looking straight down hits the platform top at the feet; placementCell = [0,0,2]',
   !!hit&&hit.src===w.solids()[0]&&near(hit.point[0],.5)&&hit.point[1]===0&&near(hit.point[2],2.5)
   &&hit.face[0]===0&&hit.face[1]===1&&hit.face[2]===0&&!!cell&&cell[0]===0&&cell[1]===0&&cell[2]===2,
   hit?`hit=${hit.point.map(v=>v.toFixed(3))} face=${hit.face} cell=${cell}`:'null');}
{const w=BoxWorld.fromSolids([{x:1.5,y:1,z:.5,w:1,d:1,th:1,t:'n',kind:'block'}]);
 const hit=pickBlock(w,{origin:[-2,.5,.5],dir:[1,0,0]}),cell=placementCell(hit);
 ok('looking at a side face of a placed block gives the neighbouring cell on that side',
   !!hit&&hit.t===3&&hit.face[0]===-1&&hit.face[1]===0&&hit.face[2]===0&&!!cell&&cell[0]===0&&cell[1]===0&&cell[2]===0,
   hit?`face=${hit.face} cell=${cell}`:'null');}
{const w=floor();
 const at45=pickBlock(w,{origin:[.5,4.5,.5],dir:[0,-1,0]},4.5);
 const miss=pickBlock(w,{origin:[.5,4.51,.5],dir:[0,-1,0]},4.5);
 ok('target at distance 4.5 is hit, at 4.51 is null',!!at45&&near(at45.t,4.5)&&miss===null,
   `4.5=${at45?at45.t:'null'} 4.51=${miss?'hit':'null'}`);}
{const w=BoxWorld.fromSolids([{x:0,y:.5,z:0,w:6,d:6,th:.5,t:'n',kind:'platform'}]);
 const hit=pickBlock(w,{origin:[.5,3,.5],dir:[0,-1,0]});
 ok('a half-block slab top (y=0.5) returns placementCell null',!!hit&&hit.point[1]===.5&&placementCell(hit)===null,
   hit?`y=${hit.point[1]}`:'null');}
ok('ray that hits nothing returns null',pickBlock(BoxWorld.fromSolids([]),{origin:[0,0,0],dir:[0,-1,0]})===null);

// ══════════════ Task 3: can this cell be placed? ══════════════
const B={x0:-4,x1:4,y0:-2,y1:5,z0:-4,z1:4};
{const s=createState(.5,0,.5);
 const occupied=canPlace(floor(),[0,-1,0],s,B,PROFILE);
 ok('occupied cell refuses',occupied.ok===false&&occupied.reason==='occupied',occupied.reason||'ok');}
{const w=BoxWorld.fromSolids([]),s=createState(.5,0,.5);
 const r=canPlace(w,[0,0,0],s,B,PROFILE);
 ok("cell containing the player's feet refuses (in_player)",r.ok===false&&r.reason==='in_player',r.reason||'ok');}
{const w=BoxWorld.fromSolids([]),s=createState(.5,0,.5);
 const r=canPlace(w,[0,-1,0],s,B,PROFILE);
 ok('cell directly under the feet is allowed (touching only)',r.ok===true,r.reason||'ok');}
{const w=BoxWorld.fromSolids([]),s=createState(.5,.3,.5);
 const stand=canPlace(w,[0,2,0],s,B,PROFILE),crouch=canPlace(w,[0,2,0],{...s,pose:'crouch'},B,PROFILE);
 ok('cell at head height refuses while standing, allows while crouched if above 1.5',
   stand.ok===false&&stand.reason==='in_player'&&crouch.ok===true,
   `stand=${stand.reason||'ok'} crouch=${crouch.reason||'ok'}`);}
{const w=BoxWorld.fromSolids([]),s=createState(.5,0,.5);
 const r=canPlace(w,[5,0,0],s,B,PROFILE);
 ok('outside bounds refuses',r.ok===false&&r.reason==='out_of_bounds',r.reason||'ok');}
{const w=BoxWorld.fromSolids([]),s=createState(.5,0,.5);
 const r=canPlace(w,[2,0,2],s,B,PROFILE);
 ok('free cell inside bounds allows',r.ok===true,r.reason||'ok');}

// ══════════════ Task 4: the builder ══════════════
// Aim: crouched at (0.5, 0, z), pitch -45° so the hit is one block ahead on the floor top. The
// candidate cell is then beside the player (not the cell under the feet, which is in_player).
const aimPitch=-Math.PI/4;
const bigFloor=()=>BoxWorld.fromSolids([{x:0,y:0,z:0,w:40,d:40,th:1,t:'n',kind:'platform'}]);
const BB={x0:-20,x1:20,y0:-2,y1:10,z0:-20,z1:20};
const crouchAt=z=>{const s=createState(.5,0,z);s.pose='crouch';return s};
const mkBuilder=world=>{const added=[],removed=[];
  const b=createBuilder({world,bounds:BB,onAdd:s=>added.push(s),onRemove:s=>removed.push(s)});
  return{b,world,added,removed}};

{const{b,added}=mkBuilder(bigFloor()),ticks=[];
 for(let i=0;i<10;i++){const r=b.tryPlace(crouchAt(2.5+i),0,aimPitch,{pressed:false,held:true});
  if(r.placed)ticks.push(i)}
 ok('held for 10 ticks places at ticks 0,4,8',ticks.join(',')==='0,4,8',ticks.join(','));
 ok('held loop placed three distinct blocks',b.count()===3&&added.length===3,`count=${b.count()}`);}

{const{b}=mkBuilder(bigFloor());const r0=b.tryPlace(crouchAt(2.5),0,aimPitch,{pressed:true,held:false}),
 r1=b.tryPlace(crouchAt(3.5),0,aimPitch,{pressed:true,held:false});
 ok('pressed twice in consecutive ticks places twice',r0.placed&&r1.placed&&b.count()===2,`${r0.placed},${r1.placed}`);}

{const{b}=mkBuilder(bigFloor()),placed=[];
 // Ticks 0-1 look at the sky: the first held attempt is refused. Tick 2 already has a valid target,
 // but the refusal must still have started the 4-tick delay, so nothing lands until tick 4.
 for(let i=0;i<6;i++){
  if(i===0||i===1)b.tryPlace(crouchAt(2.5),0,1.5,{pressed:false,held:true});
  else{const r=b.tryPlace(crouchAt(2.5),0,aimPitch,{pressed:false,held:true});if(r.placed)placed.push(i)}}
 ok('a refused attempt still starts the delay (valid target from tick 2, placed only on tick 4)',
   placed.join(',')==='4',placed.join(',')||'none');}

{const{b}=mkBuilder(bigFloor());
 const r0=b.tryPlace(crouchAt(2.5),0,aimPitch,{pressed:true,held:true}),
  r1=b.tryPlace(crouchAt(3.5),0,aimPitch,{pressed:true,held:true});
 ok('a click (pressed) ignores the counter: clicks on ticks 0 and 1 both attempt',
   r0.placed&&r1.placed&&b.count()===2,`${r0.placed},${r1.placed}`);}

{const{b}=mkBuilder(bigFloor());
 const r0=b.tryPlace(crouchAt(2.5),0,aimPitch,{pressed:true,held:true}),
  r1=b.tryPlace(crouchAt(3.5),0,aimPitch,{pressed:false,held:true});
 ok('after a click the held branch does not fire on the next tick',
   r0.placed&&r1.placed===false&&b.count()===1,`r0=${r0.placed} r1=${r1.placed} count=${b.count()}`);}

// Place two blocks, then clear: the world returns to its original size and every placed solid is gone.
{const world=bigFloor(),start=world.size,{b,added,removed}=mkBuilder(world);
 b.tryPlace(crouchAt(2.5),0,aimPitch,{pressed:true,held:false});
 b.tryPlace(crouchAt(3.5),0,aimPitch,{pressed:true,held:false});
 const blocks=b.blocks();
 ok('blocks() returns the placed solids in insertion order',
   blocks.length===2&&blocks[0].id==='wool:0,0,1'&&blocks[1].id==='wool:0,0,2'
   &&blocks[0].t==='wool'&&blocks[0].kind==='block'&&blocks[0].x===.5&&blocks[0].y===1&&blocks[0].z===1.5,
   blocks.map(s=>s.id).join(' '));
 b.clear();
 ok('clear() removes all blocks from the world and size returns to the original',
   world.size===start&&b.count()===0&&b.blocks().length===0&&blocks.every(s=>!world.has(s)),
   `size=${world.size}/${start} count=${b.count()}`);
 ok('onAdd/onRemove are called once per block',
   added.length===2&&removed.length===2&&removed.every((s,i)=>s===blocks[i]),
   `add=${added.length} remove=${removed.length}`);}

{const{b}=mkBuilder(bigFloor()),seen=new Set();
 for(let i=0;i<6;i++){const r=b.tryPlace(crouchAt(2.5+i),0,aimPitch,{pressed:true,held:false});
  if(r.placed)seen.add(r.cell.join(','))}
 ok('two placements never create the same cell',seen.size===6&&b.count()===6,`unique=${seen.size} count=${b.count()}`);}

{const{b}=mkBuilder(bigFloor());
 ok('target() shows the placeable candidate cell and null when there is none',
   b.target(crouchAt(2.5),0,aimPitch).join(',')==='0,0,1'&&b.target(crouchAt(2.5),0,1.5)===null);}

// A turn between a click and the next simulation tick must not redirect it.
{
 const {b,world,added,removed}=mkBuilder(bigFloor()),s=crouchAt(2.5);
 const preview=b.preview(s,0,aimPitch);
 ok('preview matches the legal cell',preview.ok&&preview.cell.join()==='0,0,1');
 b.click(0,aimPitch);
 const placed=b.tryPlace(s,Math.PI,aimPitch,{held:true});
 ok('click retains its aim through a flick',placed.placed&&placed.cell.join()===preview.cell.join());
 ok('wool can be targeted for removal',b.preview(s,0,aimPitch).removable);
 b.click(0,aimPitch,true);
 const cut=b.tryPlace(s,Math.PI,aimPitch);
 ok('left click retrieves only the aimed wool',cut.removed&&b.count()===0&&!world.has(added[0])&&removed[0]===added[0]);
 b.click(0,aimPitch,true);
 ok('level blocks cannot be removed',!b.tryPlace(s,0,aimPitch).removed&&world.size===1);
 b.click(0,aimPitch);b.cancel();
 ok('pause cancels pending input',!b.tryPlace(s,0,aimPitch).placed);
 b.click(0,aimPitch);b.clear();
 ok('respawn cancels pending input',!b.tryPlace(s,0,aimPitch).placed);
 ok('blocked preview reports the reason',b.preview(s,0,-Math.PI/2).reason==='in_player');
 ok('cannot break through a wall or remove authored wool',!mkBuilder(BoxWorld.fromSolids([{...added[0]}])).b.preview(s,0,aimPitch).removable);
}
// Hold right-click while backing over an exposed edge.
{
 const {b}=mkBuilder(floor()),s=crouchAt(3.2);
 const pitch=-Math.atan2(1.77,.2);
 b.click(0,pitch);
 for(let t=0;t<=8;t++){
  s.z=3.2+Math.floor(t/4);
  b.tryPlace(s,0,pitch,{held:true});
 }
 ok('a held bridge extends along three successive faces',b.blocks().map(p=>p.z).join()==='3.5,4.5,5.5');
}

// Continuous sneak bridging with actual physics and the default held cadence.
{
 const {b,world}=mkBuilder(floor()),s=createState(.5,.01,2.5);
 for(let i=0;i<4;i++)tick(s,{yaw:0,sneak:true},world);
 for(let i=0;i<160;i++){
  b.tryPlace(s,0,-82*Math.PI/180,{held:true});
  tick(s,{yaw:0,b:true,sneak:true,classicSneak:true},world);
 }
 ok('continuous backward bridge keeps the player supported',s.ground&&s.y===0&&s.z>12&&b.count()===10);
 const miss=b.preview(s,0,-Math.PI/2);
 // Step to the exposed edge without advancing the placement counter.
 for(let i=0;i<16;i++)tick(s,{yaw:0,b:true,sneak:true,classicSneak:true},world);
 ok('looking under the lip gives a cue only at the exposed edge',!miss.edgeMiss&&b.preview(s,0,-Math.PI/2).edgeMiss===true);
}

// The outline belongs to the actual unit struck, even on a wide platform.
{
 const {b}=mkBuilder(bigFloor()),s=crouchAt(2.5);
 const aim=b.preview(s,0,aimPitch);
 ok('selection is on the floor, not above it',aim.selected?.join()==='0,-1,1'&&aim.cell.join()==='0,0,1');
 ok('selection survives blocked placement',b.preview(s,0,-Math.PI/2).selected?.join()==='0,-1,2');
 ok('nothing selected through air',b.preview(s,0,1.5).selected===null);
}
{
 const {b,added,removed}=mkBuilder(bigFloor()),s=crouchAt(2.5);
 b.click(0,aimPitch);b.click(Math.PI,aimPitch);
 b.tryPlace(s,0,0,{held:true});
 ok('two clicks before a tick keep both directions',added.map(p=>p.z).join()==='1.5,3.5');
 ok('held repeat waits after a burst',!b.tryPlace(s,0,aimPitch,{held:true}).placed);
 b.click(0,aimPitch,true);b.click(0,aimPitch);
 b.tryPlace(s,0,0);
 ok('remove and replace use the live world in order',removed.length===1&&removed[0]===added[0]&&added.length===3&&b.count()===2);
 b.click(0,aimPitch,true);b.click(Math.PI,aimPitch,true);b.cancel();
 b.tryPlace(s,0,0);
 ok('cancel drops the entire burst',b.count()===2);
}

// Gameplay picks use Java floats and a strict segment endpoint.
{
 const {b}=mkBuilder(floor()),s=createState(.5,0,.5);
 for(const pose of ['stand','crouch','swim']){
  s.pose=pose;
  ok('live pick uses '+pose+' eye height',b.preview(s,0,-Math.PI/2).hit.t===Math.fround(BUILD.EYE[pose]));
 }
 s.y=4.5-Math.fround(BUILD.EYE.swim);
 ok('live pick excludes a face exactly at segment end',b.preview(s,0,-Math.PI/2).hit===null);
 s.y-=.00001;
 ok('just inside reach still hits',!!b.preview(s,0,-Math.PI/2).hit);
}
{
 const block=(x,z)=>({x:x+.5,y:1,z:z+.5,w:1,d:1,t:'n'});
 const world=BoxWorld.fromSolids([block(1,0),block(0,1)]);
 const hit=world.clipBlocks([.5,.5,.5],[1,0,1],1);
 ok('DDA corner visits Z before X regardless of insertion order',hit?.cell.join()==='0,0,1'&&hit.face.join()==='0,0,-1');
 const edge=BoxWorld.fromSolids([block(1,1)]).clipBlocks([.5,.5,.5],[1,0,1],1);
 ok('same cube corner resolves X before Z',edge?.face.join()==='-1,0,0');
}

{
 const w=BoxWorld.fromSolids([]),s=createState(.7,0,.5);
 ok('float width rounding at a flush edge does not block placement',canPlace(w,[1,0,0],s,B).ok);
 s.x+=.000001;
 ok('measurable overlap still blocks placement',canPlace(w,[1,0,0],s,B).reason==='in_player');
}
// Replay only deliberate presses. Each click uses the pose before that tick's movement.
function bridgeLine(x,z,yaw,degrees,strafe,ninja,clicks){
 const world=floor(),b=createBuilder({world,bounds:{...BB,x1:60,z1:60}});
 const s=createState(x,.01,z),pitch=-degrees*Math.PI/180;
 const step=sneak=>tick(s,{yaw,b:true,l:strafe,sneak,classicSneak:true},world);
 for(let i=0;i<4;i++)tick(s,{yaw},world);
 if(ninja)for(let i=0;i<20;i++)step(true);
 for(let t=0;t<=clicks.at(-1);t++){
  const press=clicks.includes(t);
  if(press)b.click(yaw,pitch);
  if(!!b.tryPlace(s,yaw,pitch).placed!==press)return false;
  step(ninja&&t%9>=3);
  if(!s.ground||s.y!==0)return false;
 }
 return b.count()===clicks.length&&s.z>12;
}
ok('25 ninja placements releasing sneak for three ticks per block',
 bridgeLine(.5,2.5,0,79,false,true,Array.from({length:25},(_,i)=>9*i)));
ok('13 straight placements without sneak while strafing backward',
 bridgeLine(.5,2.9,Math.PI/4,74.9,true,false,[3,8,13,17,22,26,31,35,40,44,49,53,58]));
ok('25 diagonal placements without sneak',
 bridgeLine(1.75,2.1,Math.PI/4,75,false,false,[10,12,16,18,23,25,29,32,36,38,42,45,49,51,55,58,62,64,69,71,75,77,82,84,88]));

{
 const world=floor(),b=createBuilder({world,bounds:BB,bridgeAssist:true});
 const s=crouchAt(3.25),down=deg=>-deg*Math.PI/180;
 s.ground=true;
 const steep=b.preview(s,0,down(88)),shallow=b.preview(s,0,down(73));
 ok('bridge assist catches a steep miss at the lip',steep.assisted&&steep.cell.join()==='0,-1,3');
 ok('bridge assist catches a blocked top near the lip',shallow.assisted&&shallow.cell.join()==='0,-1,3');
 ok('direct side hits stay exact',!b.preview(s,0,down(82)).assisted&&b.preview(s,0,down(82)).ok);
 ok('assist ignores wide misses and looking away',!b.preview(s,0,down(62)).assisted&&!b.preview(s,Math.PI,down(88)).ok);
 ok('assist requires ground',!b.preview({...s,ground:false},0,down(88)).ok);
 ok('assist respects build bounds',!createBuilder({world,bounds:{...BB,z1:3},bridgeAssist:true}).preview(s,0,down(88)).ok);
 b.click(0,down(88));
 ok('one assisted click places exactly the previewed block',b.tryPlace(s,0,0).cell?.join()==='0,-1,3'&&!b.tryPlace(s,0,0).placed&&b.count()===1);
 s.z=4.25;
 b.click(0,down(88),true);
 ok('removal never snaps to wool',!b.tryPlace(s,0,0).removed&&b.count()===1);
 ok('assist extends placed wool',b.preview(s,0,down(88)).cell?.join()==='0,-1,4');
 world.add({x:.5,z:4.5,y:1,w:1,d:1,th:1,t:'n'});
 ok('assist cannot go through an obstruction',!b.preview(s,0,down(88)).assisted);
}
{
 const world=floor(),b=createBuilder({world,bounds:BB,bridgeAssist:true});
 const s=createState(.5,.01,2.5),pitch=-88*Math.PI/180;
 for(let t=0;t<200;t++){
  if(t%16===0)b.click(0,pitch);
  b.tryPlace(s,0,pitch);
  tick(s,{yaw:0,b:true,sneak:true,classicSneak:true},world);
 }
 ok('steep assisted bridge stays supported over ten blocks',s.ground&&s.y===0&&s.z>12&&b.count()>=10);
}
// A diagonal bridge needs two different faces in succession at the same corner.
for(const sign of [1,-1]){
 const world=floor(),b=createBuilder({world,bounds:BB,bridgeAssist:true});
 const s=crouchAt(3.29),yaw=sign*Math.PI/4,pitch=-88*Math.PI/180;
 s.x=sign*3.29;s.ground=true;
 b.click(yaw,pitch);
 const first=b.tryPlace(s,yaw,pitch);
 b.click(yaw,pitch);
 const second=b.tryPlace(s,yaw,pitch);
 ok('diagonal corner builds one step then its neighbor '+sign,
  first.placed&&second.placed&&second.cell.join()===([sign>0?3:-4,-1,3].join())&&b.count()===2);
 ok('diagonal assist stops once supported '+sign,!b.preview(s,yaw,pitch).ok);
}
for(const degrees of [42,-48,135,-135]){
 const world=floor(),b=createBuilder({world,bounds:BB,bridgeAssist:true});
 const yaw=degrees*Math.PI/180,pitch=-88*Math.PI/180;
 const s=createState(2.5*Math.sign(Math.sin(yaw)),.01,2.5*Math.sign(Math.cos(yaw)));
 for(let t=0;t<240;t++){
  if(t%10===0)b.click(yaw,pitch);
  b.tryPlace(s,yaw,pitch);
  tick(s,{yaw,b:true,sneak:true,classicSneak:true},world);
 }
 ok('assisted diagonal bridging at '+degrees,s.ground&&s.y===0&&Math.min(Math.abs(s.x),Math.abs(s.z))>9&&b.count()>=12);
}
{
 const world=floor(),b=createBuilder({world,bounds:BB,bridgeAssist:true}),s=crouchAt(3.25);
 s.ground=true;
 b.setBridgeAssist(false);
 ok('assist can be disabled at the lip',!b.preview(s,0,-88*Math.PI/180).ok);
 b.setBridgeAssist(true);
 b.click(0,-88*Math.PI/180);
 b.tryPlace(s,0,0);
 b.setBridgeAssist(false);
 ok('changing assist preserves placed wool',b.count()===1);
}
console.log(`\n${pass} passed, ${fail} failed (building tests)`);
