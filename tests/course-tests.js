// Course architecture tests: schema, builder, legacy adapter, geometry regression, physics sanity on built geometry.
// Run: npm test   (or: node tests/course-tests.js)
import fs from 'node:fs';
import {COURSES,build,buildCourse,validateCourse,validateCourseSet,fromLegacy} from '../src/courses.js';
import {HEADINGS,MECHANIC_STATUS,CourseError,normalizeCourse} from '../src/course-builder.js';
import {TECHNIQUES,TECHNIQUE_IDS,TECHNIQUE_FAMILIES} from '../src/techniques.js';
import {isLegacyCourse} from '../src/course-legacy.js';
import {createState,tick,bounds} from '../src/physics.js';
import {LEGACY_COURSES} from './fixtures/legacy-courses.js';
const GOLDEN=JSON.parse(fs.readFileSync(new URL('./fixtures/legacy-geometry.json',import.meta.url),'utf8')); // Stage-1 build() output, frozen

let pass=0,fail=0;const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-9)=>Math.abs(a-b)<e;
const base={id:'t',name:'T',difficulty:'Beginner',category:'course',estimate:'1 min',medals:[3,2,1],requires:[]};
const mk=(steps,more={})=>({...base,...more,sections:[{id:'a',steps}]});
const withFinish=steps=>[...steps,{gap:2,width:6,role:'finish'}];
const route=c=>c.solids.filter(p=>p.kind==='platform');
const half=(p,f)=>f[0]!==0?p.w/2:p.d/2;
const edgeGap=(a,b,h)=>{const f=HEADINGS[h];return((b.x*f[0]+b.z*f[1])-half(b,f))-((a.x*f[0]+a.z*f[1])+half(a,f))};
const overlap=(a,b)=>{const A=bounds(a),B=bounds(b);return A[0]<B[1]-1e-9&&B[0]<A[1]-1e-9&&A[2]<B[3]-1e-9&&B[2]<A[3]-1e-9&&A[4]<B[5]-1e-9&&B[4]<A[5]-1e-9};
const geomEqual=(solids,g)=>solids.length===g.length&&g.every((gp,i)=>Object.keys(gp).every(k=>solids[i][k]===gp[k])&&(gp.th!==undefined||solids[i].th===undefined));

// ── registry & metadata ──
ok('13 courses, original ids in original order',COURSES.length===13&&COURSES.every((c,i)=>c.id===LEGACY_COURSES[i].id),COURSES.map(c=>c.id).join(','));
ok('name/difficulty/estimate/medals preserved (and diff/est aliases for the UI)',COURSES.every((c,i)=>{const l=LEGACY_COURSES[i];return c.name===l.name&&c.diff===l.diff&&c.difficulty===l.diff&&c.est===l.est&&c.estimate===l.est&&JSON.stringify(c.medals)===JSON.stringify(l.medals)}));
ok('course set validates (unique ids, requires, one finish, medals)',validateCourseSet(COURSES).length===0,validateCourseSet(COURSES).join('; '));
ok('requires chain reproduces the old sequential unlock',COURSES.every((c,i)=>JSON.stringify(c.requires)===JSON.stringify(i?[COURSES[i-1].id]:[])));
ok('every course has a category and a requirement list',COURSES.every(c=>c.category==='course'&&Array.isArray(c.requires)));

// ── migrated campaign geometry: whole-block authored units ──
const whole=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v-Math.round(v))<1e-9;
const geometryNums=step=>['gap','width','rise','shift','length'].map(k=>step[k]).filter(v=>v!==undefined)
  .concat((step.obstacles||[]).flatMap(o=>['lateral','along','length','width','height','topAbove','clearance'].map(k=>o[k]).filter(v=>v!==undefined)));
for(const c of COURSES){
  const steps=c.sections.flatMap(s=>s.steps||[]);
  const bad=steps.flatMap(s=>geometryNums(s).filter(v=>!whole(v)).map(v=>`${s.id??'step'}:${v}`));
  ok(`migrated geometry uses whole-block units: ${c.id}`,bad.length===0,bad.slice(0,4).join(', '));
}

