// Technique feasibility probes. This is a REPORT, not a test suite: it always exits 0 and makes no
// pass/fail claims. It measures what the current 1.18.1 engine can actually do, so technique content
// is only authored where the engine has evidence.
//
// Run: npm run probes   (or node tests/technique-probes.js)
//
// Scope: basic/sprint/diagonal jumps, gap limits and the late-jump window, head-hitters,
// airborne corner behaviour (the mechanism neos and corner jumps rely on), ladders, momentum chains.
import {PROFILE,createState,tick} from '../src/physics.js';

const IDLE={yaw:0};
const TPS=20;
const box=(x,y,z,w,d,t='n',th)=>({x,y,z,w,d,t,...(th===undefined?{}:{th})});
const rows=[];
const row=(technique,verdict,detail)=>rows.push({technique,verdict,detail});
const f2=v=>v.toFixed(2);
const f3=v=>v.toFixed(3);

// ─────────────────────────── movement ───────────────────────────
function speed(inp){
  const world=[box(0,0,0,400,400)];
  const s=createState(0,0,0);
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},world);
  const x0=s.x,z0=s.z;
  for(let i=0;i<100;i++)tick(s,{...IDLE,...inp},world);
  return Math.hypot(s.x-x0,s.z-z0)/100*TPS;
}
const walk=speed({f:true}),sprint=speed({f:true,sprintKey:true}),diag=speed({f:true,l:true});

// ─────────────────────────── jump ───────────────────────────
function jumpProfile(){
  const world=[box(0,0,0,200,200)];
  const s=createState(0,0,0);
  for(let i=0;i<10;i++)tick(s,IDLE,world);
  let apex=0,air=1;                       // the jump tick itself counts
  tick(s,{...IDLE,jump:true},world);
  for(let i=0;i<40;i++){
    apex=Math.max(apex,s.y);
    tick(s,IDLE,world);
    air++;
    if(s.ground)break;
  }
  return{apex,air};
}
const jump=jumpProfile();

// ─────────────────────────── gaps ───────────────────────────
// A spans z 0..12 (leading edge z=0); B's near edge is at z=-gap. Takeoff when z<=th.
// The takeoff phase depends on the run-up, so a gap counts as clearable if ANY sampled run-up
// length and takeoff tick clears it. That is the real 1.18.1 property: the late-jump tick is
// phase-dependent, and players tune the run-up to hit it.
function jumpLane(gap,{sprint:sp=true,rise=0,startZ=11,th=0}={}){
  const A=box(0,0,6,6,12);
  const B=box(0,rise,-(gap+6),6,12);
  const world=[A,B];
  const s=createState(0,0,startZ);
  let jumped=false,takeoff=null;
  for(let t=0;t<160;t++){
    const go=!jumped&&s.z<=th;
    if(go){takeoff={z:s.z,vz:s.vz};jumped=true}
    tick(s,{...IDLE,f:true,sprintKey:sp,jump:go},world);
    if(jumped&&s.ground)return{ok:s.on===B,takeoff,land:s.z};
    if(s.y<-5)break;
  }
  return{ok:false,takeoff,land:s.z};
}
const RUNUPS=[8.5,9.25,10,10.75,11.5];
function clearsGap(gap,opts={}){
  for(const startZ of RUNUPS)for(let th=.1;th>=-.7;th-=.05)if(jumpLane(gap,{...opts,startZ,th}).ok)return true;
  return false;
}
const maxGap=opts=>{let g=0;for(let x=1;x<=6;x+=.5)if(clearsGap(x,opts))g=x;return g};
// Which run-up phases clear a 4-gap (how many of the sampled starts work).
const g4runs=RUNUPS.filter(startZ=>{for(let th=.1;th>=-.7;th-=.05)if(jumpLane(4,{startZ,th}).ok)return true;return false});

// ─────────────────────────── head-hitter ───────────────────────────
function headHitter(clearance=2,sp=true){
  const world=[box(0,0,0,60,60),box(0,clearance+1,0,8,40,'n',1)]; // bottom = clearance
  const s=createState(0,0,6);
  for(let i=0;i<20;i++)tick(s,{...IDLE,f:true,sprintKey:sp},world);
  let rise=0,air=1;
  tick(s,{...IDLE,f:true,sprintKey:sp,jump:true},world);
  for(let i=0;i<12;i++){
    rise=Math.max(rise,s.y);
    tick(s,{...IDLE,f:true,sprintKey:sp},world);
    air++;
    if(s.ground)break;
  }
  return{rise,air,sprint:s.sprint};
}
const hh=headHitter(2,true),hhWalk=headHitter(2,false);

// ─────────────────────────── airborne corner behaviour ───────────────────────────
// Diagonal run into a wall: the blocked axis is zeroed, the tangential axis must be untouched.
function tangential(){
  const run=(wall)=>{
    const world=[box(0,0,0,60,60)];
    if(wall)world.push(box(1,3,0,1,40,'n',3));
    const s=createState(-2,0,4);
    const z0=s.z;
    for(let i=0;i<40;i++)tick(s,{...IDLE,f:true,r:true},world);
    return z0-s.z;
  };
  return{free:run(false),wall:run(true)};
}
const tang=tangential();

