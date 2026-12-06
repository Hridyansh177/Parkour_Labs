// Technique-lab tests: structure, per-stage course validity, geometry sanity and honest
// feasibility where the engine can prove it. These are regression checks for the simulator,
// not proof of Minecraft parity (see docs/mc-1.18.1-parity.md).
// Run: npm test   (or: node tests/lab-tests.js)
import {TECHNIQUE_LABS,LAB_GROUPS,LAB_STAGES,labsInGroup} from '../src/technique-labs.js';
import {validateCourse,validateCourseSet,buildCourse} from '../src/course-builder.js';
import {TECHNIQUE_IDS} from '../src/techniques.js';
import {createState,tick,PROFILE,bounds} from '../src/physics.js';

let pass=0,fail=0;
const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const plats=c=>c.solids.filter(p=>p.kind==='platform');
const overlap=(a,b)=>{const A=bounds(a),B=bounds(b);
  return A[0]<B[1]-1e-9&&B[0]<A[1]-1e-9&&A[2]<B[3]-1e-9&&B[2]<A[3]-1e-9&&A[4]<B[5]-1e-9&&B[4]<A[5]-1e-9};

// ── catalogue shape ──
ok('21 technique labs',TECHNIQUE_LABS.length===21,TECHNIQUE_LABS.map(l=>l.id).join(','));
ok('labs have unique ids',new Set(TECHNIQUE_LABS.map(l=>l.id)).size===TECHNIQUE_LABS.length);
ok('four lab groups',LAB_GROUPS.length===4,LAB_GROUPS.map(g=>g.id).join(','));
ok('every group has labs',LAB_GROUPS.every(g=>labsInGroup(g.id).length>0));
ok('every lab belongs to a declared group',TECHNIQUE_LABS.every(l=>LAB_GROUPS.some(g=>g.id===l.group)));
ok('every lab has guided/free/mastery stages',LAB_STAGES.join(',')==='guided,free,mastery');
ok('every lab has a briefing, guided hint, base and mastery course',
  TECHNIQUE_LABS.every(l=>l.learn&&l.learn.goal&&l.learn.inputs?.length&&l.guided&&Number.isFinite(l.guided.yaw)&&l.baseCourse&&l.masteryCourse));
ok('every lab has known technique tags',TECHNIQUE_LABS.every(l=>l.techniques.length&&l.techniques.every(t=>TECHNIQUE_IDS.includes(t))));
ok('lab layout: 7 momentum / 4 head-hitter / 6 neo / 4 recovery',
  ['momentum','head-hitter','neo','recovery'].map(g=>labsInGroup(g).length).join(',')==='7,4,6,4');

// ── stage courses ──
const all=[...TECHNIQUE_LABS.flatMap(l=>[l.baseCourse,l.masteryCourse])];
ok('base + mastery courses all validate playable',all.every(c=>validateCourse(c,{playable:true}).length===0),
  all.flatMap(c=>validateCourse(c,{playable:true})).slice(0,3).join('; '));
ok('the full lab course set is acyclic and collision-free by id',validateCourseSet(all).length===0,validateCourseSet(all).join('; '));
ok('every lab course has one start and exactly one finish',
  all.every(c=>{const b=buildCourse(c);return b.start.t==='start'&&b.finishes.length===1&&b.finish}));
ok('base and mastery ids differ',TECHNIQUE_LABS.every(l=>l.baseCourse.id!==l.masteryCourse.id));
ok('lab ids do not shadow the stage suffix',TECHNIQUE_LABS.every(l=>!TECHNIQUE_LABS.some(k=>k.id===`${l.id}-mastery`)));

for(const c of all){
  const b=buildCourse(c),bad=[];
  for(let i=0;i<b.solids.length;i++)for(let j=i+1;j<b.solids.length;j++)if(overlap(b.solids[i],b.solids[j]))bad.push(`${b.solids[i].id}/${b.solids[j].id}`);
  ok(`no overlapping solids: ${c.id}`,bad.length===0,bad.slice(0,2).join(', '));
}

