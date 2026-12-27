// Obstacles-mode tests: schema/validation, pure run state, and arithmetic tier checks.
// Run: node tests/obstacles-tests.js   (also part of `npm test`)
import {layout} from '../src/block-grid.js';
import {buildCourse,validateCourse} from '../src/course-builder.js';
import {ALL_COURSES} from '../src/courses.js';
import {TRAINING_COURSES} from '../src/training-courses.js';
import {WARN_AT,createRun,multiplierFor,formatClock,formatTier} from '../src/obstacle-run.js';
import {OBSTACLE_COURSES} from '../src/obstacle-courses.js';

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};

// Small obstacles course on the block grid: default 6x6 start, one 8-block gap, 6x6 finish.
function obsCourse(build,extra={}){
  const L=layout({});L.frame(0,-3,'N',0);build(L);
  return{id:'obs-test',name:'Obstacle Test',difficulty:'Beginner',category:'course',estimate:'1 min',
    medals:[60,40,20],requires:[],mode:'obstacles',par:20,timeLimit:120,
    buildBounds:{x0:-8,x1:8,y0:-4,y1:8,z0:-24,z1:6},
    start:{x:0,y:0,z:0,width:6,depth:6,heading:'N'},
    sections:[
      ...(L.out.statics.length?[{id:'obstacles',order:-1,statics:L.out.statics}]:[]),
      {id:'route',order:0,platforms:L.out.route}
    ],
    ...extra};
}
const valid=obsCourse(L=>L.next({gap:8,l:-3,wl:6,fl:6,role:'finish'}));

ok('valid obstacles course passes',validateCourse(valid,{playable:true}).length===0,validateCourse(valid,{playable:true}).join(' | '));
{const c=obsCourse(L=>L.next({gap:8,l:-3,wl:6,fl:6,role:'finish'}));delete c.buildBounds;
 ok('missing buildBounds → error mentioning buildBounds',validateCourse(c).some(e=>/buildBounds/.test(e)),validateCourse(c).join(' | '));}
{const c=obsCourse(L=>L.next({gap:8,l:-3,wl:6,fl:6,role:'finish'}));c.buildBounds={...c.buildBounds,x0:-6.5};
 ok('non-integer bounds → error',validateCourse(c).some(e=>/buildBounds/.test(e)&&/integer/.test(e)),validateCourse(c).join(' | '));}
{const c=obsCourse(L=>L.next({gap:8,l:-3,wl:6,fl:6,role:'finish'}));c.par=0;
 ok('par <= 0 → error',validateCourse(c).some(e=>/par/.test(e)),validateCourse(c).join(' | '));}
{const c=obsCourse(L=>L,{sections:[{id:'route',order:0,platforms:[
  {id:'finish',x:0,y:0,z:-12,width:3,depth:6,role:'finish'}]}]});
 ok('off-lattice platform (width 3 centred on an integer) → error "edge not on a block boundary"',
   validateCourse(c).some(e=>/edge not on a block boundary/.test(e)),validateCourse(c).join(' | '));}
{const all=[...ALL_COURSES,...TRAINING_COURSES],bad=all.flatMap(c=>validateCourse(c,{playable:true}).map(e=>`${c.id}: ${e}`));
 ok('courses without mode are unaffected (all existing courses validate)',bad.length===0,bad.join(' | '));}

// ── Task 2: pure run state ──
ok('WARN_AT is [60,30]',WARN_AT.join()==='60,30',WARN_AT.join());
{const r=createRun({par:20,timeLimit:120});
 ok('timer does not start until first moving tick',!r.started()&&r.elapsed()===0&&r.remaining()===120);
 r.tick(false);
 ok('idle ticks do not start the timer',!r.started()&&r.elapsed()===0);
 r.tick(true);
 ok('elapsed counts 0.05 per tick',Math.abs(r.elapsed()-.05)<1e-12,r.elapsed());
 for(let i=0;i<3;i++)r.tick(false);
 ok('every tick counts after the start, moving or not',Math.abs(r.elapsed()-.2)<1e-12,r.elapsed());
 r.restart();
 ok('restart resets elapsed and started',!r.started()&&r.elapsed()===0&&r.remaining()===120&&!r.finished()&&!r.expired());}
{const r=createRun({par:20,timeLimit:61}),w=[];
 r.tick(true);
 for(let i=0;i<700;i++){r.tick(false);w.push(...r.takeWarnings());if(r.remaining()<29.9)break}
 ok('warnings fire once at 60 and 30',w.join()==='60,30',w.join());
 const again=[];for(let i=0;i<20;i++){r.tick(false);again.push(...r.takeWarnings())}
 ok('warnings are returned once each',again.length===0,again.join());}
{const r=createRun({par:20,timeLimit:10});for(let i=0;i<200;i++)r.tick(true);
 ok('expired at timeLimit',r.expired()&&r.remaining()===0,r.remaining());}
{const r=createRun({par:20,timeLimit:120});r.tick(true);const t=r.elapsed();r.finishTier();r.tick(true);
 ok('finishTier marks the run finished and stops the clock',r.finished()&&r.elapsed()===t);}
