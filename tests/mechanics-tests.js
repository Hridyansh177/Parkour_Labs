// Stage 3 mechanics tests: ladders, head-hitters (ceilings), trapdoors, wall jumps, course-data integration, no-regression.
// Deterministic: fixed inputs / seeded RNG, no timing. Run: npm test (or node tests/mechanics-tests.js)
import {PROFILE,createState,tick,bounds,wallJumpAvailable} from '../src/physics.js';
import {buildCourse,COURSES,build} from '../src/courses.js';
import {createRuntime,ladderPanelBox,TRAPDOOR_COOLDOWN,TRAPDOOR_REACH} from '../src/mechanics.js';
import {validateCourse,validateCourseSet} from '../src/course-builder.js';
import {DEV_COURSES} from '../src/dev-courses.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const IDLE={f:false,b:false,l:false,r:false,jump:false,jumpPressed:false,sneak:false,sprintKey:false,yaw:0};
const base={id:'t',name:'T',difficulty:'Beginner',category:'course',estimate:'1',medals:[3,2,1],requires:[]};
const FLOOR={id:'floor',x:0,y:0,z:0,width:24,depth:24,height:1};
const AWAY={x:0,y:-50,z:60,width:2,depth:2}; // park the default start platform out of the way when a rig must not overlap it
const rig=(sec,start)=>{const c=buildCourse({...base,...(start?{start}:{}),sections:[{id:'a',...sec}]});return{c,rt:createRuntime(c)}};
// advance the physics n ticks with a constant input; returns the last event set and every event seen
function run(s,rt,input,n=1){const seen={};let ev;for(let i=0;i<n;i++){ev=tick(s,{...IDLE,...input},rt.world,PROFILE,rt.env);rt.tick();for(const k in ev)if(ev[k]===true)seen[k]=true}return{ev,seen}}
const overlapsAny=(s,world)=>{const w=.3;return world.some(b=>{const[x0,x1,y0,y1,z0,z1]=bounds(b);return s.x+w>x0+1e-6&&s.x-w<x1-1e-6&&s.y+1.8>y0+1e-6&&s.y<y1-1e-6&&s.z+w>z0+1e-6&&s.z-w<z1-1e-6})};

// ══════════════ source-verified constants + horizontal movement ══════════════
{const SRC={id:'1.8.9',jumpV:.42,grav:.08,vdrag:.98,term:-3.92,adrag:.91,slip:.6,ice:.98,slime:.8,gAcc:.1,aAcc:.02,sprintM:1.3,sneakM:.3,boost:.2,jumpCD:10,thr:.005,w:.6,h:1.8,stepH:.6,sneakProbe:1,sneakStep:.05,jumpBufferTicks:0,sprintCancelAny:true,stepWhileFalling:true,voidY:-25,landEventSpeed:.25,slimeMinImpact:0};
 ok('physics constants match the source-verified 1.8.9 values (stepH 0.6, no slime threshold)',Object.entries(SRC).every(([k,v])=>PROFILE[k]===v));
 ok('new constants are the only additions',Object.keys(PROFILE).filter(k=>!(k in SRC)).sort().join()==='ladderCD,ladderDown,ladderExit,ladderJump,ladderSnap,ladderUp,wallJumpCD,wallJumpPush,wallJumpReach,wallJumpV');}
// Steady-state ground speed from EntityLivingBase.moveEntityWithHeading:
// f4 = slipperiness*0.91 = 0.546, f = 0.16277136/f4^3 ≈ 1, f5 = 0.1 (*1.3 sprint) * f,
// input is *0.98, and each tick v = (v + f5*input)*f4, so the limit is 0.98*f5/(1-f4).
{const speed=(inp)=>{const w={x:0,y:0,z:0,w:200,d:200,t:'n'};const s=createState(0,0,0);const rt={world:[w],env:null,tick(){}};
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},rt.world,PROFILE,rt.env);const x0=s.x,z0=s.z;
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},rt.world,PROFILE,rt.env);return Math.hypot(s.x-x0,s.z-z0)/100*20};
 const walk=speed({f:true,yaw:0}),sprint=speed({f:true,sprintKey:true,yaw:0}),diag=speed({f:true,l:true,yaw:0});
 ok('walk speed = 4.317 blocks/s',near(walk,4.317,.01),`${walk.toFixed(3)}`);
 ok('sprint speed = 5.612 blocks/s',near(sprint,5.612,.01),`${sprint.toFixed(3)}`);
 ok('diagonal walk speed = 4.405 blocks/s',near(diag,4.405,.01),`${diag.toFixed(3)}`);}
ok('original 13 courses still build with no mechanic objects and no wall-jump surfaces',COURSES.every(c=>{const b=buildCourse(c);return b.volumes.length===0&&b.interactives.length===0&&!b.solids.some(p=>p.wallJump)}));

