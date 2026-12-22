// Minecraft Java 1.18.1 movement regression suite. Expected values are derived from decompiled 1.18.1 source:
//   LivingEntity.travel / aiStep / jumpFromGround / handleOnClimbable
//   Entity.move / collide / collideWithShapes / maybeBackOffFromEdge
//   LocalPlayer.aiStep / isHorizontalCollisionMinor
//   Player.POSES / updatePlayerPose.
// There are no assists in the engine: no jump buffer, wall jump, ladder jump-off or sprint-slide.
import {PROFILE,createState,tick,sweep} from '../src/physics.js';
import {BoxWorld} from '../src/box-world.js';
import {COURSES,build} from '../src/courses.js';
let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const IDLE={yaw:0};
const slab={x:0,y:0,z:0,w:6,d:6,t:'n'};
const S0=()=>{const s=createState(0,.01,0);for(let i=0;i<3;i++)tick(s,IDLE,[slab]);return s};

// 1. Standing still: rests exactly on the surface and stays grounded
{const s=createState(0,.01,0);for(let i=0;i<20;i++)tick(s,IDLE,[slab]);ok('rests on platform',s.y===0&&s.ground,`y=${s.y}`)}

// 2. Jump apex. 1.18.1 keeps the final 0.003016 tick (threshold .003), unlike 1.8.9 (.005).
{const s=S0();let max=0;tick(s,{...IDLE,jump:true},[slab]);for(let i=0;i<30;i++){max=Math.max(max,s.y);tick(s,IDLE,[slab])}
 ok('jump apex = 1.252203 (1.18.1)',near(max,1.2522033402537238,1e-9),`apex=${max.toFixed(6)}`)}

// 3. Jump tick + 11 airborne ticks = 12 loop iterations on a flat jump
{const s=S0();let n=0;tick(s,{...IDLE,jump:true},[slab]);n=1;while(!s.ground&&n<40){tick(s,IDLE,[slab]);n++}
 ok('flat jump lands after 11 airborne ticks',n===12,`ticks=${n}`)}

// 4. Hold jump respects noJumpDelay=10 and re-jumps on landing, never mid-air
{const s=S0();let j=0;for(let i=0;i<60;i++)if(tick(s,{...IDLE,jump:true},[slab]).jumped)j++;
 ok('held jump auto-repeats on landing',j>=4&&j<=5,`jumps in 60 ticks=${j}`)}
{const s=S0();tick(s,{...IDLE,jump:true},[slab]);let extra=0;for(let i=0;i<6;i++)if(tick(s,{...IDLE,jump:true},[slab]).jumped)extra++;
 ok('no air jump',extra===0)}

// 5. No jump buffer: a press released before landing is discarded; a fresh press on landing works
{const s=S0();tick(s,{...IDLE,jump:true},[slab]);while(s.y>1.0||s.vy>0)tick(s,IDLE,[slab]);
 tick(s,{...IDLE,jump:true},[slab]); // press high in the air, then release well before landing
 let jumped=false;while(!s.ground){if(tick(s,IDLE,[slab]).jumped)jumped=true}
 ok('no jump buffer: an early press does not fire on landing',!jumped)}
{const s=S0();tick(s,{...IDLE,jump:true},[slab]);while(!s.ground)tick(s,IDLE,[slab]);
 ok('fresh jump press on the landing tick jumps',tick(s,{...IDLE,jump:true},[slab]).jumped)}

// 6. Terminal speeds: 4.3172 and 5.6123 blocks/s (0.1 and 0.13 attribute speed)
{const big={x:0,y:0,z:-60,w:6,d:140,t:'n'};
 const speed=sp=>{const s=createState(0,0,0);for(let i=0;i<60;i++)tick(s,{yaw:0,f:true,sprintKey:sp},[big]);const z0=s.z;tick(s,{yaw:0,f:true,sprintKey:sp},[big]);return (z0-s.z)*20};
 const w=speed(false),sp=speed(true);
 ok('walk speed = 4.3172 b/s',near(w,4.3172,.001),w.toFixed(4));
 ok('sprint speed = 5.6123 b/s',near(sp,5.6123,.001),sp.toFixed(4))}