ok("formatClock(101)='1:41', formatClock(-3)='0:00', formatClock(9)='0:09'",
  formatClock(101)==='1:41'&&formatClock(-3)==='0:00'&&formatClock(9)==='0:09',
  `${formatClock(101)}|${formatClock(-3)}|${formatClock(9)}`);
ok("formatTier(5,13,2)='5 (13.00) - 02.00'",formatTier(5,13,2)==='5 (13.00) - 02.00',formatTier(5,13,2));
ok("formatTier(5,18,16.7)='5 (18.00) - 16.70'",formatTier(5,18,16.7)==='5 (18.00) - 16.70',formatTier(5,18,16.7));
ok('multiplierFor(10,13)=1.5, multiplierFor(14,13)=1.0',multiplierFor(10,13)===1.5&&multiplierFor(14,13)===1.0,
  `${multiplierFor(10,13)}|${multiplierFor(14,13)}`);

// ── Task 3: tiers + arithmetic checks (no solver, no physics simulation) ──
const routeOf=def=>buildCourse(def).solids.filter(s=>s.kind==='platform');
const boxOf=s=>[s.x-s.w/2,s.x+s.w/2,s.y-(s.th||1),s.y,s.z-s.d/2,s.z+s.d/2];
// Edge-to-edge horizontal distance. These tiers run on one axis, so max(dx,dz) is the gap.
const gapOf=(a,b)=>{const A=boxOf(a),B=boxOf(b);return Math.max(0,B[0]-A[1],A[0]-B[1],B[4]-A[5],A[4]-B[5])};
// Longest flat sprint-jump gap by whole-block drop, measured with the real physics (human-provided).
const SPRINT_GAP_BY_DROP=[4.0,4.6,4.9,5.4,5.7];
const dropOf=(a,b)=>a.y-b.y;
const sprintGapForDrop=drop=>{const n=Math.ceil(Math.max(0,drop));return n>=SPRINT_GAP_BY_DROP.length?Infinity:SPRINT_GAP_BY_DROP[n]};
// Every gap needs buildBounds at least 2 cells beyond both platform boxes in every direction (above and beside).
const roomFor=(c,a,b)=>{const A=boxOf(a),B=boxOf(b),bb=c.buildBounds;
  return bb.x0<=Math.min(A[0],B[0])-2&&bb.x1>=Math.max(A[1],B[1])+2
    &&bb.z0<=Math.min(A[4],B[4])-2&&bb.z1>=Math.max(A[5],B[5])+2
    &&bb.y0<=Math.min(A[2],B[2])-2&&bb.y1>=Math.max(A[3],B[3])+2};

for(const c of OBSTACLE_COURSES){
  const e=validateCourse(c,{playable:true});
  ok(`${c.id}: validates with zero errors`,e.length===0,e.join(' | '));
  const R=routeOf(c);
  const badGap=R.slice(1).map((p,i)=>[R[i],p]).filter(([a,b])=>gapOf(a,b)<6).map(([a,b])=>`${a.id}>${b.id}=${gapOf(a,b)}`);
  ok(`${c.id}: every route gap is at least 6 blocks`,badGap.length===0,badGap.join(', '));
  const badDrop=R.slice(1).map((p,i)=>[R[i],p]).filter(([a,b])=>dropOf(a,b)>4)
    .map(([a,b])=>`${a.id}>${b.id} drop=${dropOf(a,b)}`);
  ok(`${c.id}: every single drop is at most 4 blocks`,badDrop.length===0,badDrop.join(', '));
  const badReach=R.slice(1).map((p,i)=>[R[i],p]).filter(([a,b])=>gapOf(a,b)<Math.max(6,sprintGapForDrop(dropOf(a,b))+.5))
    .map(([a,b])=>`${a.id}>${b.id} gap=${gapOf(a,b)} drop=${dropOf(a,b)} need=${Math.max(6,sprintGapForDrop(dropOf(a,b))+.5)}`);
  ok(`${c.id}: every route gap clears the drop-aware sprint jump by 0.5 (and is at least 6)`,badReach.length===0,badReach.join(', '));
  const badRoom=R.slice(1).map((p,i)=>[R[i],p]).filter(([a,b])=>!roomFor(c,a,b)).map(([a,b])=>`${a.id}>${b.id}`);
  ok(`${c.id}: buildBounds contains every gap with 2 cells of room above and beside it`,badRoom.length===0,badRoom.join(', '));
  ok(`${c.id}: starts on the default 6x6 and ends on a finish platform`,
    R[0].id==='start'&&R[0].w===6&&R[0].d===6&&R.at(-1).role==='finish');
  ok(`${c.id}: par is at least 8 s and at most 40 s`,c.par>=8&&c.par<=40,String(c.par));
  ok(`${c.id}: medals strictly decrease`,c.medals[0]>c.medals[1]&&c.medals[1]>c.medals[2],c.medals.join(','));
}