// ── reachability for straight jumps (momentum, recovery and straight head-hitters) ──
// The search samples a take-off cell and a jump tick, starts at sprint speed (as a player
// arriving from the previous jump would) and steers at the target each tick. It proves a line
// exists for the current engine; it does not claim a human-certain setup.
function grid(p,inset,n){const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({
  x:p.x-p.w/2+inset+(p.w-2*inset)*(n===1?.5:i/(n-1)),
  z:p.z-p.d/2+inset+(p.d-2*inset)*(n===1?.5:j/(n-1))});return out}
function gapReachable(A,B,world,sprint=true){
  for(const st of grid(A,.35,3))for(const tg of grid(B,.35,3)){
    const dx=tg.x-st.x,dz=tg.z-st.z,D=Math.hypot(dx,dz);if(D<.2)continue;
    for(let jumpAt=0;jumpAt<=24;jumpAt++){
      const s=createState(st.x,A.y+.001,st.z);s.ground=true;s.on=A;s.sprint=sprint;
      s.vx=dx/D*.28;s.vz=dz/D*.28;
      for(let t=0;t<90;t++){
        const yaw=Math.atan2(-(tg.x-s.x),-(tg.z-s.z));
        tick(s,{yaw,f:true,sprintKey:true,jump:t===jumpAt},world);
        if(s.ground&&s.on===B)return true;
        if(s.y<-10)break;
      }
    }
  }
  return false;
}
const straightGroups=['momentum','recovery'];
for(const l of TECHNIQUE_LABS.filter(l=>straightGroups.includes(l.group)||l.id==='lab-hh-straight'||l.id==='lab-hh-diagonal')){
  for(const course of [l.baseCourse,l.masteryCourse]){
    const b=buildCourse(course),ps=plats(b),bad=[];
    for(let i=0;i<ps.length-1;i++)if(!gapReachable(ps[i],ps[i+1],b.solids))bad.push(`${ps[i].id}->${ps[i+1].id}`);
    ok(`every straight jump gap is reachable: ${course.id}`,bad.length===0,bad.join(', '));
  }
}

// ── head-hitter cap: the authored ceiling must actually stop the jump at ~0.2 ──
for(const id of ['lab-hh-straight','lab-hh-diagonal']){
  const l=TECHNIQUE_LABS.find(x=>x.id===id);
  for(const course of [l.baseCourse,l.masteryCourse]){
    const b=buildCourse(course),ps=plats(b),ce=b.solids.find(s=>s.kind==='ceiling');
    const top=ce.y-(ce.th||1); // underside
    const p=ps[0];
    const s=createState(p.x,p.y+.001,p.z);s.ground=true;s.on=p;
    tick(s,{yaw:0,jump:true},b.solids);
    let apex=0;for(let i=0;i<14;i++){apex=Math.max(apex,s.y-p.y);tick(s,{yaw:0},b.solids)}
    ok(`ceiling caps a jump at <=0.25: ${course.id}`,apex<=.25+1e-6,`apex=${apex.toFixed(3)} underside=${top.toFixed(2)}`);
  }
}

// ── no-jump head-hitter: a 0.5 step is climbed without pressing jump ──
{const l=TECHNIQUE_LABS.find(x=>x.id==='lab-hh-nojump');
 for(const course of [l.baseCourse,l.masteryCourse]){
   const b=buildCourse(course),start=b.start,goal=b.solids.find(p=>p.role==='finish');
   const s=createState(start.x,start.y+.001,start.z+start.d/2-.6);s.ground=true;s.on=start;
   let landed=false;for(let t=0;t<120;t++){tick(s,{yaw:0,f:true,sprintKey:true},b.solids);if(s.ground&&s.on&&s.on.role==='finish'){landed=true;break}if(s.y<-5)break}
   ok(`no-jump lab climbs the 0.5 step without jumping: ${course.id}`,landed,`y=${s.y.toFixed(2)} on=${s.on&&s.on.id} goal=${goal&&goal.id}`);
 }
}