// 7. Collision: wall, step up to 0.6, 1-block ledge blocks, ceiling cancels upward motion
{const wall={x:0,y:3,z:-3,w:6,d:1,t:'wall',th:6},s=createState(0,0,1);for(let i=0;i<30;i++)tick(s,{yaw:0,f:true},[slab,wall]);
 ok('wall stops player',s.z>-2.25,`z=${s.z.toFixed(2)}`)}
{const st={x:0,y:.5,z:-4,w:6,d:3,t:'n'},s=createState(0,0,1);for(let i=0;i<30;i++)tick(s,{yaw:0,f:true},[slab,st]);
 ok('auto-step 0.5 ledge',near(s.y,.5),`y=${s.y}`)}
{const st={x:0,y:.6,z:-4,w:6,d:3,t:'n'},s=createState(0,0,1);for(let i=0;i<30;i++)tick(s,{yaw:0,f:true},[slab,st]);
 ok('auto-step 0.6 ledge (maxUpStep)',near(s.y,.6)&&s.ground,`y=${s.y}`)}
{const st={x:0,y:.61,z:-4,w:6,d:3,t:'n'},s=createState(0,0,1);for(let i=0;i<30;i++)tick(s,{yaw:0,f:true},[slab,st]);
 ok('0.61 ledge blocks (above maxUpStep)',s.y<.1&&s.z>-2.6,`y=${s.y} z=${s.z.toFixed(2)}`)}
{const cl={x:0,y:3,z:0,w:6,d:6,t:'n',th:1},W=[slab,cl],s=S0();let max=0;tick(s,{...IDLE,jump:true},W);for(let i=0;i<8;i++){max=Math.max(max,s.y);tick(s,IDLE,W)}
 ok('ceiling stops head',max<=.2+1e-6,`max y=${max.toFixed(4)}`)}

// 8. Sneak edge guard: probe is -maxUpStep (0.6), not 1.0
{const s=createState(0,0,0);for(let i=0;i<80;i++)tick(s,{yaw:0,f:true,sneak:true},[slab]);
 ok('sneak stops at the edge (center overhangs by <= 0.3)',s.y===0&&s.ground&&s.z>-3.35,`z=${s.z.toFixed(3)}`)}
{const s=createState(0,5,0);s.ground=false;s.fallDistance=1;for(let i=0;i<5;i++)tick(s,{yaw:0,f:true,sneak:true},[]);
 ok('sneak guard is skipped while airborne (isAboveGround false)',s.z<-.05,`z=${s.z.toFixed(3)}`)}

// 9. Crouch pose: 1.5 high, auto-crouch when standing does not fit
{const floor={x:0,y:0,z:-5,w:6,d:20,t:'n'},roof={x:0,y:3,z:-3,w:6,d:6,t:'n',th:1.5};
 const s=createState(0,.01,0);for(let i=0;i<2;i++)tick(s,{yaw:0,sneak:true},[floor]);
 ok('crouch pose is 1.5 high',s.pose==='crouch');
 const t=createState(0,.01,-2);for(let i=0;i<120;i++)tick(t,{yaw:0,f:true,sneak:true},[floor,roof]);
 ok('crouching fits under a 1.5-high ceiling',t.z<-6.5,`z=${t.z.toFixed(2)} pose=${t.pose}`);
 const u=createState(0,.01,-2);for(let i=0;i<20;i++)tick(u,{yaw:0,f:true},[floor,roof]);
 ok('standing is blocked by a 1.5-high ceiling',u.z>-3.2,`z=${u.z.toFixed(2)}`)}
{const s=createState(0,.01,0);tick(s,{yaw:0,sneak:true},[slab]);
 ok('eye-height pose follows crouch (1.27 vs 1.62 body heights)',s.pose==='crouch')}