ok('seven courses, ids obs-1..obs-7, mode obstacles, category course',
  OBSTACLE_COURSES.length===7&&OBSTACLE_COURSES.map(c=>c.id).join()==='obs-1,obs-2,obs-3,obs-4,obs-5,obs-6,obs-7'
  &&OBSTACLE_COURSES.every(c=>c.mode==='obstacles'&&c.category==='course'));
ok('difficulties run Beginner through Nightmare',
  OBSTACLE_COURSES.map(c=>c.difficulty).join()==='Beginner,Intermediate,Advanced,Expert,Master,Insane,Nightmare');
ok('ids are unique and chain via requires',
  new Set(OBSTACLE_COURSES.map(c=>c.id)).size===7
  &&OBSTACLE_COURSES.every((c,i)=>i===0?c.requires.length===0:c.requires.length===1&&c.requires[0]===OBSTACLE_COURSES[i-1].id));
ok('one checkpoint midway from obs-3 onward',
  OBSTACLE_COURSES.slice(2).every(c=>buildCourse(c).checkpoints.length===1)
  &&OBSTACLE_COURSES.filter(c=>c.id==='obs-1'||c.id==='obs-2').every(c=>buildCourse(c).checkpoints.length===0));

const [bend,weave,climb,lock]=OBSTACLE_COURSES.map(buildCourse);
ok('turn right across the brook',bend.finish.x>8&&routeOf(OBSTACLE_COURSES[0]).length===3);
const walls=weave.solids.filter(p=>p.kind==='wall');
ok('alternate sides of three canyon fins',walls.length===3&&walls.every((p,i)=>p.w>=8&&p.x*(i%2?1:-1)>0));
ok('climb, drop to the checkpoint, then climb out',routeOf(OBSTACLE_COURSES[2]).map(p=>p.y).join()==='0,3,0,3');
ok('two distinct window heights',lock.solids.filter(p=>p.kind==='ceiling').map(p=>p.y-p.th).join()==='2,4');
ok('bounded static course sizes',OBSTACLE_COURSES.map(buildCourse).every(w=>w.solids.length<=12));

import {createRuntime} from '../src/mechanics.js';
import {createState,tick} from '../src/physics.js';
import {createBuilder} from '../src/building.js';

