// Minecraft Java 1.18.1 mechanics tests: ladders, head-hitters (ceilings), trapdoors, course-data integration.
// Deterministic: fixed inputs, no timing. Run: npm test (or node tests/mechanics-tests.js)
//
// There are no assists in the engine: no wall jump, ladder jump-off, jump buffer or sprint-slide.
import {PROFILE,createState,tick,bounds} from '../src/physics.js';
import {buildCourse,COURSES,build} from '../src/courses.js';
import {createRuntime,ladderPanelBox,TRAPDOOR_COOLDOWN,TRAPDOOR_REACH} from '../src/mechanics.js';
import {validateCourse,validateCourseSet,MECHANIC_STATUS} from '../src/course-builder.js';
import {DEV_COURSES} from '../src/dev-courses.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const IDLE={f:false,b:false,l:false,r:false,jump:false,sneak:false,sprintKey:false,yaw:0};
const base={id:'t',name:'T',difficulty:'Beginner',category:'course',estimate:'1',medals:[3,2,1],requires:[]};
const FLOOR={id:'floor',x:0,y:0,z:0,width:24,depth:24,height:1};
const AWAY={x:0,y:-50,z:60,width:2,depth:2}; // park the default start platform out of the way
const rig=(sec,start)=>{const c=buildCourse({...base,...(start?{start}:{}),sections:[{id:'a',...sec}]});return{c,rt:createRuntime(c)}};
function run(s,rt,input,n=1){const seen={};let ev;for(let i=0;i<n;i++){ev=tick(s,{...IDLE,...input},rt.world,PROFILE,rt.env);rt.tick();for(const k in ev)if(ev[k]===true)seen[k]=true}return{ev,seen}}
const overlapsAny=(s,world)=>{const w=.3;return world.some(b=>{const[x0,x1,y0,y1,z0,z1]=bounds(b);return s.x+w>x0+1e-6&&s.x-w<x1-1e-6&&s.y+1.8>y0+1e-6&&s.y<y1-1e-6&&s.z+w>z0+1e-6&&s.z-w<z1-1e-6})};

// ══════════════ source-verified 1.18.1 constants ══════════════
{const SRC={id:'1.18.1',jumpV:.42,grav:.08,vdrag:.98,adrag:.91,slip:.6,ice:.98,blueIce:.989,slime:.8,gAcc:.1,aAcc:.02,sprintM:1.3,sneakM:.3,boost:.2,jumpCD:10,thr:.003,w:.6,h:1.8,crouchH:1.5,swimH:.6,stepH:.6,sneakProbe:.6,sneakStep:.05,ladderUp:.2,ladderDown:.15,voidY:-25,landEventSpeed:.25};
 ok('physics constants match the source-verified 1.18.1 values',Object.entries(SRC).every(([k,v])=>PROFILE[k]===v));
 ok('no assist or selectable-profile keys remain in PROFILE',['jumpBufferTicks','sprintCancelAny','stepWhileFalling','slimeMinImpact','wallJumpV','wallJumpCD','ladderJump','ladderExit','ladderSnap','term'].every(k=>!(k in PROFILE)));
 ok('ladder panel thickness is the vanilla 3/16',PROFILE.ladderThickness===3/16);}

// ══════════════ horizontal movement (1.18.1 travel) ══════════════
{const speed=(inp)=>{const w={x:0,y:0,z:0,w:200,d:200,t:'n'};const s=createState(0,0,0);const rt={world:[w],env:null,tick(){}};
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},rt.world,PROFILE,rt.env);const x0=s.x,z0=s.z;
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},rt.world,PROFILE,rt.env);return Math.hypot(s.x-x0,s.z-z0)/100*20};
 const walk=speed({f:true,yaw:0}),sprint=speed({f:true,sprintKey:true,yaw:0}),diag=speed({f:true,l:true,yaw:0});
 ok('walk speed = 4.3172 b/s',near(walk,4.3172,.01),`${walk.toFixed(3)}`);
 ok('sprint speed = 5.6123 b/s',near(sprint,5.6123,.01),`${sprint.toFixed(3)}`);
 ok('diagonal walk speed = 4.405 b/s',near(diag,4.405,.01),`${diag.toFixed(3)}`);}