// ── legacy tuple adapter: the frozen 1.8.9 data still loads unchanged ──
ok('isLegacyCourse detects tuple courses only',LEGACY_COURSES.every(isLegacyCourse)&&!COURSES.some(isLegacyCourse));
ok('all 13 legacy tuple courses still build identical Stage-1 geometry',LEGACY_COURSES.every(c=>geomEqual(build(c),GOLDEN[c.id])));
ok('fromLegacy output is a valid playable course for all 13',LEGACY_COURSES.every(c=>validateCourse(fromLegacy(c),{playable:true}).length===0));
ok('migrated campaign definitions are independent of the legacy tuples (the old data is not edited)',LEGACY_COURSES.every((c,i)=>!geomEqual(build(c),build(COURSES[i]))));
ok('minimal metadata-less legacy course builds (as the physics tests use it)',build({steps:[[3,-1,0,2,'slime'],[2,0,0,3,'n']]}).length===3);
ok('unknown legacy step type is rejected',(()=>{try{fromLegacy({id:'x',steps:[[2,0,0,2,'lava']]});return false}catch(e){return /unknown type/.test(e.message)}})());

// ── roles: start / checkpoint / finish identification ──
for(const c of COURSES){const b=buildCourse(c),g=GOLDEN[c.id];
  ok(`roles: ${c.id}`,b.solids[0]===b.start&&b.start.t==='start'&&b.finish&&b.finish.t==='finish'&&b.finishes.length===1&&b.finish===route(b).at(-1)
    &&b.checkpoints.length===g.filter(p=>p.t==='cp').length&&b.checkpoints.every((p,i)=>p.t==='cp'&&p.checkpoint===i+1&&(i===0||b.solids.indexOf(p)>b.solids.indexOf(b.checkpoints[i-1]))),`${b.checkpoints.length} checkpoint(s)`)}

// ── turns ──
{const c=buildCourse(mk(withFinish([{gap:2,width:2},{turn:'right',gap:2,length:3,width:2}])));const [,a,b]=route(c);
 ok('right turn: platform continues east from the facing edge',near(a.z,-6)&&near(b.x,4.5)&&near(b.z,-6)&&near(b.w,3)&&near(b.d,2)&&b.heading==='E',`b=(${b.x},${b.z}) ${b.w}x${b.d}`);
 ok('edge-to-edge gap is the authored gap after a turn',near(edgeGap(a,b,'E'),2));}
{const [,,b]=route(buildCourse(mk(withFinish([{gap:2,width:2},{turn:'left',gap:2,length:3,width:2}]))));
 ok('left turn mirrors the right turn',near(b.x,-4.5)&&near(b.z,-6)&&b.heading==='W');}
{const [,,b]=route(buildCourse(mk(withFinish([{gap:2,width:2},{turn:'right',gap:2,length:3,width:2,shift:1}]))));
 ok('positive shift is to the pilot\'s right (east-facing: +z)',near(b.z,-5));}
{const r=route(buildCourse(mk(withFinish([{gap:2,width:2},{turn:'right',gap:2,width:2},{turn:'right',gap:2,width:2},{turn:'right',gap:2,width:2}])))).map(p=>p.heading);
 ok('headings cycle N→E→S→W with successive right turns',r.slice(0,5).join('')==='NNESW',r.join(''));}
{const r=route(buildCourse(mk(withFinish([{gap:2,width:2},{turn:'around',gap:2,width:2},{heading:'W',gap:2,width:2}])))).map(p=>p.heading);
 ok("'around' and absolute heading work",r[2]==='S'&&r[3]==='W',r.join(''));}
{const steps=[{gap:2,width:3},{turn:'right',gap:1.5,width:3},{gap:2.5,width:2},{turn:'left',gap:2,width:3,length:3,shift:-.5},{turn:'left',gap:3,width:2},{turn:'right',gap:2,rise:1,width:4}];
 const c=buildCourse(mk(withFinish(steps))),r=route(c);let good=true;
 for(let i=1;i<r.length;i++)good&&=near(edgeGap(r[i-1],r[i],r[i].heading),[0,...steps,{gap:2}][i].gap);
 ok('multi-turn course: every authored gap is the measured edge gap',good);}
{const maxGap=(h,sprint)=>{const gapOK=gap=>{const c=buildCourse(mk([{gap,width:3,length:3}],{start:{heading:h}})),A=c.solids[0],B=c.solids[1],f=HEADINGS[h],yaw={N:0,E:-Math.PI/2,S:Math.PI,W:Math.PI/2}[h];
   for(let th=1.6;th<=3.2;th+=.02){const s=createState(A.x-f[0]*2.6,0,A.z-f[1]*2.6);let jumped=false;
    for(let t=0;t<90;t++){const go=!jumped&&(s.x-A.x)*f[0]+(s.z-A.z)*f[1]>=th;tick(s,{yaw,f:true,sprintKey:sprint,jump:go},[A,B]);if(go)jumped=true;if(s.ground&&s.on===B)return true;if(s.y<-5)break}}return false};
  let g=1;while(gapOK(+(g+.1).toFixed(2))&&g<8)g=+(g+.1).toFixed(2);return g};
 const m=['N','E','S','W'].map(h=>maxGap(h,true));
 ok('built geometry plays identically in all four headings (max sprint gap)',m.every(v=>Math.abs(v-m[0])<.11)&&m[0]>=3.5&&m[0]<=4.5,m.join(' / '));}