// ── neo labs: six reference-shaped line neos (Z/X × 1/2/3-block walls) ──
// The frames show one continuous 1-wide line with a 2-high wall sitting flush on it. The wall is
// 1 wide across the line and `wall` blocks long along travel; the landing line continues
// collinearly behind it. These checks pin that geometry, then prove the side route is reachable
// in the engine with the authored edge/jam setup.
const neoLabs=labsInGroup('neo');
ok('neo group is Z/X × single/double/triple',neoLabs.length===6&&
  ['z1','z2','z3','x1','x2','x3'].every(k=>neoLabs.some(l=>l.id===`lab-neo-${k}`)),
  neoLabs.map(l=>l.id).join(','));

for(const l of neoLabs){
  const c=l.neo,zAxis=c&&c.axis==='Z';
  ok(`neo metadata matches its name: ${l.id}`,!!c&&['X','Z'].includes(c.axis)&&[1,2,3].includes(c.wall)&&c.landWidth>=1&&c.drop>=0);
  for(const course of [l.baseCourse,l.masteryCourse]){
    const b=buildCourse(course),ps=plats(b);
    const wall=b.solids.find(s=>s.kind==='wall');
    const line=ps.find(p=>p.id.endsWith('-wall-line'));
    const land=ps.find(p=>p.role==='finish');
    const start=b.start;
    const across=zAxis?wall.w:wall.d,along=zAxis?wall.d:wall.w;
    ok(`neo wall is 2 tall, 1 wide and ${c.wall} long: ${course.id}`,
      !!wall&&wall.y===2&&(wall.th||1)===2&&near(across,1)&&near(along,c.wall),
      `w=${wall&&wall.w} d=${wall&&wall.d} y=${wall&&wall.y} th=${wall&&wall.th}`);
    const startFar=zAxis?start.z-start.d/2:start.x-start.w/2;
    const wallNear=zAxis?wall.z+wall.d/2:wall.x+wall.w/2;
    const wallFar=zAxis?wall.z-wall.d/2:wall.x-wall.w/2;
    const landNear=zAxis?land.z+land.d/2:land.x+land.w/2;
    const lineAcross=zAxis?line.w:line.d;
    const landAcross=zAxis?land.w:land.d;
    const startAcross=zAxis?start.x:start.z;
    const collinear=near(zAxis?line.x:line.z,startAcross)&&near(zAxis?land.x:land.z,startAcross);
    const tray=course.id.endsWith('-mastery')?(c.masteryLandWidth??c.landWidth):c.landWidth;
    ok(`neo wall/landing are flush and collinear: ${course.id}`,
      near(startFar,wallNear)&&near(wallFar,landNear)&&collinear&&
      near(lineAcross,1)&&near(landAcross,tray)&&near(land.y,-(c.drop||0)),
      `start=${startFar.toFixed(2)} wall=${wallNear.toFixed(2)}..${wallFar.toFixed(2)} land=${landNear.toFixed(2)} widths=${lineAcross}/${landAcross}`);
  }
}

// Real-game reference (tutorial video): every neo briefing carries it, with the values the footage states.
for(const l of neoLabs){
  const ref=l.learn.reference||[],txt=ref.join(' ');
  ok(`neo briefing has a real-game reference and a caveat: ${l.id}`,ref.length>=2&&!!l.learn.referenceNote);
  ok(`neo briefing no longer quotes the unsupported 40° angle: ${l.id}`,!/about 40°/.test(JSON.stringify(l.learn)));
}
{const get=id=>neoLabs.find(l=>l.id===id).learn.reference.join(' ');
 ok('Z single: no HH needed, may face back inward, no A/D',/not necessary/.test(get('lab-neo-z1'))&&/back inward/.test(get('lab-neo-z1'))&&/A or D/.test(get('lab-neo-z1')));
 ok('Z double: HH timing is the difference',/headhitter \(HH\) timing/.test(get('lab-neo-z2')));
 ok('Z triple: 3x3 start, .863/.137, ±168.5°/±11.5°, HH, third jump, no A/D',
   /3x3/.test(get('lab-neo-z3'))&&/\.863/.test(get('lab-neo-z3'))&&/\.137/.test(get('lab-neo-z3'))&&/168\.5/.test(get('lab-neo-z3'))&&/11\.5/.test(get('lab-neo-z3'))&&/HH timing/.test(get('lab-neo-z3'))&&/third jump/.test(get('lab-neo-z3'))&&/A or D/.test(get('lab-neo-z3')));
 ok('X single: move slightly away from the corner',/away from the corner/.test(get('lab-neo-x1')));
 ok('X double: move away from the corner and use HH timing',/away from the corner/.test(get('lab-neo-x2'))&&/HH timing/.test(get('lab-neo-x2')));
 ok('X triple: very corner of the 3x3 platform, ±68.5°/±111.5°, HH, third jump',
   /3x3/.test(get('lab-neo-x3'))&&/68\.5/.test(get('lab-neo-x3'))&&/111\.5/.test(get('lab-neo-x3'))&&/HH timing/.test(get('lab-neo-x3'))&&/third jump/.test(get('lab-neo-x3')));
 ok('single reference no longer claims the triple\'s numbers',!/\.863|11\.5|68\.5/.test(get('lab-neo-z1')+get('lab-neo-x1')));}