// Walk each line at sneak speed. Build against the previous block's exposed
// face, or jump and place beneath the feet. Never inject blocks or positions.
function crossing(c,restart,side=1){
  const level=buildCourse(c),{world,env}=createRuntime(level),start=restart?level.checkpoints[0]:level.start;
  const s=createState(start.x,start.y+.01,start.z),builder=createBuilder({world,bounds:c.buildBounds});
  let ticks=0,blue=restart;
  function move(input={}){
    tick(s,{yaw:0,classicSneak:true,...input},world,undefined,env);
    ticks++;
    if(s.on?.t==='cp')blue=true;
    if(s.y< -4||ticks>c.timeLimit*20)throw Error(c.id+' fell or timed out');
  }
  function wait(n){for(let i=0;i<n;i++)move()}
  function place(yaw,pitch){
    const r=builder.tryPlace(s,yaw,pitch,{pressed:true});
    if(!r.placed)throw Error([c.id,s.x,s.y,s.z,r.reason].join(' '));
  }
  function tower(n){
    for(let j=0;j<n;j++){
      move({jump:true});wait(4);
      place(0,-Math.PI/2);wait(8);
    }
  }
  function line(x,z){
    for(let i=0;i<500;i++){
      const dx=x-s.x,dz=z-s.z;
      if(Math.hypot(dx,dz)<.1){wait(7);return}
      const yaw=Math.atan2(-dx,-dz);
      if(s.ground){
        const axis=Math.abs(dx)>Math.abs(dz)?'x':'z',dir=Math.sign(axis==='x'?dx:dz);
        // While sneaking we can overhang the face by up to 0.3 blocks.
        const over=dir*s[axis]-Math.floor(dir*s[axis]);
        if(over>.1&&over<.3&&world.isCellFree(Math.floor(s.x),s.y-1,Math.floor(s.z))){
          place(axis==='x'?dir*Math.PI/2:dir>0?0:Math.PI,-Math.atan2(1.77,over));
        }
      }
      move({yaw,f:true,sneak:true});
    }
    throw Error(c.id+' blocked '+[s.x,s.y,s.z,x,z]);
  }
  wait(4);
  if(c.id==='obs-1'){
    line(.5,.5);line(.5,-10.5);line(10.5,-10.5);
  }else if(c.id==='obs-2'){
    line(1.5,.5);line(1.5,-9.5);line(-1.5,-9.5);line(-1.5,-15.5);line(1.5,-15.5);line(1.5,-22.5);
  }else if(c.id==='obs-3'){
    if(!restart){
      line(-1.5,-1.5);tower(3);line(-1.5,-18.5);
      // Walk off the high bridge onto the lower checkpoint.
      for(let i=0;i<10;i++)move({f:true});
      wait(12);
    }
    line(1.5,-20.5);line(1.5,-23.5);tower(3);line(1.5,-31.5);
  }else if(c.id==='obs-4'){
    if(!restart){line(-1.5,-1.5);line(-1.5,-12.5)}
    line(2.5,-12.5);tower(2);line(2.5,-25.5);
  }else if(c.id==='obs-5'){
    if(!restart){line(side*1.5,-1.5);line(side*3.5,-1.5);line(side*3.5,-13.5)}
    line(.5,-13.5);tower(2);line(.5,-27.5);
  }else if(c.id==='obs-6'){
    if(!restart){line(-1.5,-1.5);line(-5.5,-1.5);tower(2);line(-5.5,-13.5)}
    line(5.5,-13.5);line(5.5,-22.5);line(.5,-22.5);line(.5,-27.5);
  }else if(c.id==='obs-7'){
    if(!restart){
      line(2.5,-1.5);line(2.5,-8.5);tower(3);line(2.5,-20.5);
      for(let i=0;i<10;i++)move({f:true});
      wait(12);
    }
    line(-2.5,-23.5);line(-2.5,-31.5);tower(4);
    line(-2.5,-34.5);line(.5,-34.5);line(.5,-38.5);
  }
  return s.on?.t==='finish'&&builder.count()>0&&(blue||!level.checkpoints.length);
}
for(const c of OBSTACLE_COURSES){
  ok(c.id+' finishes with legal placements',crossing(c,false));
  if(buildCourse(c).checkpoints.length)ok(c.id+' finishes after losing all wool at respawn',crossing(c,true));
}

ok('Split Current also clears via the left lane',crossing(OBSTACLE_COURSES[4],false,-1));

// Rendering must leave the entire legal building volume unobstructed.
const {obstacleThemes,obstacleScenery}=await import('../src/obstacle-scenery.js');
ok('every bridging tier has a distinct biome',new Set(OBSTACLE_COURSES.map(c=>obstacleThemes[c.id].name)).size===7);
for(const c of OBSTACLE_COURSES){
  const before=JSON.stringify(c),b=c.buildBounds;
  const low=obstacleScenery(c,false),full=obstacleScenery(c,true);
  if(c.id==='obs-1')ok('checkered arch is beyond the east finish',low.filter(p=>p.color==='fff5dd').length===8&&
    low.filter(p=>p.color==='fff5dd').every(p=>p.x>b.x1&&Math.abs(p.z-bend.finish.z)<4));
  ok(c.id+' bounded scenery',low.length>0&&low.length<180&&full.length>low.length&&full.length<400);
  ok(c.id+' deterministic scenery',JSON.stringify(low)===JSON.stringify(obstacleScenery(c,false)));
  ok(c.id+' clear build area',full.every(p=>p.w>0&&p.h>0&&p.d>0&&/^[a-f0-9]{6}$/.test(p.color)&&
    (p.x+p.w/2<=b.x0||p.x-p.w/2>=b.x1||p.z+p.d/2<=b.z0||p.z-p.d/2>=b.z1||p.y+p.h<=b.y0)));
  ok(c.id+' no course mutation',before===JSON.stringify(c));
}

// Live play must consume the mouse-down queue without requesting automatic repeats.
import {browserSource} from './browser-source.js';
const page=browserSource('game','world-renderer','input');
ok('Obstacles places only on queued clicks',page.includes('builder.click(G.yaw,G.pitch,e.button===0)')&&
  page.includes('builder.tryPlace(PS,G.yaw,G.pitch)'));

ok('Obstacles enables bridge assist',/createBuilder\(\{[^}]*bridgeAssist:true/.test(page));
ok('bridge assist uses the normal outline without a color hint',
 !page.slice(page.indexOf('function showBuildTarget'),page.indexOf('function poseBuildingHand')).includes('woolOutline.material.color')&&
 !page.includes('Mint outline'));
console.log(`\n${pass} passed, ${fail} failed (obstacles tests)`);
process.exit(fail?1:0);