// ── vertical layouts ──
{const r=route(buildCourse(mk(withFinish([{gap:1.5,rise:1,width:3},{gap:2,rise:1,width:3},{gap:2,rise:-.5,width:3},{gap:2,rise:2,width:3}]))));
 ok('rise accumulates (tops 0,1,2,1.5,3.5)',[0,1,2,1.5,3.5].every((y,i)=>near(r[i].y,y)),r.map(p=>p.y).join(','));}
{const c=buildCourse(mk(withFinish([{repeat:8,gap:2,rise:1,turn:'right',width:3,length:3}]))),r=route(c);
 ok('repeat + turn builds a spiral tower: +1 per level, ids a.1…a.8, heading cycles',r.slice(1,9).every((p,i)=>near(p.y,i+1)&&p.id===`a.${i+1}`&&p.heading==='ESWNESWN'[i]),r.slice(1,9).map(p=>p.heading).join(''));
 ok('spiral tower has no intersecting solids',c.solids.every((a,i)=>c.solids.every((b,j)=>j<=i||!overlap(a,b))));}

// ── physics-level completability of built layouts (bot aims at next platform, sprint-jumps) ──
function runBot(c,maxTicks=3000){const R=route(c),W=c.solids,d0=Math.hypot(R[1].x-R[0].x,R[1].z-R[0].z); // start 2.4 behind the start centre, on the line to the first platform
 const s=createState(R[0].x-(R[1].x-R[0].x)/d0*2.4,R[0].y+.01,R[0].z-(R[1].z-R[0].z)/d0*2.4);let cur=0;
 for(let t=0;t<maxTicks;t++){
  if(s.ground&&s.on){const i=R.indexOf(s.on);if(i>=0)cur=Math.max(cur,i);if(s.on.role==='finish')return{ok:true,ticks:t}}
  const n=R[Math.min(cur+1,R.length-1)],dx=n.x-s.x,dz=n.z-s.z,D=Math.hypot(dx,dz),rise=n.y-R[cur].y,yaw=Math.atan2(-dx,-dz);
  const C=R[cur],u=[dx/D,dz/D],exit=Math.min(u[0]>1e-9?(C.x+C.w/2-s.x)/u[0]:u[0]<-1e-9?(C.x-C.w/2-s.x)/u[0]:Infinity,u[1]>1e-9?(C.z+C.d/2-s.z)/u[1]:u[1]<-1e-9?(C.z-C.d/2-s.z)/u[1]:Infinity);
  const go=s.ground&&(D<=3.4+(rise>0?-.4:rise<0?.3:0)||exit<=.25);
  tick(s,{yaw,f:true,sprintKey:true,jump:go},W);if(s.y<-10)return{ok:false,at:cur,ticks:t}}
 return{ok:false,at:cur,ticks:maxTicks}}
{const res=['first','steps'].map(id=>runBot(buildCourse(COURSES.find(c=>c.id===id))));ok('bot completes First Steps and Staircase from built geometry',res.every(r=>r.ok),JSON.stringify(res))}
{const r=runBot(buildCourse(mk([{gap:2,width:3},{gap:2,width:3},{turn:'right',gap:2,width:3,length:3},{gap:2,width:3,length:3},{turn:'left',gap:2,width:3,length:3},{gap:2,width:3,length:3},{gap:2,width:6,role:'finish'}])));
 ok('bot completes a course with a right turn and a left turn',r.ok,JSON.stringify(r))}
{const zig=[];for(let k=0;k<3;k++)zig.push({turn:'right',gap:2,rise:1,width:3,length:3},{turn:'left',gap:2,rise:1,width:3,length:3});
 const r=runBot(buildCourse(mk([{gap:2,width:3},...zig,{gap:2,rise:1,width:6,role:'finish'}])));
 ok('bot climbs a zigzag staircase of alternating turns (rise 1 per step) to the finish',r.ok,JSON.stringify(r))}
{const r=runBot(buildCourse(mk([{gap:1.5,width:3},{repeat:5,gap:2,rise:1,width:3},{gap:2,rise:-1,width:3,length:3},{gap:2.5,width:6,role:'finish'}])));
 ok('bot climbs a straight staircase and drops down to the finish',r.ok,JSON.stringify(r))}