ok('original 13 courses build with no mechanic objects and no wall-jump flags',COURSES.every(c=>{const b=buildCourse(c);return b.volumes.length===0&&b.interactives.length===0&&!b.solids.some(p=>p.wallJump)}));

// ══════════════ head-hitters (ordinary ceiling collision) ══════════════
const low=(clearance=2)=>rig({platforms:[FLOOR],statics:[{kind:'ceiling',id:'ceil',x:0,y:clearance+1,z:0,width:12,depth:12,height:1}]});
{const apex=(world,sprint=false)=>{const s=createState(0,0,2);let m=0;const rt={world,env:null,tick(){}};for(let i=0;i<3;i++)run(s,rt,{});
  run(s,rt,{jump:true,f:sprint,sprintKey:sprint,yaw:0});for(let i=0;i<30;i++){m=Math.max(m,s.y);run(s,rt,{f:sprint,sprintKey:sprint})}return m};
 const {rt}=low(2);
 ok('head-hitter: a 2-high ceiling caps a standing jump at 0.2 (feet)',apex(rt.world)<=.2+1e-6&&apex(rt.world)>.19,`apex=${apex(rt.world).toFixed(4)}`);
 ok('head-hitter: a sprint jump under a low ceiling is capped too',apex(rt.world,true)<=.2+1e-6);
 const plain=build({steps:[[2,0,0,3,'n']]});
 ok('no ceiling: normal 1.18.1 jump apex is 1.252203',near(apex(plain),1.252203,.001),`apex=${apex(plain).toFixed(4)}`);
 ok('higher ceiling (clearance 4) does not interfere with a normal jump',near(apex(low(4).rt.world),1.252203,.001));}
{let rngS=3;const R=()=>((rngS=(rngS*1664525+1013904223)>>>0)/4294967296);const {rt}=low(2);const s=createState(0,0,0);let clip=0,maxY=0,under=0;
 for(let t=0;t<900;t++){const far=Math.hypot(s.x,s.z)>3.5;run(s,rt,far?{f:true,jump:R()<.5,sprintKey:true,yaw:Math.atan2(s.x,s.z)}:{f:R()<.8,l:R()<.2,r:R()<.2,jump:R()<.5,sprintKey:true,yaw:Math.sin(t/37)*3});if(overlapsAny(s,rt.world.solids()))clip++;if(Math.abs(s.x)<5.6&&Math.abs(s.z)<5.6){maxY=Math.max(maxY,s.y);under++}}
 ok('no clipping: 900 ticks under a low ceiling never intersects it',clip===0&&under>400&&maxY<=.2+1e-6,`${under} ticks, maxFeet=${maxY.toFixed(3)}`);}
{const {rt}=rig({platforms:[FLOOR,{id:'step',x:0,y:.5,z:-3,width:6,depth:4,height:.5}],statics:[{kind:'ceiling',id:'c',x:0,y:3,z:-3,width:8,depth:8,height:1}]}),s=createState(0,0,0);
 run(s,rt,{f:true,yaw:0},40);ok('step-up cannot push the head into a low ceiling',s.y<.1&&s.z>-1.8,`y=${s.y.toFixed(2)} z=${s.z.toFixed(2)}`);}
{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:4,length:5,obstacles:[{kind:'ceiling',anchor:'platform',clearance:2}]}]}]});
 ok('head-hitters are placeable through course data (obstacle kind ceiling)',c.solids.some(p=>p.kind==='ceiling'&&p.t==='wall'));}