// ══════════════ head-hitters (reuses ceiling collision; placed through course data) ══════════════
const low=(clearance=2)=>rig({platforms:[FLOOR],statics:[{kind:'ceiling',id:'ceil',x:0,y:clearance+1,z:0,width:12,depth:12,height:1}]});
{const apex=(world,sprint=false)=>{const s=createState(0,0,2);let m=0;const rt={world,env:null,tick(){}};for(let i=0;i<3;i++)run(s,rt,{});
  run(s,rt,{jump:true,f:sprint,sprintKey:sprint,yaw:0});for(let i=0;i<30;i++){m=Math.max(m,s.y);run(s,rt,{f:sprint,sprintKey:sprint})}return m};
 const {rt}=low(2);
 ok('head-hitter: low ceiling stops upward movement exactly at the underside (standing jump, feet ≤ 0.2)',apex(rt.world)<=.2+1e-6&&apex(rt.world)>.19,`apex=${apex(rt.world).toFixed(4)}`);
 ok('head-hitter: sprint-jump under a low ceiling is capped too',apex(rt.world,true)<=.2+1e-6);
 ok('no ceiling: normal jump reaches the 1.8.9 apex (1.249, not the 1.9+ 1.252)',near(apex(build({steps:[[2,0,0,3,'n']]})),1.249,.001),`apex=${apex(build({steps:[[2,0,0,3,'n']]})).toFixed(4)}`);
 ok('higher ceiling (clearance 4) does not interfere with a normal jump',near(apex(low(4).rt.world),1.249,.001));}
{let rngS=3;const R=()=>((rngS=(rngS*1664525+1013904223)>>>0)/4294967296);const {rt}=low(2);const s=createState(0,0,0);let clip=0,maxY=0,tk=0,under=0;
 for(let t=0;t<900;t++){const far=Math.hypot(s.x,s.z)>3.5;run(s,rt,far?{f:true,jump:R()<.5,sprintKey:true,yaw:Math.atan2(s.x,s.z)}:{f:R()<.8,l:R()<.2,r:R()<.2,jump:R()<.5,sprintKey:true,yaw:Math.sin(t/37)*3});if(overlapsAny(s,rt.world))clip++;if(Math.abs(s.x)<5.6&&Math.abs(s.z)<5.6){maxY=Math.max(maxY,s.y);under++}tk++}
 ok('no clipping: 900 ticks of random jumping/sprinting under a low ceiling never intersects it',clip===0&&under>400&&maxY<=.2+1e-6,`${under} ticks under the ceiling, maxFeet=${maxY.toFixed(3)}`);}
{const {rt}=low(2);const s=createState(0,0,4);run(s,rt,{jump:true,f:true,sprintKey:true,yaw:0});for(let i=0;i<4;i++)run(s,rt,{f:true,sprintKey:true,jump:true,yaw:0});const z0=s.z;run(s,rt,{f:true,sprintKey:true,yaw:0},25);
 ok('after a head hit, horizontal momentum continues and the player lands stably',s.z<z0-1&&s.ground&&near(s.y,0),`z ${z0.toFixed(2)}→${s.z.toFixed(2)}`);}
{const {rt}=rig({platforms:[FLOOR,{id:'step',x:0,y:.5,z:-3,width:6,depth:4,height:.5}],statics:[{kind:'ceiling',id:'c',x:0,y:3,z:-3,width:8,depth:8,height:1}]}),s=createState(0,0,0);
 run(s,rt,{f:true,yaw:0},40);ok('step-up cannot push the head into a low ceiling (blocked at the 0.5 step when headroom is 2)',s.y<.1&&s.z>-1.8,`y=${s.y.toFixed(2)} z=${s.z.toFixed(2)}`);}
{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:4,length:5,obstacles:[{kind:'ceiling',anchor:'platform',clearance:2}]}]}]});
 ok('head-hitters are placeable through course data (obstacle kind ceiling) and are ordinary solids',c.solids.some(p=>p.kind==='ceiling'&&p.t==='wall')&&!c.solids.some(p=>p.wallJump));}