// Every consecutive platform pair in the migrated campaign must have at least one reachable
// sprint-jump line. This searches take-off/landing points and the jump tick; it is not a human
// playthrough, but it catches a rounding pass that accidentally made a course impossible.
function gapGrid(p,inset,n){const out=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)out.push({
  x:p.x-p.w/2+inset+(p.w-2*inset)*(i/(n-1)),z:p.z-p.d/2+inset+(p.d-2*inset)*(j/(n-1))});return out}
function pairReachable(A,B,world){
  for(const st of gapGrid(A,.4,4))for(const tg of gapGrid(B,.4,4)){
    const dx=tg.x-st.x,dz=tg.z-st.z,D=Math.hypot(dx,dz);if(D<.2)continue;
    for(let jumpAt=0;jumpAt<=30;jumpAt++){
      const s=createState(st.x,A.y+.001,st.z);s.ground=true;s.on=A;s.sprint=true;
      s.vx=dx/D*.28;s.vz=dz/D*.28;
      for(let t=0;t<90;t++){
        const yaw=Math.atan2(-(tg.x-s.x),-(tg.z-s.z));
        tick(s,{yaw,f:true,sprintKey:true,jump:t===jumpAt},world);
        if(s.ground&&s.on===B)return true;
        if(s.y<-10)break;
      }
    }
  }
  return false}
for(const c of COURSES){const b=buildCourse(c),R=route(b),bad=[];
  for(let i=0;i<R.length-1;i++){const A=R[i],B=R[i+1];if(B.y-A.y>1.25||A.y-B.y>4)continue;if(!pairReachable(A,B,b.solids))bad.push(`${A.id}->${B.id}`)}
  ok(`every campaign jump gap is reachable: ${c.id}`,bad.length===0,bad.join(', '));}