// ══════════════ ladders (LivingEntity.handleOnClimbable, 3/16 panel) ══════════════
const ladderRig=(over={})=>rig({platforms:[FLOOR],statics:[{kind:'block',id:'wallA',x:0,y:6,z:-3,width:6,depth:2,height:6}],volumes:[{kind:'ladder',id:'lad',x:0,y:6,z:-1.5,width:1,depth:1,height:6,facing:'S',...over}]});
{const {c,rt}=ladderRig();
 ok('ladder is an explicit course object: volumes (not solids), with facing, height and enabled flag',c.volumes.length===1&&c.volumes[0].facing==='S'&&c.volumes[0].th===6&&c.volumes[0].enabled&&!c.solids.some(p=>p.kind==='ladder'));
 ok('a 6-high ladder compiles to six one-block climbable cells',rt.ladderCells.length===6&&rt.env.climbables.length===6);
 const panels=rt.world.solids().filter(b=>b.t==='ladder');
 ok('each ladder cell has a real 3/16 collision panel on the WALL side (facing S -> -Z)',panels.length===6&&panels.every(p=>near(p.d,3/16)&&near(p.z,-1.90625)&&near(p.th,1)),`z=${panels[0]&&panels[0].z}`);
 const s=createState(0,0,3);let grabbedAt=null;
 for(let i=0;i<40&&!s.ladder;i++){run(s,rt,{f:true,yaw:0});if(s.ladder)grabbedAt=s.z}
 ok('enter: walking into the ladder cell while pushing at the wall attaches',!!s.ladder&&grabbedAt<=-1&&grabbedAt>=-1.7,`z=${grabbedAt&&grabbedAt.toFixed(2)}`);
 run(s,rt,{f:true,yaw:0},6);ok('enter: the body rests against the 3/16 panel (centre half a body-width from it)',near(s.z,-1.8125+.3,1e-6),`z=${s.z.toFixed(3)}`);
 run(s,rt,{f:true,yaw:0},8);const y0=s.y;run(s,rt,{f:true,yaw:0},10);
 ok('climb: holding forward rises 0.1176 blocks/tick (0.2 impulse, then gravity/drag)',near(s.y-y0,10*(.2-.08)*Math.fround(.98),1e-9)&&!!s.ladder,`dy=${(s.y-y0).toFixed(3)}`);
 run(s,rt,{f:true,yaw:0},20); // climb clear of the floor before testing the free slide
 for(let i=0;i<20&&s.vy>-PROFILE.ladderDown;i++)run(s,rt,{}); // let residual climb momentum bleed off
 const y1=s.y;run(s,rt,{},10);
 ok('hold: releasing the keys slides down at the 0.15/tick clamp (steady state)',near(y1-s.y,10*Math.fround(.15),1e-9)&&!!s.ladder,`dy=${(y1-s.y).toFixed(3)}`);
 const y2=s.y;run(s,rt,{sneak:true,yaw:0},10);ok('sneak holds position on the ladder',near(s.y,y2,1e-9)&&!!s.ladder,`dy=${(s.y-y2).toFixed(3)}`);
 const z0=s.z;run(s,rt,{b:true,yaw:0},10);ok('back: pushing away from the wall leaves the ladder',!s.ladder&&s.z>z0,`z=${s.z.toFixed(2)}`);}
{const {rt}=ladderRig();const s=createState(0,0,-1.2);s.y=5;s.ladder=rt.env.climbables[0];run(s,rt,{},3);const y0=s.y;run(s,rt,{},10);
 ok('slide: once at terminal speed the ladder clamps descent to 0.15/tick',near(y0-s.y,10*Math.fround(.15),1e-9)&&!!s.ladder,`dy=${(y0-s.y).toFixed(3)}`);}
{const {rt}=ladderRig();const s=createState(0,0,1.5);let topped=false;for(let i=0;i<160&&!(s.ground&&s.on&&s.on.id==='wallA');i++){run(s,rt,{f:true,yaw:0});if(s.y>=5.99)topped=true}
 ok('leave at the top: holding forward climbs and steps onto the wall top',topped&&!s.ladder&&s.ground&&near(s.y,6)&&s.on&&s.on.id==='wallA',`y=${s.y.toFixed(2)} on=${s.on&&s.on.id}`);}
{const {rt}=ladderRig();const s=createState(0,0,-1.2);s.y=2;s.ladder=rt.env.climbables[0];const y0=s.y;
 const {seen}=run(s,rt,{jump:true,yaw:0},5);
 ok('jump on a ladder climbs (0.2 impulse) and never produces a jump/jump-off event',!seen.jumped&&s.y>y0&&!!s.ladder,`dy=${(s.y-y0).toFixed(3)}`);}
{const {rt}=ladderRig();const s=createState(0,0,3);let early=false;for(let i=0;i<14;i++){run(s,rt,{f:true,yaw:0});if(s.ladder)early=true}
 ok('far away: no attachment until the player is inside the cell',!early&&s.z>-1,`z=${s.z.toFixed(2)}`);
 const t1=createState(0,0,-1.4);run(t1,rt,{yaw:0},10);ok('inside the cell the player is on the climbable block, but idle does not rise',!!t1.ladder&&near(t1.y,0));
 const t2=createState(0,0,-1.4);run(t2,rt,{b:true,yaw:0},12);ok('pushing away from the wall leaves the cell and detaches',!t2.ladder&&t2.z>-1,`z=${t2.z.toFixed(2)}`);
 const t3=createState(0,0,-1.4);run(t3,rt,{f:true,yaw:Math.PI/2},3);ok('moving sideways inside the cell stays on the ladder but does not climb',!!t3.ladder&&near(t3.y,0));
 const t4=createState(1.5,0,-1.4);run(t4,rt,{f:true,yaw:0},3);ok('beside the ladder (outside its width): no attachment',!t4.ladder);
 const t5=createState(0,7.5,-1.4);run(t5,rt,{f:true,yaw:0},2);ok('above the ladder top: no attachment',!t5.ladder);
 const dis=ladderRig({enabled:false}).rt,t6=createState(0,0,-1.4);run(t6,dis,{f:true,yaw:0},3);ok('enabled:false ladder is decoration',!t6.ladder&&dis.env.climbables.length===0);}