// ══════════════ ladders ══════════════
const ladderRig=(over={})=>rig({platforms:[FLOOR],statics:[{kind:'block',id:'wallA',x:0,y:6,z:-3,width:6,depth:2,height:6}],volumes:[{kind:'ladder',id:'lad',x:0,y:6,z:-1.5,width:1,depth:1,height:6,facing:'S',...over}]});
{const {c,rt}=ladderRig();
 ok('ladder is an explicit course object: compiled to volumes (not solids), with facing, box and enabled flag',c.volumes.length===1&&c.volumes[0].facing==='S'&&c.volumes[0].th===6&&c.volumes[0].enabled&&!c.solids.some(p=>p.kind==='ladder')&&rt.env.ladders.length===1);
 const s=createState(0,0,3);let grabbedAt=null;
 for(let i=0;i<40&&!s.ladder;i++){const r=run(s,rt,{f:true,yaw:0});if(s.ladder)grabbedAt=s.z}
 ok('enter: walking into the ladder zone while pushing at the wall attaches ',!!s.ladder&&grabbedAt<=-1&&grabbedAt>=-1.7,`z=${grabbedAt&&grabbedAt.toFixed(2)}`);
 run(s,rt,{f:true,yaw:0},6);ok('enter: the body slides against the wall (centre half a body-width from the wall plane)',near(s.z,-2+.3,1e-6),`z=${s.z.toFixed(3)}`);
 run(s,rt,{f:true,yaw:0},8);const y0=s.y;run(s,rt,{f:true,yaw:0},10);
 ok('climb: holding forward rises 0.1176 blocks/tick (0.2 impulse after gravity)',near(s.y-y0,10*.1176,1e-9)&&!!s.ladder,`dy=${(s.y-y0).toFixed(3)}`);
 run(s,rt,{},6);const y1=s.y;run(s,rt,{},10);
 ok('hold: releasing the keys slides down at the 0.15/tick gravity clamp',near(y1-s.y,1.5,1e-9)&&!!s.ladder,`dy=${(y1-s.y).toFixed(3)}`);
 const y2=s.y;run(s,rt,{sneak:true,yaw:0},10);ok('sneak holds position on the ladder',near(s.y,y2,1e-9)&&!!s.ladder,`dy=${(s.y-y2).toFixed(3)}`);
 const z0=s.z;run(s,rt,{b:true,yaw:0},10);ok('back: pushing away from the wall leaves the ladder',!s.ladder&&s.z>z0,`z=${s.z.toFixed(2)}`);}
{const {rt}=ladderRig();const s=createState(0,0,-1.4);s.y=3;s.ladder=rt.env.ladders[0];run(s,rt,{},80);
 ok('bottom: sliding down the ladder stops on the floor (the ladder stays attached, as in vanilla)',s.ground&&near(s.y,0)&&!!s.ladder,`y=${s.y}`);}
{const {rt}=ladderRig();const s=createState(0,0,1.5);let topped=false;for(let i=0;i<90&&!(s.ground&&s.on&&s.on.id==='wallA');i++){run(s,rt,{f:true,yaw:0});if(s.y>=5.99)topped=true}
 ok('leave at the top: holding forward climbs, hops onto the wall top and stands on it',topped&&!s.ladder&&s.ground&&near(s.y,6)&&s.on&&s.on.id==='wallA',`y=${s.y.toFixed(2)} on=${s.on&&s.on.id}`);}
{const {rt}=ladderRig();const s=createState(0,0,-1.5);run(s,rt,{f:true,yaw:0},10);const z0=s.z,y0=s.y;
 const {seen}=run(s,rt,{jump:true,jumpPressed:true,f:true,yaw:0});run(s,rt,{f:true,yaw:Math.PI},3);
 ok('jump off: Space launches away from the wall (up 0.42, out 0.25) and detaches',seen.ladderJumped&&!s.ladder&&s.z>z0&&s.y>y0+.3,`dz=${(s.z-z0).toFixed(2)} dy=${(s.y-y0).toFixed(2)}`);
 ok('jump off: the ladder cannot be re-grabbed for ladderCD ticks',!s.ladder);}
{const {rt}=ladderRig();const held=createState(0,0,-1.2);held.jumpPrev=true;const {seen}=run(held,rt,{f:true,jump:true,yaw:0},3);
 ok('arriving with Space already held (e.g. after a jump) grabs without jumping straight off',!!held.ladder&&!seen.ladderJumped);}
{const s=createState(0,0,3),{rt}=ladderRig();let early=false;for(let i=0;i<14;i++){run(s,rt,{f:true,yaw:0});if(s.ladder)early=true}
 ok('far away: no attachment until the player is inside the zone',!early&&s.z>-1,`z=${s.z.toFixed(2)}`);
 const t1=createState(0,0,-1.4);run(t1,rt,{yaw:0},10);ok('inside the zone but not pushing at the wall: no attachment',!t1.ladder);
 const t2=createState(0,0,-1.4);run(t2,rt,{b:true,yaw:0},3);ok('pushing away from the wall: no attachment',!t2.ladder);
 const t3=createState(0,0,-1.4);run(t3,rt,{f:true,yaw:Math.PI/2},3);ok('moving sideways along the wall: no attachment',!t3.ladder);
 const t4=createState(1.5,0,-1.4);run(t4,rt,{f:true,yaw:0},3);ok('beside the ladder (outside its width): no attachment',!t4.ladder);
 const t5=createState(0,7.5,-1.4);run(t5,rt,{f:true,yaw:0},2);ok('above the ladder top: no attachment',!t5.ladder);
 const dis=ladderRig({enabled:false}).rt,t6=createState(0,0,-1.4);run(t6,dis,{f:true,yaw:0},3);ok('enabled:false ladder is decoration (no attachment)',!t6.ladder&&dis.env.ladders.length===0);}
{const rt=rig({platforms:[FLOOR],statics:[{kind:'block',id:'wallA',x:0,y:8,z:-3,width:6,depth:2,height:8},{kind:'block',id:'wallB',x:0,y:8,z:3,width:6,depth:2,height:8}],
  volumes:[{kind:'ladder',id:'A',x:0,y:8,z:-1.5,width:1,depth:1,height:8,facing:'S'},{kind:'ladder',id:'B',x:0,y:8,z:.5,width:1,depth:1,height:8,facing:'N'}]}).rt;
 // wall B's zone is z∈[0,1]; its wall must be at z>1
 const s=createState(0,0,-1.5);run(s,rt,{f:true,yaw:0},25);const onA=s.ladder&&s.ladder.id==='A';
 run(s,rt,{jump:true,jumpPressed:true,yaw:0});let got=null;for(let i=0;i<30&&!got;i++){run(s,rt,{f:true,yaw:Math.PI});if(s.ladder)got=s.ladder.id}
 ok('ladder to ladder: jump off A, turn, and grab the facing ladder B mid-air',onA&&got==='B',`got=${got}`);}