// Reachability: the reference setup is run diagonally along the line, reach the block edge at
// speed, jam just before the wall face, hold the outward line while beside the wall, then steer
// back to the tray. This controller is deterministic, so the check is reproducible rather than a
// random or hand-waved "it should work". It also encodes the real X-facing difficulty: the edge
// drift has to start slightly wider because the collision axes resolve in a different order.
function neoClearsCorner(course,c){
  const b=buildCourse(course);
  const wall=b.solids.find(s=>s.kind==='wall');
  const landing=b.solids.find(p=>p.role==='finish');
  const start=b.start,zAxis=c.axis==='Z';
  const dNear=(zAxis?start.z:start.x)-(zAxis?wall.z+wall.d/2:wall.x+wall.w/2);
  const dFar=(zAxis?start.z:start.x)-(zAxis?wall.z-wall.d/2:wall.x-wall.w/2);
  const landMid=dFar+(zAxis?landing.d:landing.w)/2;
  const at=(a,l)=>zAxis?{x:start.x+l,z:start.z-a}:{x:start.x-a,z:start.z+l};
  const along=s=>zAxis?start.z-s.z:start.x-s.x;
  function attempt({startX,side,lead,preLat,outLat,aimAhead,aimLead}){
    const sp=at(0,startX);
    const s=createState(sp.x,start.y+.001,sp.z);
    s.ground=true;s.on=start;s.sprint=true;
    if(zAxis)s.vz=-.153;else s.vx=-.153;
    const aim=(a,l)=>{const w=at(a,l);return Math.atan2(-(w.x-s.x),-(w.z-s.z))};
    let jumped=false;
    for(let t=0;t<45;t++){
      let yaw,jump=false;
      if(!jumped){
        yaw=aim(dNear-0.02,side*preLat);
        jump=along(s)>=dNear-lead;
        if(jump)jumped=true;
      }else if(along(s)<dFar){
        yaw=aim(along(s)+aimAhead,side*outLat);
        if(along(s)>dFar-0.6)yaw=aim(Math.min(along(s)+aimLead,landMid+1),0);
      }else{
        yaw=aim(Math.min(along(s)+aimLead,landMid+1),0);
      }
      tick(s,{yaw,f:true,jump},b.solids);
      if(s.ground&&s.on===landing&&along(s)>dFar-0.1)return true;
      if(s.y<-6)return false;
    }
    return false;
  }
  for(const side of [1,-1])for(const startX of [0,.15,.3,.4,.45])
  for(const lead of [.6,.9,1.2,1.5,1.8,2.1,2.4])for(const preLat of [.8,.85])
  for(const outLat of [.95,1.1,1.2])for(const aimAhead of [1.2,1.5,2])for(const aimLead of [.8]){
    if(attempt({startX,side,lead,preLat,outLat,aimAhead,aimLead}))return true;
  }
  return false;
}
// Real layout (tutorial / hand-built course): a 1-wide landing and a ~1.5-block run-up. For the single and
// double neos the engine must clear it from the tutorial's own offset (0.363 from the line centre) and
// angle (11.5° off the line for Z-facing, 21.5° for X-facing). A small controller sweeps only the timing
// (when to jump, how long to hold the angle, how far to turn back) around those fixed values.
function neoVideoClears(course,c){
  const b=buildCourse(course),zAxis=c.axis==='Z',start=b.start;
  const land=b.solids.find(p=>p.role==='finish'),wall=b.solids.find(s=>s.kind==='wall');
  const along=s=>zAxis?start.z-s.z:start.x-s.x;
  const wallFar=zAxis?start.z-(wall.z-wall.d/2):start.x-(wall.x-wall.w/2);
  const deg=zAxis?11.5:21.5,D=Math.PI/180,base=zAxis?0:90*D;
  for(const side of [1,-1])for(const hold of [4,6,8,10,12])for(const back of [-40,-30,-15,0])
  for(let jumpAt=0;jumpAt<=16;jumpAt++){
    const off=side*.363,out=zAxis?-side:side;
    const s=createState(zAxis?start.x+off:start.x,start.y+.001,zAxis?start.z:start.z+off);s.ground=true;s.on=start;
    for(let t=0;t<90;t++){
      const yaw=base+out*(t<hold?deg:back)*D;
      tick(s,{yaw,f:true,sprintKey:true,jump:t===jumpAt},b.solids);
      if(s.y<-6)break;
      if(s.ground&&s.on===land&&along(s)>wallFar-0.01)return true;
    }
  }
  return false;
}
for(const l of neoLabs){
  if(l.neo.videoSetup){
    ok(`real neo layout (1-wide landing, 1.5-block run): ${l.id}`,l.neo.landWidth===1&&l.neo.masteryLandWidth===1&&l.neo.runDepth===3);
    for(const course of [l.baseCourse,l.masteryCourse])
      ok(`engine clears the tutorial offset and angle: ${course.id}`,neoVideoClears(course,l.neo));
  }else{
    for(const course of [l.baseCourse,l.masteryCourse])
      ok(`neo side route lands on the authored tray: ${course.id}`,neoClearsCorner(course,l.neo));
  }
}
ok('single and double neos use the real layout; triples keep a wider tray',
  neoLabs.filter(l=>l.neo.videoSetup).map(l=>l.id).sort().join(',')==='lab-neo-x1,lab-neo-x2,lab-neo-z1,lab-neo-z2');