// ── ceilings, walls, other static geometry ──
{const c=buildCourse(mk([{gap:2,width:4,length:5,obstacles:[{kind:'ceiling',anchor:'platform'}]}])),[,P]=route(c),ce=c.solids.find(p=>p.kind==='ceiling');
 ok('ceiling defaults: clearance 2, 1 thick, covering the whole platform',near(ce.y-(ce.th||1),P.y+2)&&near(ce.w,4)&&near(ce.d,5));}
{const c=buildCourse(mk([{gap:2,width:4,length:5,obstacles:[{kind:'ceiling',anchor:'platform',clearance:2,length:5,width:4,height:1}]}])),[,P]=route(c),ce=c.solids.find(p=>p.kind==='ceiling');
 ok('ceiling: underside = platform top + clearance (th omitted when 1)',near(ce.y-(ce.th||1),P.y+2)&&ce.th===undefined&&near(ce.x,P.x)&&near(ce.z,P.z)&&ce.t==='wall',`underside=${ce.y-(ce.th||1)}`);
 const apex=world=>{const s=createState(P.x,P.y,P.z);for(let i=0;i<3;i++)tick(s,{yaw:0},world);tick(s,{yaw:0,jump:true},world);let m=0;for(let i=0;i<25;i++){m=Math.max(m,s.y-P.y);tick(s,{yaw:0},world)}return m};
 ok('low ceiling (clearance 2) cuts the jump: head stops at the underside (feet ≤ 0.2)',apex(c.solids)<=.2+1e-6,`apex=${apex(c.solids).toFixed(3)}`);
 const hi=buildCourse(mk([{gap:2,width:4,length:5,obstacles:[{kind:'ceiling',anchor:'platform',clearance:4,length:5,width:4}]}]));
 const [,P2]=route(hi);const s=createState(P2.x,P2.y,P2.z);for(let i=0;i<3;i++)tick(s,{yaw:0},hi.solids);tick(s,{yaw:0,jump:true},hi.solids);let m=0;for(let i=0;i<25;i++){m=Math.max(m,s.y-P2.y);tick(s,{yaw:0},hi.solids)}
 ok('high ceiling (clearance 4) leaves the full 1.25 jump',m>1.2,`apex=${m.toFixed(3)}`);}
{const c=buildCourse(mk([{gap:2,width:4,length:6,obstacles:[{kind:'wall',anchor:'platform',along:1,length:1,width:4,height:3,topAbove:2}]}])),[,P]=route(c),w=c.solids.find(p=>p.kind==='wall');
 ok('wall on a platform: top = platform top + topAbove, spans height downward',near(w.y,P.y+2)&&w.th===3&&near(w.z,P.z-1));
 const s=createState(P.x,P.y,P.z+2);for(let i=0;i<60;i++)tick(s,{yaw:0,f:true,sprintKey:true},c.solids);
 ok('wall blocks walking (player stops at its face, not through it)',s.z>w.z+w.d/2+.3-1e-6&&s.ground,`z=${s.z.toFixed(3)} face=${(w.z+w.d/2).toFixed(2)}`);}
{const c=buildCourse(mk([{gap:2,width:2},{turn:'right',gap:3,width:2,obstacles:[{kind:'wall',lateral:.8,length:1,width:1,height:6,topAbove:2}]}])),w=c.solids.find(p=>p.kind==='wall');
 ok('gap wall after a turn: centred mid-gap, lateral to the right (east-facing: +z), sizes swapped to world axes',near(w.x,1+1.5)&&near(w.z,-6+.8)&&near(w.w,1)&&near(w.d,1)&&w.th===6,`(${w.x},${w.z})`);}
{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:2}],platforms:[{id:'p1',x:10,y:3,z:-4,width:2,depth:3,height:2,surface:'ice'}],
   statics:[{kind:'block',id:'b1',x:10,y:5,z:-4,width:1,depth:1,height:2},{kind:'wall',id:'w1',x:12,y:5,z:-4,width:1,depth:2,surface:'wall-jump'},{kind:'block',id:'b2',x:14,y:2,z:-4,width:2,depth:2,surface:'ice'}]}]});
 const g=id=>c.solids.find(p=>p.id===id);
 ok('explicit platform: absolute position, height→th, ice surface',near(g('p1').x,10)&&g('p1').y===3&&g('p1').th===2&&g('p1').t==='ice');
 ok('explicit statics: kind/ids kept, ice block is icy, wall-jump surface is inert (plain wall)',g('b1').kind==='block'&&g('b2').t==='ice'&&g('w1').t==='wall'&&g('w1').surface==='wall-jump');}
{const c=buildCourse(mk([{gap:2,width:.6,length:3},{gap:2,width:1}]));const [,a]=route(c),s=createState(a.x,a.y+3,a.z);for(let i=0;i<30;i++)tick(s,{yaw:0},c.solids);
 ok('narrow platforms (0.6 wide) build and can be landed on',near(a.w,.6)&&s.ground&&s.on===a);}