// ══════════════ trapdoors (standard 1x1 block, 3/16 thick; closed = slab, open = plate at the hinge; box drawn == box collided) ══════════════
const aimAt=(s,x,y,z)=>{const dx=x-s.x,dy=y-(s.y+1.62),dz=z-s.z,h=Math.hypot(dx,dz);return{yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,h)}};
const tdRig=(over={},extra={})=>rig({platforms:[{id:'p1',x:0,y:0,z:0,width:4,depth:4,height:1},{id:'p2',x:0,y:0,z:-5,width:4,depth:4,height:1}],
  interactives:[{kind:'trapdoor',id:'td',x:0,y:0,z:-2.5,hinge:'N',...over}],...extra},AWAY); // 1-block gap between p1 (z -2) and p2 (z -3)
{const {c,rt}=tdRig();const td=rt.trapdoors[0];
 ok('standard trapdoor: width/depth omitted = 1 x 1 block footprint, 0.1875 thick, hinge and state read from course data',near(td.w,1)&&near(td.d,1)&&near(td.th,.1875)&&td.hinge==='N'&&td.open===false&&c.interactives.length===1&&!c.solids.some(p=>p.kind==='trapdoor'));
 const cb=td.closedBox;ok('closed: a horizontal slab (1 x 0.1875 x 1) with its top face at the authored y',near(cb.w,1)&&near(cb.d,1)&&near(cb.th,.1875)&&cb.y===0&&near(cb.z,-2.5));
 ok('closed trapdoor is solid: the physics world holds exactly its closed box (not the open one)',rt.world.includes(cb)&&!rt.world.includes(td.openBox)&&rt.world.filter(b=>b.kind==='trapdoor').length===1);
 const s=createState(0,0,-1);let steps=0;for(;steps<80&&!(s.ground&&s.on&&s.on.id==='p2');steps++)run(s,rt,{f:true,yaw:0});
 ok('closed: the player walks across the 1-block gap on it and carries on to the far platform',s.ground&&s.on&&s.on.id==='p2'&&steps<80,`z=${s.z.toFixed(2)} on=${s.on&&s.on.id} after ${steps} ticks`);
 const t=createState(0,0,-2.5);run(t,rt,{},3);ok('closed: standing on the slab is supported',t.ground&&t.on===cb&&near(t.y,0));
 const r=rt.interact(t,0);
 ok('interact opens it: swaps closed slab for open plate in the world, fires the callback, starts the cooldown',r.ok&&r.open&&rt.world.includes(td.openBox)&&!rt.world.includes(cb)&&td.cooldown===TRAPDOOR_COOLDOWN);
 run(t,rt,{},15);ok('open: the hole no longer blocks — the player falls through it',t.y<-1&&!t.ground,`y=${t.y.toFixed(2)}`);}
{// hinge determines where the plate stands; every state's collision box is the drawn box
 const exp={N:{x:0,z:-2.5-.5+.09375},S:{x:0,z:-2.5+.5-.09375},W:{x:-.5+.09375,z:-2.5},E:{x:.5-.09375,z:-2.5}};let good=true,why='';
 for(const h of['N','S','E','W']){const {rt}=tdRig({hinge:h}),td=rt.trapdoors[0],o=td.openBox,ns=h==='N'||h==='S';
  const thin=near(ns?o.d:o.w,.1875),long=near(ns?o.w:o.d,1),tall=near(o.th,1),flush=near(o.x,exp[h].x)&&near(o.z,exp[h].z),onBase=near(o.y-o.th,-.1875);
  if(!(thin&&long&&tall&&flush&&onBase)){good=false;why+=` ${h}:${[thin,long,tall,flush,onBase].map(Number).join('')}`}}
 ok('open: slab rotated 90° about its hinge — a vertical 0.1875 plate, 1 wide and 1 tall, flush with the hinge edge (N/S/E/W)',good,why);}
{const {rt}=tdRig({width:2,depth:1,hinge:'N'}),a=rt.trapdoors[0].openBox,b=tdRig({width:2,depth:1,hinge:'E'}).rt.trapdoors[0].openBox,c=tdRig({width:2,depth:1,hinge:'N',openHeight:.5}).rt.trapdoors[0].openBox,d=tdRig({thickness:.25}).rt.trapdoors[0];
 ok('sizes are configurable and interpreted per axis: width = X, depth = Z; open height = the footprint size perpendicular to the hinge',near(a.w,2)&&near(a.th,1)&&near(b.d,1)&&near(b.th,2));
 ok('openHeight and thickness override the defaults (and `height` still works as an alias for thickness)',near(c.th,.5)&&near(d.th,.25)&&near(d.openBox.d,.25)&&near(tdRig({height:.3}).rt.trapdoors[0].th,.3));}
{const {rt}=tdRig(),td=rt.trapdoors[0];rt.setOpen(td,true);
 const cell=createState(0,0,-2.5),plate=createState(0,-.5,-2.95);
 ok('open: the opening itself is passable but the hinge plate is solid (matches what is drawn)',!overlapsAny(cell,[td.openBox])&&overlapsAny(plate,[td.openBox])&&rt.world.includes(td.openBox));
 rt.setOpen(td,false);ok('closed again: the slab is solid and the plate is gone',overlapsAny(createState(0,-.1,-2.5),[td.closedBox])&&rt.world.includes(td.closedBox)&&!rt.world.includes(td.openBox));}
{const {rt}=tdRig({state:'open'}),td=rt.trapdoors[0];
 ok('data: state:"open" starts open — the plate (not the slab) is in the world',td.open&&rt.world.includes(td.openBox)&&!rt.world.includes(td.closedBox));
 const t=createState(0,0,-1.2);run(t,rt,{},2);const a=rt.interact(t,0);
 ok('closing succeeds when nobody is inside the slab volume',a.ok&&!td.open&&rt.world.includes(td.closedBox));
 const f=createState(0,3,-2.5);f.ground=false;rt.setOpen(td,false);run(f,rt,{},40);ok('closed: a falling player lands on it',f.ground&&f.on===td.closedBox&&near(f.y,0));}
{const {rt}=tdRig(),td=rt.trapdoors[0],s=createState(0,0,-1.5);
 const a=rt.interact(s,0),b=rt.interact(s,0);
 ok('repeat protection: a second press inside the cooldown is rejected and changes nothing',a.ok&&!b.ok&&b.reason==='cooldown'&&td.open===true);
 for(let i=0;i<TRAPDOOR_COOLDOWN-1;i++)rt.tick();ok('still locked one tick before the cooldown ends',rt.interact(s,0).reason==='cooldown');
 rt.tick();const c=rt.interact(s,0);ok('after the cooldown it toggles back (close)',c.ok&&c.open===false&&td.open===false);
 let n=0;for(let i=0;i<60;i++){const q=rt.interact(s,0);if(q.ok)n++;rt.tick()}
 ok('holding the key (an attempt every tick for 60 ticks) toggles at most once per cooldown window',n<=Math.ceil(60/(TRAPDOOR_COOLDOWN+1))&&n>=8,`${n} toggles`);}
{const {rt}=tdRig(),td=rt.trapdoors[0];rt.setOpen(td,true);for(let i=0;i<10;i++)rt.tick();
 const inside=createState(0,-.1,-2.5);ok('closing is refused while the player is inside the slab volume (would embed them)',(()=>{const r=rt.interact(inside,0);return !r.ok&&r.reason==='blocked'&&td.open})());
 const p=rt.prompt(inside,0);ok('HUD prompt reports the action and that it is blocked',p&&p.action==='close'&&p.blocked===true);
 const near1=createState(0,0,-1.2);const p2=rt.prompt(near1,0);ok('HUD prompt: nearby open trapdoor offers "close", not blocked',p2&&p2.action==='close'&&!p2.blocked);
 rt.setOpen(td,false);for(let i=0;i<10;i++)rt.tick();const p3=rt.prompt(near1,0);ok('HUD prompt flips to "open" once closed',p3&&p3.action==='open');
 const onEdge=createState(0,0,-2.9);run(onEdge,rt,{},3);const r2=rt.interact(onEdge,0);
 ok('opening is refused when the standing plate would appear inside the player (stood on the hinge edge)',!r2.ok&&r2.reason==='blocked'&&!td.open);}
{const {rt}=tdRig();const far=createState(0,0,TRAPDOOR_REACH+4);
 ok('reach: a trapdoor beyond reach cannot be toggled',rt.interact(far,0).reason==='none'&&rt.prompt(far,0)===null);
 const behind=createState(0,0,-5);ok('facing (no pitch): a trapdoor behind the player is not targeted; turning to it targets it',rt.interact(behind,0).reason==='none'&&rt.prompt(behind,Math.PI)!==null);
 const lk=tdRig({enabled:false}).rt;const s=createState(0,0,-1.5);ok('enabled:false trapdoor is locked (stays in its initial state, no prompt)',lk.interact(s,0).reason==='locked'&&lk.prompt(s,0)===null&&!lk.trapdoors[0].open);
 const rt2=tdRig().rt;rt2.setOpen(rt2.trapdoors[0],true);rt2.reset();ok('reset restores the initial state',!rt2.trapdoors[0].open&&rt2.world.includes(rt2.trapdoors[0].closedBox)&&!rt2.world.includes(rt2.trapdoors[0].openBox)&&rt2.trapdoors[0].cooldown===0);
 const seen=[];const rt3=tdRig().rt;rt3.onTrapdoor=t=>seen.push(t.id+':'+t.open);rt3.interact(createState(0,0,-1.5),0);ok('onTrapdoor callback is how the renderer learns about changes',seen.join()==='td:true');
 const lp=ladderPanelBox({x:0,y:6,z:-1.5,w:1,d:1,th:6,facing:'S'});ok('ladder visual: panel on the wall side of the zone',near(lp.cz,-1.5-.5+.05)&&near(lp.sy,6)&&near(lp.cy,3));}
{// crosshair targeting (look yaw + pitch) so a row of small trapdoors can be operated one at a time
 const rig3=rig({platforms:[{id:'p1',x:0,y:0,z:0,width:4,depth:4,height:1}],interactives:[0,1,2].map(i=>({kind:'trapdoor',id:'r'+i,x:0,y:0,z:-2.5-i,hinge:'N',state:i===0?'closed':'open'}))},AWAY).rt;
 const s=createState(0,0,-1.5),a=aimAt(s,0,-.09,-3.5);
 ok('ray targeting: the crosshair picks the trapdoor it points at, not merely the nearest one',rig3.prompt(s,a.yaw,a.pitch).td.id==='r1');
 ok('ray targeting: looking away, up, or too far finds nothing',rig3.prompt(s,a.yaw+1.2,a.pitch)===null&&rig3.prompt(s,a.yaw,.6)===null&&(()=>{const far=createState(0,0,4),b=aimAt(far,0,-.09,-2.5);return rig3.prompt(far,b.yaw,b.pitch)===null})());
 const t=createState(0,0,-2.5);run(t,rig3,{},3);const b=aimAt(t,0,-.09,-3.5);
 ok('ray targeting: standing on one trapdoor and aiming at the next toggles the next, not the one underfoot',(()=>{const r=rig3.interact(t,b.yaw,b.pitch);return r.ok&&r.td.id==='r1'&&rig3.trapdoors[0].open===false})());
 const o=aimAt(createState(0,0,-1.5),0,.5,-2.9);ok('ray targeting: an open trapdoor can be aimed at through its standing plate as well',rig3.prompt(createState(0,0,-1.5),o.yaw,o.pitch)!==null);}