// ── backwards jump: holding Back + Jump from the south edge lands on the target ──
{const l=TECHNIQUE_LABS.find(x=>x.id==='lab-back-jump');
 for(const course of [l.baseCourse,l.masteryCourse]){
   const b=buildCourse(course),start=b.start,target=plats(b).find(p=>p.role==='finish'),edge=start.z+start.d/2;
   let cleared=false;
   for(let jumpAt=0;jumpAt<=40&&!cleared;jumpAt++){
     const s=createState(start.x,start.y+.001,edge-.05);s.ground=true;s.on=start;
     for(let t=0;t<80;t++){
       tick(s,{yaw:0,b:true,jump:t===jumpAt},b.solids);
       if(s.ground&&s.on===target){cleared=true;break}
       if(s.y<-5)break;
     }
   }
   ok(`backwards jump reaches the ledge behind: ${course.id}`,cleared);
 }
}

// ── sneak edge guard on the narrow beam ──
{const c=TECHNIQUE_LABS.find(x=>x.id==='lab-edge-sneak').baseCourse,b=buildCourse(c);
 const beam=plats(b).find(p=>p.role==='checkpoint');
 const s=createState(beam.x,beam.y+.001,beam.z);s.ground=true;s.on=beam;
 // walk hard to the east edge while sneaking: the guard must keep the player from falling
 for(let t=0;t<80;t++)tick(s,{yaw:-Math.PI/2,f:true,sneak:true},b.solids);
 ok('sneak edge guard holds the player on the narrow beam',s.ground&&s.y>beam.y-.05,
   `x=${s.x.toFixed(2)} y=${s.y.toFixed(2)} beam=${beam.x.toFixed(2)}±${beam.w/2} on=${s.on&&s.on.id}`);
}

console.log(`\n${pass} passed, ${fail} failed (lab tests)`);
process.exit(fail?1:0);