// ── sections ──
{const def={...base,sections:[{id:'late',order:2,steps:[{gap:2,width:2,role:'finish'}]},{id:'early',order:1,steps:[{gap:2,width:3},{turn:'right',gap:2,width:3}]}]},c=buildCourse(def);
 ok('sections compile in `order`, each continuing from the previous section\'s end',route(c).map(p=>p.section).join(',')===',early,early,late'&&c.sections[0].id==='early'&&c.sections[1].id==='late'&&route(c).at(-1).heading==='E');
 ok('section ranges are contiguous and cover every solid after the start',c.sections.reduce((n,s)=>n+s.solidCount,1)===c.solids.length&&c.sections[1].firstSolid===c.sections[0].firstSolid+c.sections[0].solidCount);}
{const c=buildCourse({...base,sections:[{id:'s1',steps:[{gap:2,width:2}]},{id:'s2',origin:{x:20,y:5,z:-30,heading:'S'},steps:[{gap:2,width:3,length:3,role:'checkpoint'},{gap:2,rise:1,width:3,role:'finish'}]}]}),[,,p,q]=route(c);
 ok('explicit section origin (position + heading) starts a disconnected section',near(p.x,20)&&near(p.z,-30+2+1.5)&&near(p.y,5)&&p.heading==='S'&&near(q.y,6)&&near(q.z,-30+2+3+2+3));
 ok('checkpoint/finish roles are found across sections',c.checkpoints.length===1&&c.checkpoints[0]===p&&c.finish===q);}

// ── static vs future-interactive separation ──
{const c=buildCourse({...base,sections:[{id:'a',steps:[{gap:2,width:3},{gap:2,width:6,role:'finish'}],
   volumes:[{kind:'ladder',id:'l1',x:1,y:6,z:-8,width:1,depth:.2,height:6,facing:'S'}],
   interactives:[{kind:'trapdoor',id:'td1',x:0,y:0,z:-12,width:1,depth:1,height:.2,state:'closed',hinge:'N'},{kind:'mover',id:'m1',x:3,y:1,z:-12,width:2,depth:2,path:[[3,1,-12],[3,1,-16]],speed:1}]}]});
 ok('ladder volumes and trapdoors/movers compile to their own lists with resolved boxes',c.volumes.length===1&&c.interactives.length===2&&c.volumes[0].params.facing==='S'&&c.interactives[0].params.state==='closed'&&c.interactives[1].params.path.length===2&&c.volumes[0].th===6);
 ok('inert objects are never solid: neither solids nor build() contain them',c.solids.length===3&&!c.solids.some(p=>['ladder','trapdoor','mover'].includes(p.kind))&&build({...base,sections:[{id:'a',steps:[{gap:2,width:6,role:'finish'}],volumes:[{kind:'ladder',x:0,y:0,z:0,width:1,depth:1,height:2,facing:'S'}]}]}).length===2);
 ok('mechanic status: ladder and trapdoor implemented; wall-jump removed in 1.18.1; movers declared-only',MECHANIC_STATUS.ladder==='implemented'&&MECHANIC_STATUS.trapdoor==='implemented'&&MECHANIC_STATUS['wall-jump']==='removed'&&MECHANIC_STATUS.mover==='declared-only');}