// ══════════════ wall jumps ══════════════
const shaft=(extra={})=>rig({platforms:[FLOOR],statics:[
  {kind:'wall',id:'wa',x:-1.7,y:14,z:0,width:1,depth:10,height:14,surface:'wall-jump',...extra},
  {kind:'wall',id:'wb',x:1.7,y:14,z:0,width:1,depth:10,height:14,surface:'wall-jump',...extra}]});
const air=(x,y,z)=>{const s=createState(x,y,z);s.ground=false;return s};
{const {c,rt}=shaft();
 ok('wall-jump surface is explicit course data: surface:"wall-jump" flags the solid, enabled:false removes the flag',c.solids.find(p=>p.id==='wa').wallJump===true&&!shaft({enabled:false}).c.solids.find(p=>p.id==='wa').wallJump&&!rig({platforms:[FLOOR],statics:[{kind:'wall',id:'w',x:0,y:3,z:0,width:1,depth:1}]}).c.solids.find(p=>p.id==='w').wallJump);
 {const s=air(-.9,3,0);const {seen}=run(s,rt,{jump:true,jumpPressed:true});
  ok('valid wall jump: airborne + fresh press + wall in contact launches vertically and away from the wall',seen.wallJumped&&near(s.vy,(PROFILE.wallJumpV-PROFILE.grav)*PROFILE.vdrag)&&s.vx>.25&&s.x>-.9,`vx=${s.vx.toFixed(3)} vy=${s.vy.toFixed(3)}`);}
 // direction on all four sides (cell with four wall-jump walls)
 const cell=rig({platforms:[FLOOR],statics:[['wN',0,-1.7,5,1],['wS',0,1.7,5,1],['wE',1.7,0,1,5],['wW',-1.7,0,1,5]].map(([id,x,z,w,d])=>({kind:'wall',id,x,y:14,z,width:w,depth:d,height:14,surface:'wall-jump'}))}).rt;
 const dir=(x,z)=>{const s=air(x,3,z);run(s,cell,{jump:true,jumpPressed:true});return[Math.sign(+s.vx.toFixed(3)),Math.sign(+s.vz.toFixed(3))]};
 ok('launch direction is away from the wall on all four sides',[[-.9,0,1,0],[.9,0,-1,0],[0,-.9,0,1],[0,.9,0,-1]].every(([x,z,ex,ez])=>{const [a,b]=dir(x,z);return a===ex&&b===ez}),[[-.9,0],[.9,0],[0,-.9],[0,.9]].map(([x,z])=>dir(x,z)).join(' | '));
 {const s=air(-.9,3,0);s.vz=-.3;run(s,rt,{jump:true,jumpPressed:true});ok('tangential (along-wall) momentum is kept, only the normal component is replaced',s.vz<-.25&&s.vx>.25);}
 {const s=air(-.9,3,0);run(s,rt,{jump:true,jumpPressed:true});s.x=.9;s.vx=0;run(s,rt,{});
  const a=run(s,rt,{jump:true,jumpPressed:true});ok('cooldown: a second wall jump immediately after the first is refused',!a.seen.wallJumped&&s.wjCd>0);
  run(s,rt,{},PROFILE.wallJumpCD);const b=run(s,rt,{jump:true,jumpPressed:true});ok('cooldown over + different wall: allowed again',!!b.seen.wallJumped);}
 {const s=air(-.9,3,0);run(s,rt,{jump:true,jumpPressed:true});run(s,rt,{},PROFILE.wallJumpCD+2);s.x=-.9;s.vx=0;const a=run(s,rt,{jump:true,jumpPressed:true});
  ok('same wall again (no other wall reached, not landed): refused even after the cooldown',!a.seen.wallJumped);
  const g=createState(-.9,0,0);run(g,rt,{},2);run(g,rt,{jump:true},1);run(g,rt,{},4);const sg=g.ground;
  const l=createState(-.9,0,0);l.wjLast='1,0,-1.200';run(l,rt,{},4);ok('landing resets the "last wall" so the same wall can be used again after touching the ground',l.wjLast===null);}
 {const s=air(-.9,3,0);let n=0;for(let i=0;i<30;i++){if(i===3){s.x=.9;s.vx=0}if(i===12){s.x=-.9;s.vx=0}if(i===20){s.x=.9;s.vx=0}n+=run(s,rt,{jump:true},1).seen.wallJumped?1:0}
  ok('a continuously held jump key wall-jumps once (on the fresh press) and never re-triggers on later walls',n===1,`${n} wall jumps`);
  const t=air(-.9,3,0);t.jumpPrev=true;const b=run(t,rt,{jump:true});ok('holding jump from before arriving never wall-jumps',!b.seen.wallJumped);}
 {const g=createState(-.9,0,0);run(g,rt,{},4);const a=run(g,rt,{jump:true,jumpPressed:true});ok('ground contact does not wall-jump: a normal jump is just a jump (no sideways push)',a.seen.jumped&&!a.seen.wallJumped&&g.vx<.01);}
 {const s=air(0,3,0);const a=run(s,rt,{jump:true,jumpPressed:true});ok('no wall in contact (open air): no wall jump',!a.seen.wallJumped);
  const t=air(-.9+.5,3,0);const b=run(t,rt,{jump:true,jumpPressed:true});ok('wall farther than the reach (0.2): no wall jump',!b.seen.wallJumped);
  const u=air(-.9+PROFILE.wallJumpReach-.05,3,0);const c2=run(u,rt,{jump:true,jumpPressed:true});ok('"near" counts: within the reach still wall-jumps',!!c2.seen.wallJumped);
  const v=air(-.9,16,0);const d=run(v,rt,{jump:true,jumpPressed:true});ok('above the top of the wall: no wall jump',!d.seen.wallJumped);}
 {const plain=rig({platforms:[FLOOR],statics:[{kind:'wall',id:'w',x:-1.7,y:14,z:0,width:1,depth:10,height:14}]}).rt,s=air(-.9,3,0);const a=run(s,plain,{jump:true,jumpPressed:true});
  ok('an ordinary wall (no wall-jump surface) never wall-jumps',!a.seen.wallJumped);
  const off=shaft({enabled:false}).rt,t=air(-.9,3,0);ok('wall-jump surface with enabled:false behaves like an ordinary wall',!run(t,off,{jump:true,jumpPressed:true}).seen.wallJumped);}
 {const s=air(-.9,3,0),k=createState(-.9,3,0);k.ground=false;let ev=run(s,rt,{jump:true,jumpPressed:true},1).ev;
  ok('one-tick key tap (jumpPressed without jump) counts as a fresh press',run(air(-.9,3,0),rt,{jump:false,jumpPressed:true}).seen.wallJumped===true);
  ok('OS key-repeat (jumpPressed while jump held) is not a fresh press',!run((()=>{const q=air(-.9,3,0);q.jumpPrev=true;return q})(),rt,{jump:true,jumpPressed:true}).seen.wallJumped);}
 // skill chain: zig-zag up the shaft
 {const s=createState(-.9,0,0);let walls=0,last='',peak=0,t=0;const press=[];
  run(s,rt,{f:false,yaw:0},2);run(s,rt,{jump:true,jumpPressed:true});
  for(t=0;t<600&&s.y<9;t++){const near=!s.ground&&s.vy<.1;const fire=near&&s.wjCd===0&&t%2===0;const r=run(s,rt,fire?{jump:true,jumpPressed:true}:{});if(r.seen.wallJumped){walls++;last=s.wjLast}peak=Math.max(peak,s.y);
   if(s.ground&&t>3){run(s,rt,{jump:true,jumpPressed:true})}}
  ok('chain: consecutive wall jumps between two walls climb the shaft (≥ 9 blocks)',peak>=9&&walls>=4,`peak=${peak.toFixed(1)} walls=${walls} ticks=${t}`);}
}