// ══════════════ trapdoors (3/16 slab closed, full-height 3/16 plate open) ══════════════
const aimAt=(s,x,y,z)=>{const dx=x-s.x,dy=y-(s.y+1.62),dz=z-s.z,h=Math.hypot(dx,dz);return{yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,h)}};
const tdRig=(over={},extra={})=>rig({platforms:[{id:'p1',x:0,y:0,z:0,width:4,depth:4,height:1},{id:'p2',x:0,y:0,z:-5,width:4,depth:4,height:1}],
  interactives:[{kind:'trapdoor',id:'td',x:0,y:0,z:-2.5,hinge:'N',...over}],...extra},AWAY);
{const {c,rt}=tdRig();const td=rt.trapdoors[0];
 ok('standard trapdoor: 1 x 1 footprint, 3/16 thick, hinge and state from course data',near(td.w,1)&&near(td.d,1)&&near(td.th,.1875)&&td.hinge==='N'&&td.open===false&&c.interactives.length===1&&!c.solids.some(p=>p.kind==='trapdoor'));
 const cb=td.closedBox;ok('closed: a horizontal 3/16 slab with its top face at the authored y',near(cb.w,1)&&near(cb.d,1)&&near(cb.th,.1875)&&cb.y===0&&near(cb.z,-2.5));
 ok('closed trapdoor is solid: the world holds exactly its closed box',rt.world.has(cb)&&!rt.world.has(td.openBox)&&rt.world.solids().filter(b=>b.kind==='trapdoor').length===1);
 const s=createState(0,0,-1);let steps=0;for(;steps<80&&!(s.ground&&s.on&&s.on.id==='p2');steps++)run(s,rt,{f:true,yaw:0});
 ok('closed: the player walks across the gap and carries on',s.ground&&s.on&&s.on.id==='p2'&&steps<80,`z=${s.z.toFixed(2)} on=${s.on&&s.on.id} after ${steps} ticks`);
 const t=createState(0,0,-2.5);run(t,rt,{},3);ok('closed: standing on the slab is supported',t.ground&&near(t.y,0),`y=${t.y}`);
 const r=rt.interact(t,0);
 ok('interact opens it: swaps slab for plate, fires callback, starts cooldown',r.ok&&r.open&&rt.world.has(td.openBox)&&!rt.world.has(cb)&&td.cooldown===TRAPDOOR_COOLDOWN);
 run(t,rt,{},15);ok('open: the hole no longer blocks; the player falls through',t.y<-1&&!t.ground,`y=${t.y.toFixed(2)}`);}
{const exp={N:{x:0,z:-2.5-.5+.09375},S:{x:0,z:-2.5+.5-.09375},W:{x:-.5+.09375,z:-2.5},E:{x:.5-.09375,z:-2.5}};let good=true,why='';
 for(const h of['N','S','E','W']){const {rt}=tdRig({hinge:h}),o=rt.trapdoors[0].openBox,ns=h==='N'||h==='S';
  const thin=near(ns?o.d:o.w,.1875),long=near(ns?o.w:o.d,1),tall=near(o.th,1),flush=near(o.x,exp[h].x)&&near(o.z,exp[h].z),onBase=near(o.y-o.th,-.1875);
  if(!(thin&&long&&tall&&flush&&onBase)){good=false;why+=` ${h}:${[thin,long,tall,flush,onBase].map(Number).join('')}`}}
 ok('open: a full-block-height 3/16 plate flush with the hinge edge (N/S/E/W)',good,why);}
{const bottom=tdRig({half:'bottom'}).rt.trapdoors[0].openBox,top=tdRig({half:'top'}).rt.trapdoors[0].openBox;
 ok('half:bottom (default) anchors the open plate at the bottom of its block',near(bottom.y-bottom.th,-.1875)&&near(bottom.y,.8125));
 ok('half:top anchors the open plate in the block below the authored slab',near(top.y,0)&&near(top.y-top.th,-1));}
{const {rt}=tdRig({width:2,depth:1,hinge:'N'}),a=rt.trapdoors[0].openBox,b=tdRig({width:2,depth:1,hinge:'E'}).rt.trapdoors[0].openBox,c=tdRig({width:2,depth:1,hinge:'N',openHeight:.5}).rt.trapdoors[0].openBox,d=tdRig({thickness:.25}).rt.trapdoors[0];
 ok('sizes are interpreted per axis: width = X, depth = Z',near(a.w,2)&&near(b.d,1));
 ok('openHeight and thickness override the defaults (`height` still aliases thickness)',near(c.th,.5)&&near(d.th,.25)&&near(d.openBox.d,.25)&&near(tdRig({height:.3}).rt.trapdoors[0].th,.3));}
{const {rt}=tdRig(),td=rt.trapdoors[0];rt.setOpen(td,true);
 const cell=createState(0,0,-2.5),plate=createState(0,-.5,-2.95);
 ok('open: the opening is passable but the hinge plate is solid',!overlapsAny(cell,[td.openBox])&&overlapsAny(plate,[td.openBox])&&rt.world.has(td.openBox));
 rt.setOpen(td,false);ok('closed again: the slab is solid and the plate is gone',overlapsAny(createState(0,-.1,-2.5),[td.closedBox])&&rt.world.has(td.closedBox)&&!rt.world.has(td.openBox));}
{const {rt}=tdRig({state:'open'}),td=rt.trapdoors[0];
 ok('data: state:"open" starts open',td.open&&rt.world.has(td.openBox)&&!rt.world.has(td.closedBox));
 const t=createState(0,0,-1.2);run(t,rt,{},2);const a=rt.interact(t,0);
 ok('closing succeeds when nobody is inside the slab volume',a.ok&&!td.open&&rt.world.has(td.closedBox));
 const f=createState(0,3,-2.5);f.ground=false;rt.setOpen(td,false);run(f,rt,{},40);ok('closed: a falling player lands on it',f.ground&&near(f.y,0),`y=${f.y}`);}
{const {rt}=tdRig(),td=rt.trapdoors[0],s=createState(0,0,-1.5);
 const a=rt.interact(s,0),b=rt.interact(s,0);
 ok('repeat protection: a second press inside the cooldown is rejected',a.ok&&!b.ok&&b.reason==='cooldown'&&td.open===true);
 for(let i=0;i<TRAPDOOR_COOLDOWN-1;i++)rt.tick();ok('still locked one tick before the cooldown ends',rt.interact(s,0).reason==='cooldown');
 rt.tick();const c=rt.interact(s,0);ok('after the cooldown it toggles back (close)',c.ok&&c.open===false&&td.open===false);}
{const {rt}=tdRig(),td=rt.trapdoors[0];rt.setOpen(td,true);for(let i=0;i<10;i++)rt.tick();
 const inside=createState(0,-.1,-2.5);const r=rt.interact(inside,0);
 ok('closing is refused while the player is inside the slab volume',!r.ok&&r.reason==='blocked'&&td.open);
 const p=rt.prompt(inside,0);ok('HUD prompt reports the blocked action',p&&p.action==='close'&&p.blocked===true);
 const near1=createState(0,0,-1.2);const p2=rt.prompt(near1,0);ok('HUD prompt: nearby open trapdoor offers "close"',p2&&p2.action==='close'&&!p2.blocked);
 rt.setOpen(td,false);for(let i=0;i<10;i++)rt.tick();const p3=rt.prompt(near1,0);ok('HUD prompt flips to "open" once closed',p3&&p3.action==='open');}
{const {rt}=tdRig();const far=createState(0,0,TRAPDOOR_REACH+4);
 ok('reach: a trapdoor beyond reach cannot be toggled',rt.interact(far,0).reason==='none'&&rt.prompt(far,0)===null);
 const behind=createState(0,0,-5);ok('facing (no pitch): behind is not targeted; turning targets it',rt.interact(behind,0).reason==='none'&&rt.prompt(behind,Math.PI)!==null);
 const lk=tdRig({enabled:false}).rt,s=createState(0,0,-1.5);ok('enabled:false trapdoor is locked',lk.interact(s,0).reason==='locked'&&lk.prompt(s,0)===null&&!lk.trapdoors[0].open);
 const rt2=tdRig().rt;rt2.setOpen(rt2.trapdoors[0],true);rt2.reset();ok('reset restores the initial state',!rt2.trapdoors[0].open&&rt2.world.has(rt2.trapdoors[0].closedBox)&&!rt2.world.has(rt2.trapdoors[0].openBox)&&rt2.trapdoors[0].cooldown===0);
 const seen=[];const rt3=tdRig().rt;rt3.onTrapdoor=t=>seen.push(t.id+':'+t.open);rt3.interact(createState(0,0,-1.5),0);ok('onTrapdoor callback is how the renderer learns about changes',seen.join()==='td:true');
 const lp=ladderPanelBox({x:0,y:6,z:-1.5,w:1,d:1,th:6,facing:'S'});ok('ladder visual: 3/16 panel on the wall side of the cell',near(lp.cz,-1.5-.5+3/32)&&near(lp.sy,6)&&near(lp.cy,3));}
{const rig3=rig({platforms:[{id:'p1',x:0,y:0,z:0,width:4,depth:4,height:1}],interactives:[0,1,2].map(i=>({kind:'trapdoor',id:'r'+i,x:0,y:0,z:-2.5-i,hinge:'N',state:i===0?'closed':'open'}))},AWAY).rt;
 const s=createState(0,0,-1.5),a=aimAt(s,0,-.09,-3.5);
 ok('ray targeting: the crosshair picks the trapdoor it points at',rig3.prompt(s,a.yaw,a.pitch).td.id==='r1');
 ok('ray targeting: looking away, up, or too far finds nothing',rig3.prompt(s,a.yaw+1.2,a.pitch)===null&&rig3.prompt(s,a.yaw,.6)===null&&(()=>{const far=createState(0,0,4),b=aimAt(far,0,-.09,-2.5);return rig3.prompt(far,b.yaw,b.pitch)===null})());
 const t=createState(0,0,-2.5);run(t,rig3,{},3);const b=aimAt(t,0,-.09,-3.5);
 ok('ray targeting: standing on one trapdoor and aiming at the next toggles the next',(()=>{const r=rig3.interact(t,b.yaw,b.pitch);return r.ok&&r.td.id==='r1'&&rig3.trapdoors[0].open===false})());}