// ── validation ──
{const bad=(label,def,re,playable=true)=>ok(`validation rejects: ${label}`,validateCourse(def,{playable}).some(m=>re.test(m)),validateCourse(def,{playable}).join(' | ').slice(0,90));
 const fin=[{gap:2,width:6,role:'finish'}];
 bad('step without gap',mk([{width:2},...fin]),/gap/);
 bad('non-positive width',mk([{gap:2,width:0},...fin]),/width/);
 bad('unknown heading',mk([{gap:2,width:2,heading:'NE'},...fin]),/heading/);
 bad('unknown turn',mk([{gap:2,width:2,turn:'up'},...fin]),/turn/);
 bad('turn and heading together',mk([{gap:2,width:2,turn:'left',heading:'E'},...fin]),/not both/);
 bad('unknown surface',mk([{gap:2,width:2,surface:'lava'},...fin]),/surface/);
 bad('unknown role',mk([{gap:2,width:2,role:'boss'},...fin]),/role/);
 bad('unknown obstacle kind',mk([{gap:2,width:2,obstacles:[{kind:'spike',length:1}]},...fin]),/kind/);
 bad('gap obstacle with no length on a zero gap',mk([{gap:0,width:2,obstacles:[{kind:'wall'}]},...fin]),/length/);
 bad('duplicate ids',mk([{id:'x',gap:2,width:2},{id:'x',gap:2,width:2},...fin]),/duplicate id/);
 bad('no finish',mk([{gap:2,width:2}]),/exactly one finish/);
 bad('two finishes',mk([...fin,...fin]),/exactly one finish/);
 bad('bad medals',mk(fin,{medals:[1,2,3]}),/medals/);
 bad('unknown category',mk(fin,{category:'party'}),/category/);
 bad('unknown volume kind',{...base,sections:[{id:'a',steps:fin,volumes:[{kind:'lava',x:0,y:0,z:0,width:1,depth:1}]}]},/volume/);
 bad('empty sections',{...base,sections:[]},/sections/);
 const set=validateCourseSet([{...mk(fin),id:'a',requires:['b']},{...mk(fin),id:'b',requires:['a']},{...mk(fin),id:'c',requires:['zzz']},{...mk(fin),id:'c'}]);
 ok('course set rejects requires cycles, unknown requirements and duplicate ids',/cycle/.test(set.join())&&/unknown course "zzz"/.test(set.join())&&/duplicate course id/.test(set.join()));
 ok('buildCourse throws CourseError listing every problem',(()=>{try{buildCourse(mk([{width:2},{gap:-1,width:0}]));return false}catch(e){return e instanceof CourseError&&e.errors.length>=3}})());
 ok('normalizeCourse keeps geometry data untouched and fills UI aliases',(()=>{const d=mk(fin);const n=normalizeCourse(d);return n.sections===d.sections&&n.diff==='Beginner'&&n.est==='1 min'})());}

// ── technique tags + drill metadata (additive; existing courses carry neither) ──
{const fin=[{gap:2,width:6,role:'finish'}],c=mk(fin);
 const badT=(label,def,re)=>ok(`validation rejects: ${label}`,validateCourse(def,{playable:true}).some(m=>re.test(m)),validateCourse(def,{playable:true}).join(' | ').slice(0,90));
 ok('technique registry: unique ids, known families, every prerequisite exists',new Set(TECHNIQUE_IDS).size===TECHNIQUE_IDS.length&&TECHNIQUES.every(t=>TECHNIQUE_FAMILIES.includes(t.family)&&t.requires.every(r=>TECHNIQUE_IDS.includes(r))));
 ok('technique registry: prerequisite graph is acyclic',(()=>{const st={},visit=id=>{if(st[id]===2)return true;if(st[id]===1)return false;st[id]=1;const t=TECHNIQUES.find(x=>x.id===id);if(!t||!t.requires.every(visit))return false;st[id]=2;return true};return TECHNIQUE_IDS.every(visit)})());
 ok('courses without techniques/drill still validate',validateCourse(c,{playable:true}).length===0);
 ok('technique tags validate',validateCourse({...c,techniques:['sprint','neo-1']},{playable:true}).length===0);
 badT('unknown technique',{...c,techniques:['nope']},/unknown technique/);
 badT('duplicate technique',{...c,techniques:['sprint','sprint']},/duplicate technique/);
 badT('techniques must be an array',{...c,techniques:'sprint'},/must be an array/);
 ok('drill metadata validates',validateCourse({...c,techniques:['sprint'],drill:{objective:'clear the gap',attempts:10,resetTo:'checkpoint',success:'land on the far platform',fail:['fell','touched the ground']}},{playable:true}).length===0);
 badT('drill attempts must be >= 1',{...c,drill:{attempts:0}},/attempts/);
 badT('drill resetTo must be start|checkpoint',{...c,drill:{resetTo:'middle'}},/resetTo/);
 badT('drill fail must be an array of strings',{...c,drill:{fail:'fell'}},/drill\.fail/);
 badT('drill must be an object',{...c,drill:['x']},/drill/);
 ok('normalizeCourse defaults techniques to [] without touching geometry',(()=>{const n=normalizeCourse(c);return Array.isArray(n.techniques)&&n.techniques.length===0&&n.sections===c.sections})());}

console.log(`\n${pass} passed, ${fail} failed (course tests)`);
process.exit(fail?1:0);