// ══════════════ integration: the Mechanics Lab dev course (every mechanic, authored purely as course data) ══════════════
{const lab=DEV_COURSES[0],c=buildCourse(lab),P=id=>c.solids.find(p=>p.id===id);
 ok('lab: valid playable course, valid alongside the 13 campaign courses, not part of the campaign list',validateCourse(lab,{playable:true}).length===0&&validateCourseSet([...COURSES,...DEV_COURSES]).length===0&&!COURSES.some(x=>x.id===lab.id));
 const tds=c.interactives.filter(i=>i.kind==='trapdoor');
 ok('lab: ceiling, ladder, five standard trapdoors (1 x 1, 0.1875 thick), one wall-jump wall, a checkpoint and the finish are all present',c.solids.some(p=>p.kind==='ceiling')&&c.volumes.some(v=>v.kind==='ladder')&&tds.length===5&&tds.every(t=>near(t.w,1)&&near(t.d,1)&&near(t.th,.1875))&&c.solids.filter(p=>p.wallJump).length===1&&c.checkpoints.length===1&&c.finish.id==='wj-landing');
 // station 2: trapdoor bridge
 {const rt=createRuntime(c);let landed=false;
  for(let a=0;a<30&&!landed;a++){const q=createState(0,0,-14.4);q.ground=true;q.on=P('headhitter.2');let j=false;for(let t=0;t<70;t++){const go=!j&&q.z<=-16.6-a*.01;tick(q,{...IDLE,f:true,sprintKey:true,jump:go,yaw:0},rt.world,PROFILE,rt.env);if(go)j=true;if(q.ground&&q.on&&q.on.id==='trapdoor.1')landed=true;if(q.y<-5)break}}
  ok('lab/trapdoor: while the trapdoors are open the 5-block hole cannot be crossed (the low roof stops you hopping across the open plates)',!landed);
  const p=createState(0,0,-16);p.ground=true;p.on=P('headhitter.2');let closed=0,reached=null;
  for(const td of rt.trapdoors){const a=aimAt(p,td.x,td.y-.09,td.z),r=rt.interact(p,a.yaw,a.pitch);if(r.ok&&r.td===td)closed++;
   for(let i=0;i<60&&p.z>td.z+.15;i++){tick(p,{...IDLE,f:true,sneak:true,yaw:0},rt.world,PROFILE,rt.env);rt.tick()}
   for(let i=0;i<8;i++){tick(p,{...IDLE,yaw:0},rt.world,PROFILE,rt.env);rt.tick()}}
  for(let i=0;i<120&&!reached;i++){tick(p,{...IDLE,f:true,sneak:true,yaw:0},rt.world,PROFILE,rt.env);rt.tick();if(p.ground&&p.on&&p.on.id==='trapdoor.1')reached=true}
  ok('lab/trapdoor: aim at each trapdoor and press interact to close it, step onto it, repeat — then cross to the far platform',closed===5&&reached===true&&rt.trapdoors.every(t=>!t.open),`closed ${closed}/5, crossed=${reached}, z=${p.z.toFixed(2)}`);}
 // station 3: ladder
 {const rt=createRuntime(c),s=createState(0,0,-26);s.ground=true;s.on=P('ladder-base');
  for(let i=0;i<160&&!(s.ground&&s.on&&s.on.id==='ladder-top');i++){tick(s,{...IDLE,f:true,yaw:0},rt.world,PROFILE,rt.env)}
  ok('lab/ladder: from the base, holding forward grabs the ladder, climbs 8 blocks and steps onto the top checkpoint platform',s.ground&&s.on&&s.on.id==='ladder-top'&&near(s.y,8),`on=${s.on&&s.on.id} y=${s.y.toFixed(2)}`);}
 // station 4: wall jump
 {const rt=createRuntime(c),ev=c.decor,signs=ev.filter(d=>d.kind==='sign'),arrows=ev.filter(d=>d.kind==='arrow'),how=signs.find(d=>d.id==='wj-sign-how'),wall=P('wj-wall'),run_=P('wj-runway'),land=P('wj-landing');
  ok('lab/wall-jump: the station has the three instruction lines and a launch-direction arrow, as non-solid decor',!!how&&how.lines.join('|')==='Jump towards the purple wall.|While airborne, press SPACE again.|Use the launch to reach the next platform.'&&arrows.length===2&&!c.solids.some(p=>p.kind==='sign'||p.kind==='arrow'));
  ok('lab/wall-jump: purple wall-jump surface, a wide (10-block) approach area and a landing platform 1.5 higher than the runway',wall.wallJump===true&&run_.w>=10&&near(land.y-run_.y,1.5));
  let landed=null;for(let a=0;a<40&&!landed;a++){const q=createState(0,8,-31.4);q.ground=true;q.on=P('ladder-top');let j=false;for(let t=0;t<70;t++){const go=!j&&q.z<=-34.6-a*.01;tick(q,{...IDLE,f:true,sprintKey:true,jump:go,yaw:0},rt.world,PROFILE,rt.env);if(go)j=true;if(q.ground&&q.on&&q.on.id==='wj-runway'){landed=q;break}if(q.y<4)break}}
  ok('lab/wall-jump: the runway is reachable by a normal 3-gap sprint jump from the ladder top',!!landed);
  const aim=(s,x,z)=>Math.atan2(-(x-s.x),-(z-s.z));
  const trials=useWJ=>{let n=0,touched=0,got=0;for(const sx of[-4,-3,-2,-1,0,1,2,3])for(const jz of[-45.5,-46.5,-47.2])for(const tg of[[-6.2,-49.5],[-6.2,-50.5]]){n++;
    const s=createState(sx,8.01,-39);let jumped=false,wj=false,touch=false;
    for(let t=0;t<200;t++){const target=wj?[land.x,land.z]:tg;const inp={...IDLE,f:true,sprintKey:true,yaw:aim(s,target[0],target[1])};
     const avail=!s.ground&&wallJumpAvailable(s,rt.world,PROFILE);if(avail)touch=true;
     if(!jumped&&s.ground&&s.z<=jz){inp.jump=true;jumped=true}else if(jumped&&!wj&&useWJ&&avail){inp.jump=true;inp.jumpPressed=true;wj=true}
     const e=tick(s,inp,rt.world,PROFILE,rt.env);if(e.wallJumped)wj=true;
     if(s.ground&&s.on&&s.on.id==='wj-landing'){got++;break}if(s.y<4)break}
    if(touch)touched++}
   return{n,touched,got}};
  const withWJ=trials(true),without=trials(false);
  ok('lab/wall-jump: the wall is reachable with a normal jump (aimed sprint jumps from the runway touch it)',withWJ.touched>=30,`${withWJ.touched}/${withWJ.n} trials touched the wall`);
  ok('lab/wall-jump: the landing platform is reachable with the wall-jump launch',withWJ.got>=18,`${withWJ.got}/${withWJ.n} aimed attempts landed`);
  ok('lab/wall-jump: ...and NOT without it (same approaches without the second press never land there)',without.got===0,`${without.got} landings without wall jump`);
  let direct=0;for(let sx=-4.5;sx<=4.5;sx+=.5)for(let jz=-44;jz>=-48;jz-=.25){const s=createState(sx,8.01,-39);let j=false;for(let t=0;t<140;t++){const go=!j&&s.ground&&s.z<=jz;tick(s,{...IDLE,f:true,sprintKey:true,jump:go,yaw:0},rt.world,PROFILE,rt.env);if(go)j=true;if(s.ground&&s.on&&s.on.id==='wj-landing'){direct++;break}if(s.y<4)break}}
  ok('lab/wall-jump: the landing platform cannot be reached by an ordinary straight sprint jump',direct===0,`${direct} direct landings`);
  const r2=createRuntime(c);const f=createState(-5.85,9.4,-49.5);f.ground=false;ok('lab/wall-jump: the HUD hint condition (wallJumpAvailable) is true next to the wall in mid-air and false on the ground',wallJumpAvailable(f,r2.world,PROFILE)&&!wallJumpAvailable({...f,ground:true},r2.world,PROFILE));}
}