// ══════════════ runtime parity: trapdoors open/close mid-run ══════════════
{const {rt}=tdRig(),td=rt.trapdoors[0];
 const a=createState(0,0,-1.5),b=createState(0,0,-1.5),hand=createState(0,0,-1.5);
 let oracle=rt.world.solids().slice(),bad=null,seed=11;
 const R=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 for(let i=0;i<600&&!bad;i++){
  if(i===30||i===150||i===330||i===480){rt.interact(hand,0);oracle=rt.world.solids().slice()}
  const inp={...IDLE,f:R()<.8,b:R()<.1,jump:R()<.25,sprintKey:R()<.4,yaw:(R()*2-1)*.5};
  const ea=tick(a,inp,oracle,PROFILE,rt.env),eb=tick(b,inp,rt.world,PROFILE,rt.env);
  for(const k of['x','y','z','vx','vy','vz','fallDistance','jcd'])if(!bad&&!Object.is(a[k],b[k]))bad=`tick ${i}: ${k} array=${a[k]} box=${b[k]}`;
  for(const k of['ground','sprint','pose'])if(!bad&&a[k]!==b[k])bad=`tick ${i}: ${k} array=${a[k]} box=${b[k]}`;
  if(!bad&&(a.on&&a.on.id)!==(b.on&&b.on.id))bad=`tick ${i}: on array=${a.on&&a.on.id} box=${b.on&&b.on.id}`;
  for(const k of['jumped','landed','bounced','fell'])if(!bad&&ea[k]!==eb[k])bad=`tick ${i}: ${k} array=${ea[k]} box=${eb[k]}`;
  if(!bad&&!Object.is(ea.landSpeed,eb.landSpeed))bad=`tick ${i}: landSpeed array=${ea.landSpeed} box=${eb.landSpeed}`;
  rt.tick();
 }
 ok('trapdoor open/close mid-run: BoxWorld run equals array run for 600 ticks',!bad,bad||'');
 ok('trapdoor open/close mid-run: the four interactions really swapped the collider',!td.open);
}