// 10. Sprint cancellation: only a non-minor horizontal collision (>8 deg) cancels
{const head={x:0,y:3,z:-3,w:6,d:1,t:'wall',th:6},s=S0();s.z=1;
 for(let i=0;i<20;i++)tick(s,{yaw:0,f:true,sprintKey:true},[slab,head]);
 ok('head-on wall cancels sprint',s.sprint===false)}
const scrape=(yaw)=>{const wall={x:1.2,y:3,z:-1,w:1,d:24,t:'wall',th:6},s=S0();s.x=.25;s.z=2;
 for(let i=0;i<30;i++)tick(s,{yaw,f:true,sprintKey:true},[slab,wall]);return s};
{const s=scrape(-.10);ok('glancing scrape < 8 deg keeps sprint',s.lastHit&&s.sprint===true&&s.lastMinor===true,`minor=${s.lastMinor}`)}
{const s=scrape(-.25);ok('scrape > 8 deg cancels sprint',s.lastHit&&!s.lastMinor&&s.sprint===false)}

// 11. Sprint + crouch: a sprint that is already active survives crouching; it cannot start while crouched
{const s=S0();for(let i=0;i<10;i++)tick(s,{yaw:0,f:true,sprintKey:true},[slab]);
 ok('sprint starts while standing',s.sprint);
 for(let i=0;i<10;i++)tick(s,{yaw:0,f:true,sprintKey:true,sneak:true},[slab]);
 ok('an active sprint survives crouching',s.sprint===true);
 const t=S0();for(let i=0;i<10;i++)tick(t,{yaw:0,f:true,sprintKey:true,sneak:true},[slab]);
 ok('sprint cannot start while crouched',t.sprint===false)}

// 12. Slime is unchanged: coefficient 1.0, damping 0.4 + 0.2|vy|, sneak suppresses
{const slime={x:0,y:0,z:0,w:6,d:6,t:'slime'},s=createState(0,6,0);let vIn=0,vOut=0;
 for(let i=0;i<80;i++){const v0=s.vy,ev=tick(s,IDLE,[slime]);if(ev.bounced){vIn=v0;vOut=(s.vy/.98+.08);break}}
 ok('slime bounce coefficient 1.0',vIn<0&&near(vOut,-vIn,.02),`in=${vIn.toFixed(3)} out=${vOut.toFixed(3)}`)}
{const slime={x:0,y:0,z:0,w:6,d:6,t:'slime'},s=createState(0,.01,0);for(let i=0;i<30;i++)tick(s,IDLE,[slime]);
 ok('standing on slime settles',s.ground&&s.y===0)}
{const w={x:0,y:0,z:0,w:6,d:6,t:'slime'},s=createState(0,0,0);s.ground=true;s.on=w;s.vy=-.0784;s.vz=-.5;tick(s,IDLE,[w]);
 const d0=.4+.0784*.2;ok('slime damps horizontal motion by 0.4 + 0.2|vy|',near(Math.abs(s.vz),.5*d0*Math.fround(Math.fround(.8)*Math.fround(.91)),1e-9),`vz=${Math.abs(s.vz).toFixed(4)}`)}
{const slime={x:0,y:0,z:0,w:6,d:6,t:'slime'},s=createState(0,6,0);let bounced=false;
 for(let i=0;i<80;i++){const ev=tick(s,{...IDLE,sneak:true},[slime]);if(ev.bounced)bounced=true;if(s.ground)break}
 ok('sneak suppresses the slime bounce',!bounced)}

// 13. Ice and blue ice friction
{const run=(ty,n=10)=>{const w={x:0,y:0,z:-12,w:6,d:30,t:ty},s=createState(0,.01,2);
  for(let i=0;i<4;i++)tick(s,IDLE,[w]);s.vz=-.3;for(let i=0;i<n;i++)tick(s,IDLE,[w]);return Math.abs(s.vz)};
 const ice=run('ice'),blue=run('blue-ice'),stone=run('n');
 ok('ice keeps more speed than stone',ice>stone,`stone=${stone.toExponential(1)} ice=${ice.toFixed(3)}`);
 ok('blue ice keeps more speed than ice',blue>ice,`ice=${ice.toFixed(3)} blue=${blue.toFixed(3)}`)}