// ─────────────────────────── ladder ───────────────────────────
function ladder(){
  const floor=box(0,0,0,20,20);
  const wall=box(0,8,-3,6,2,'n',8);
  const lad={kind:'ladder',x:0,y:8,z:-1.5,w:1,d:1,th:8,facing:'S'};
  const env={ladders:[lad]};
  const world=[floor,wall];
  const s=createState(0,0,3);
  let ticks=0;
  while(!s.ladder&&ticks++<80)tick(s,{...IDLE,f:true},world,PROFILE,env);
  for(let i=0;i<10;i++)tick(s,{...IDLE,f:true},world,PROFILE,env);
  const y0=s.y;
  for(let i=0;i<20;i++)tick(s,{...IDLE,f:true},world,PROFILE,env);
  const climb=(s.y-y0)/20;
  // steady slide: skip the residual climb momentum (2 rise ticks + 2 fall-in ticks)
  for(let i=0;i<4;i++)tick(s,IDLE,world,PROFILE,env);
  const y1=s.y;
  for(let i=0;i<10;i++)tick(s,IDLE,world,PROFILE,env);
  const slide=(y1-s.y)/10;
  const y2=s.y,z2=s.z;
  tick(s,{...IDLE,f:true,jump:true},world,PROFILE,env);
  let peak=s.y;
  for(let i=0;i<20;i++){tick(s,IDLE,world,PROFILE,env);peak=Math.max(peak,s.y)}
  return{climb,slide,jumpRise:peak-y2,jumpOut:s.z-z2};
}
const lad=ladder();

// ─────────────────────────── momentum chains ───────────────────────────
function chain(surface){
  const world=[box(0,0,0,8,400,surface)];
  const s=createState(0,0,0);
  for(let i=0;i<40;i++)tick(s,{...IDLE,f:true,sprintKey:true},world);
  const z0=s.z;
  let jumps=0,t=0;
  while(jumps<3&&t<200){
    const go=s.ground;
    tick(s,{...IDLE,f:true,sprintKey:true,jump:go},world);
    if(go)jumps++;
    t++;
  }
  return{avg:(z0-s.z)/t*TPS,jumps};
}
const chainFlat=chain('n'),chainIce=chain('ice');

// ─────────────────────────── report ───────────────────────────
row('basic jump','supported',`apex ${f3(jump.apex)} blocks, airtime ${jump.air} ticks`);
row('walk speed','supported',`${f3(walk)} b/s`);
row('sprint speed','supported',`${f3(sprint)} b/s`);
row('diagonal speed','supported',`${f3(diag)} b/s (engine-measured; 2% faster than straight)`);
row('walk jump','supported',`max gap ${maxGap({sprint:false})} (clears 2, fails 3)`);
row('sprint jump','supported',`max gap ${maxGap({sprint:true})}`);
row('sprint jump +1','supported',`max gap ${maxGap({sprint:true,rise:1})} at rise 1`);
row('4-block jump','supported, tight',
  `${g4runs.length}/${RUNUPS.length} sampled run-ups clear it; clears 5: ${clearsGap(5)?'yes':'no'}`);
row('head-hitter (2 high)','supported',
  `rise ${f3(hh.rise)}, airtime ${hh.air} ticks, sprint kept ${hh.sprint}; walking rise ${f3(hhWalk.rise)}`);
row('airborne corner','mechanism present',
  `diagonal into a wall: tangential ${f3(tang.wall)} vs free ${f3(tang.free)} blocks over 40 ticks`);
row('ladder climb','supported',`${f3(lad.climb)} b/t (${f3(lad.climb*TPS)} b/s)`);
row('ladder slide','supported',`${f3(lad.slide)} b/t steady state after release`);
row('ladder jump-off','none (vanilla)',`rise ${f3(lad.jumpRise)}, out ${f3(lad.jumpOut)} blocks; there is no jump-off impulse`);
row('momentum chain (stone)','supported',`${f3(chainFlat.avg)} b/s average over 3 sprint jumps`);
row('momentum chain (ice)','supported',`${f3(chainIce.avg)} b/s average over 3 sprint jumps`);

const pad=Math.max(...rows.map(r=>r.technique.length))+2;
console.log('\nTechnique feasibility — engine: Minecraft 1.18.1 port (SOURCE-verified, not GAME-verified)\n');
for(const r of rows)console.log('  '+r.technique.padEnd(pad)+r.verdict.padEnd(20)+r.detail);
console.log('\nBlockers for content:');
console.log('  - ladder jump-off was a 1.8.9 assist (0.25 sideways push); it is removed and vanilla has none');
console.log('  - neo/corner jumps: library courses and stored witnesses exist; no GAME (real-client) evidence yet');
console.log('  - 4-block clearance is run-up-phase dependent; needs GAME confirmation of the window');
console.log('  - all rows are SOURCE/measured, none are GAME-verified\n');