// ══════════════ integration: the Mechanics Lab dev course ══════════════
{const lab=DEV_COURSES[0],c=buildCourse(lab),P=id=>c.solids.find(p=>p.id===id);
 ok('lab: valid playable course, valid alongside the 13 campaign courses',validateCourse(lab,{playable:true}).length===0&&validateCourseSet([...COURSES,...DEV_COURSES]).length===0&&!COURSES.some(x=>x.id===lab.id));
 const tds=c.interactives.filter(i=>i.kind==='trapdoor');
 ok('lab: ceiling, ladder, five standard trapdoors, a checkpoint and the finish are present',c.solids.some(p=>p.kind==='ceiling')&&c.volumes.some(v=>v.kind==='ladder')&&tds.length===5&&tds.every(t=>near(t.w,1)&&near(t.d,1)&&near(t.th,.1875))&&c.checkpoints.length===1&&c.finish.id==='wj-landing');
 ok('lab: the retired wall-jump surface is now an inert plain wall',c.solids.filter(p=>p.wallJump).length===0&&MECHANIC_STATUS['wall-jump']==='removed'&&c.solids.some(p=>p.surface==='wall-jump'));
 // station 2: trapdoor bridge
 {const rt=createRuntime(c);let landed=false;
  for(let a=0;a<30&&!landed;a++){const q=createState(0,0,-14.4);q.ground=true;q.on=P('headhitter.2');let j=false;for(let t=0;t<70;t++){const go=!j&&q.z<=-16.6-a*.01;tick(q,{...IDLE,f:true,sprintKey:true,jump:go,yaw:0},rt.world,PROFILE,rt.env);if(go)j=true;if(q.ground&&q.on&&q.on.id==='trapdoor.1')landed=true;if(q.y<-5)break}}
  ok('lab/trapdoor: while open the 5-block hole cannot be crossed from the runway',!landed);
  const p=createState(0,0,-16);p.ground=true;p.on=P('headhitter.2');let closed=0,reached=null;
  for(const td of rt.trapdoors){const a=aimAt(p,td.x,td.y-.09,td.z),r=rt.interact(p,a.yaw,a.pitch);if(r.ok&&r.td===td)closed++;
   for(let i=0;i<60&&p.z>td.z+.15;i++){tick(p,{...IDLE,f:true,sneak:true,yaw:0},rt.world,PROFILE,rt.env);rt.tick()}
   for(let i=0;i<8;i++){tick(p,{...IDLE,yaw:0},rt.world,PROFILE,rt.env);rt.tick()}}
  for(let i=0;i<120&&!reached;i++){tick(p,{...IDLE,f:true,sneak:true,yaw:0},rt.world,PROFILE,rt.env);rt.tick();if(p.ground&&p.on&&p.on.id==='trapdoor.1')reached=true}
  ok('lab/trapdoor: close each one, step on, repeat, then cross',closed===5&&reached===true&&rt.trapdoors.every(t=>!t.open),`closed ${closed}/5, crossed=${reached}`);}
 // station 3: ladder
 {const rt=createRuntime(c),s=createState(0,0,-26);s.ground=true;s.on=P('ladder-base');
  for(let i=0;i<200&&!(s.ground&&s.on&&s.on.id==='ladder-top');i++)tick(s,{...IDLE,f:true,yaw:0},rt.world,PROFILE,rt.env);
  ok('lab/ladder: from the base, hold forward to climb 8 blocks onto the top checkpoint',s.ground&&s.on&&s.on.id==='ladder-top'&&near(s.y,8),`on=${s.on&&s.on.id} y=${s.y.toFixed(2)}`);}
 // station 4: sprint jump, no wall jump
 {const rt=createRuntime(c),run_=P('wj-runway'),land=P('wj-landing');
  ok('lab/wall: the wall is plain, the runway is 10 wide, the gap is 3 blocks, and the landing is +1',
    run_.w>=10&&near(land.y-run_.y,1)&&near((run_.z-run_.d/2)-(land.z+land.d/2),3));
  let got=false;for(let a=0;a<40&&!got;a++){const q=createState(0,8.01,-39);let j=false;
   for(let t=0;t<140;t++){const go=!j&&q.z<=-48.2+a*.01;tick(q,{...IDLE,f:true,sprintKey:true,jump:go,yaw:0},rt.world,PROFILE,rt.env);if(go)j=true;if(q.ground&&q.on&&q.on.id==='wj-landing'){got=true;break}if(q.y<4)break}}
  ok('lab/wall: a normal sprint jump clears the 3-block gap onto the +1 landing (no second press)',got);}
}