// ══════════════ integration: course data validation ══════════════
{const bad=(l,sec,re)=>ok(`validation: ${l}`,validateCourse({...base,sections:[{id:'a',steps:[{gap:2,width:2,role:'finish'}],...sec}]},{playable:true}).some(m=>re.test(m)));
 bad('ladder without facing',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,height:3}]},/facing/);
 bad('ladder without height',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,facing:'S'}]},/height/);
 bad('trapdoor without hinge',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,width:1,depth:1}]},/hinge/);
 bad('trapdoor with a bad state',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,width:1,depth:1,hinge:'N',state:'ajar'}]},/state/);
 bad('trapdoor without id',{interactives:[{kind:'trapdoor',x:0,y:0,z:0,width:1,depth:1,hinge:'N'}]},/id/);
 bad('non-boolean enabled',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,height:3,facing:'S',enabled:'no'}]},/enabled/);
 bad('sign without lines',{decor:[{kind:'sign',x:0,y:3,z:0,width:2,height:1,facing:'S'}]},/lines/);
 bad('sign with a bad facing',{decor:[{kind:'sign',x:0,y:3,z:0,width:2,height:1,facing:'up',lines:['a']}]},/facing/);
 bad('arrow with identical endpoints',{decor:[{kind:'arrow',from:{x:0,y:0,z:0},to:{x:0,y:0,z:0}}]},/differ/);
 bad('unknown decor kind',{decor:[{kind:'balloon'}]},/kind/);
 bad('trapdoor with a non-positive thickness',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,hinge:'N',thickness:0}]},/thickness/);
 ok('valid decor (sign + arrow) compiles to non-solid decor records',(()=>{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:2,role:'finish'}],decor:[{kind:'sign',x:0,y:3,z:0,width:2,height:1,facing:'S',lines:['hi']},{kind:'arrow',from:{x:0,y:1,z:0},to:{x:1,y:2,z:0}}]}]});return c.decor.length===2&&c.solids.length===2})());
 bad('non-boolean enabled on a wall-jump static',{statics:[{kind:'wall',x:0,y:3,z:0,width:1,depth:1,surface:'wall-jump',enabled:1}]},/enabled/);}

console.log(`\n${pass} passed, ${fail} failed (mechanics tests)`);
process.exit(fail?1:0);