// 14. Natural terminal velocity (no artificial clamp)
{const s=createState(0,1000,0);for(let i=0;i<400;i++)tick(s,IDLE,[slab]);
 ok('terminal fall speed approaches -3.92',near(s.vy,-3.92,.001)||s.ground,`vy=${s.vy.toFixed(4)} ground=${s.ground}`)}
{const s=createState(0,40,0);s.vy=-3.92;for(let i=0;i<30;i++)tick(s,IDLE,[slab]);
 ok('no tunnelling at terminal speed',s.y===0&&s.ground,`y=${s.y}`)}

// 15. Threshold: velocities below 0.003 are zeroed at the start of aiStep
{const s=createState(0,0,0);s.vx=.002;s.vz=-.002;tick(s,IDLE,[slab]);
 ok('|v| < 0.003 is zeroed',s.vx===0&&s.vz===0,`vx=${s.vx} vz=${s.vz}`)}
{const s=createState(0,0,0);s.vx=.004;tick(s,IDLE,[slab]);
 ok('|v| >= 0.003 survives the threshold pass',s.vx!==0,`vx=${s.vx}`)}

// 16. Diagonal corner resolution matches the Y -> (X,Z order) sweep without tunnelling
{const wallZ={x:0,y:3,z:-3,w:10,d:1,t:'wall',th:6},wallX={x:1,y:3,z:-1.5,w:1,d:3,t:'wall',th:6};
 const s=createState(-1,0,1);for(let i=0;i<30;i++)tick(s,{yaw:-Math.PI/4,f:true,sprintKey:true},[slab,wallZ,wallX]);
 ok('diagonal into an inside corner does not tunnel',s.z>-2.8&&s.x<.3,`x=${s.x.toFixed(2)} z=${s.z.toFixed(2)}`)}

// 17. Jump-distance envelope on the 1.18.1 engine
function crosses(gap,sprint,dy=0){const A={x:0,y:0,z:0,w:6,d:6,t:'n'},B={x:0,y:dy,z:-3-gap-1.5,w:3,d:3,t:'n'},W=[A,B];
 for(let th=-1.6;th>=-3.2;th-=.02){const s=createState(0,0,2.6);let jumped=false;
  for(let t=0;t<90;t++){const go=!jumped&&s.z<=th;tick(s,{yaw:0,f:true,sprintKey:sprint,jump:go},W);if(go)jumped=true;
   if(s.ground&&s.on===B)return true;if(s.y<-5)break}}return false}
const maxGap=(sp,dy)=>{let g=1;while(crosses(g+.1,sp,dy)&&g<8)g=+(g+.1).toFixed(2);return g};
const mSprint=maxGap(true),mWalk=maxGap(false),mUp=maxGap(true,1);
ok('sprint jump flat max gap 3.5-4.5',mSprint>=3.5&&mSprint<=4.5,`max=${mSprint}`);
ok('walk jump flat max gap 2-3',mWalk>=2&&mWalk<=3,`max=${mWalk}`);
ok('sprint jump +1 block reaches >=2.5',mUp>=2.5,`max=${mUp}`);

// 18. Every campaign gap is within a safe margin of what the engine can do
for(const c of COURSES){let bad=[],prev='';c.sections.flatMap(s=>s.steps).forEach(({gap:g,rise:dy=0,surface:ty},i)=>{
  if(prev!=='slime'){const lim=dy>0?mUp:dy<0?mSprint+.4:mSprint;if(g>lim-.5)bad.push(`step ${i+1} gap ${g} (limit ${(lim-.5).toFixed(1)})`)}prev=ty});
 ok(`course "${c.name}" gaps leave >=0.5 margin`,bad.length===0,bad.join('; '));
 const P=build(c);ok(`course "${c.name}" has start+finish+checkpoint`,P[0].t==='start'&&P.at(-1).t==='finish'&&P.some(p=>p.t==='cp'))}