// ══════════════ course data validation ══════════════
{const bad=(l,sec,re)=>ok(`validation: ${l}`,validateCourse({...base,sections:[{id:'a',steps:[{gap:2,width:2,role:'finish'}],...sec}]},{playable:true}).some(m=>re.test(m)));
 bad('ladder without facing',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,height:3}]},/facing/);
 bad('ladder without height',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,facing:'S'}]},/height/);
 bad('trapdoor without hinge',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,width:1,depth:1}]},/hinge/);
 bad('trapdoor with a bad state',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,width:1,depth:1,hinge:'N',state:'ajar'}]},/state/);
 bad('trapdoor with a bad half',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,width:1,depth:1,hinge:'N',half:'side'}]},/half/);
 bad('trapdoor without id',{interactives:[{kind:'trapdoor',x:0,y:0,z:0,width:1,depth:1,hinge:'N'}]},/id/);
 bad('non-boolean enabled',{volumes:[{kind:'ladder',x:0,y:3,z:0,width:1,depth:1,height:3,facing:'S',enabled:'no'}]},/enabled/);
 bad('sign without lines',{decor:[{kind:'sign',x:0,y:3,z:0,width:2,height:1,facing:'S'}]},/lines/);
 bad('arrow with identical endpoints',{decor:[{kind:'arrow',from:{x:0,y:0,z:0},to:{x:0,y:0,z:0}}]},/differ/);
 bad('trapdoor with a non-positive thickness',{interactives:[{kind:'trapdoor',id:'t',x:0,y:0,z:0,hinge:'N',thickness:0}]},/thickness/);
 ok('valid decor (sign + arrow) compiles to non-solid decor records',(()=>{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:2,role:'finish'}],decor:[{kind:'sign',x:0,y:3,z:0,width:2,height:1,facing:'S',lines:['hi']},{kind:'arrow',from:{x:0,y:1,z:0},to:{x:1,y:2,z:0}}]}]});return c.decor.length===2&&c.solids.length===2})());}