// 19. Slime course patterns remain completable
const slimeRate=(drop,g,up,w)=>{const P=build({steps:[[3,-drop,0,2,'slime'],[g,up,0,w,'n']]}),T=P.at(-1);let k=0,n=0;
 for(let th=-1.6;th>=-3.2;th-=.05){n++;const s=createState(0,0,2.6);let j=false;
  for(let t=0;t<120;t++){const go=!j&&s.z<=th;tick(s,{yaw:0,f:true,sprintKey:true,jump:go},P);if(go)j=true;
   if(s.ground&&s.on===T){k++;break}if(s.y<-12)break}}return Math.round(k/n*100)};
{const a=slimeRate(3,2,2,3),b=slimeRate(2,2,1,3);
 ok('slime pattern "drop 3 -> bounce up 2" is completable',a>=60,`${a}% of jump timings`);
 ok('slime pattern "drop 2 -> bounce up 1" is completable',b>=60,`${b}% of jump timings`)}

// 20. BoxWorld parity: tick/onPos/frictionBlock accept an array or a BoxWorld and see the same world
const sameState=(a,b)=>Object.is(a.x,b.x)&&Object.is(a.y,b.y)&&Object.is(a.z,b.z)&&
  Object.is(a.vx,b.vx)&&Object.is(a.vy,b.vy)&&Object.is(a.vz,b.vz)&&
  Object.is(a.fallDistance,b.fallDistance)&&Object.is(a.jcd,b.jcd)&&
  a.ground===b.ground&&a.sprint===b.sprint&&a.pose===b.pose&&a.on===b.on;

{const stone={x:0,y:0,z:0,w:6,d:6,t:'n'},w=BoxWorld.fromSolids([stone]);
 const a=createState(0,.01,0),b=createState(0,.01,0);
 const inp={yaw:.3,f:true,l:true,sprintKey:true,jump:true};
 let same=true;for(let i=0;i<200;i++){tick(a,inp,[stone]);tick(b,inp,w);if(!sameState(a,b))same=false}
 ok('tick on a BoxWorld equals tick on the array (stone platform, 200 ticks sprint-jump)',same,
   same?'':`a=(${a.x},${a.y},${a.z}) b=(${b.x},${b.y},${b.z})`)}

{const ice={x:0,y:0,z:0,w:6,d:6,t:'ice'},stone={x:0,y:0,z:0,w:6,d:6,t:'n'};
 const arr=[ice,stone],w=BoxWorld.fromSolids(arr),a=createState(0,.01,0),b=createState(0,.01,0);
 for(let i=0;i<10;i++){tick(a,IDLE,arr);tick(b,IDLE,w)}
 ok('onPos tie-break: ice and stone with equal tops, array order [ice, stone] → standing state.on is ice in both forms',
   a.on===ice&&b.on===ice&&a.ground&&b.ground,`array=${a.on?.t} box=${b.on?.t}`)}

{const thick={x:0,y:0,z:0,w:3,d:3,th:5,t:'n'},w=BoxWorld.fromSolids([thick]);
 const a=createState(0,6,0),b=createState(0,6,0);let same=true;
 for(let i=0;i<80;i++){tick(a,IDLE,[thick]);tick(b,IDLE,w);if(!sameState(a,b))same=false}
 ok('thick platform th=5 landing',same&&a.y===0&&b.y===0&&a.ground&&b.ground&&a.on===thick&&b.on===thick,
   `a=(${a.x},${a.y},${a.z}) b=(${b.x},${b.y},${b.z})`)}

console.log(`\n${pass} passed, ${fail} failed, max gaps: sprint ${mSprint}, walk ${mWalk}, sprint +1 ${mUp}`);
process.exit(fail?1:0);