import * as mechanics from '../src/mechanics.js';
for(const [mode,buttons] of [[undefined,[0,2]],['both',[0,2]],['left',[0]],['right',[2]],['off',[]]]){
 ok('mouse interaction '+mode,[0,1,2,3].every(i=>mechanics.mouseInteracts?.(mode,i)===buttons.includes(i)));
}
// Exercise the live input handler with pointer lock and a Trials-style device list.
import {readFileSync} from 'node:fs';
{
 const page=readFileSync(new URL('../src/input.js',import.meta.url),'utf8');
 const handler=page.slice(page.indexOf("addEventListener('mousedown'"),page.indexOf("addEventListener('mouseup'"));
 let uses=0,clicks=0;
 const R={domElement:{}},G={started:true},S={};
 const listen=new Function('R','G','S','document','rt','builder','mouseInteracts','useDevice','addEventListener',handler);
 let press;
 listen(R,G,S,{pointerLockElement:R.domElement},{devices:[{}],trapdoors:[]},{click(){clicks++}},
  mechanics.mouseInteracts,()=>++uses<=2,(_,fn)=>{press=button=>fn({button,preventDefault(){}})});
 press(0);press(2);
 ok('both mouse buttons reach Trials devices before building',uses===2&&clicks===0);
 press(2);
 ok('untargeted right click still builds',uses===3&&clicks===1);
 S.mouseUse='off';press(0);
 ok('disabled mouse interaction leaves wool controls alone',uses===3&&clicks===2);
}
console.log(`\n${pass} passed, ${fail} failed (mechanics tests)`);
process.exit(fail?1:0);
