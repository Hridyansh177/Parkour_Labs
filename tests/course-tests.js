// Course architecture tests: schema, builder, legacy adapter, geometry regression, physics sanity on built geometry.
// Run: npm test   (or: node tests/course-tests.js)
import fs from 'node:fs';
import {COURSES,build,buildCourse,validateCourse,validateCourseSet,fromLegacy} from '../src/courses.js';
import {HEADINGS,MECHANIC_STATUS,CourseError,normalizeCourse} from '../src/course-builder.js';
import {TECHNIQUES,TECHNIQUE_IDS,TECHNIQUE_FAMILIES} from '../src/techniques.js';
import {isLegacyCourse} from '../src/course-legacy.js';
import {createState,tick,bounds} from '../src/physics.js';
import {createRuntime as rooftopRuntime} from '../src/mechanics.js';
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

const {MAIN_ROUTES}=await import('../src/courses.js');
ok('campaign has 20 independent, valid routes',MAIN_ROUTES?.length===20&&validateCourseSet(MAIN_ROUTES).length===0);
if(MAIN_ROUTES){
 const worlds=MAIN_ROUTES.map(buildCourse);
 const ranks=['Beginner','Intermediate','Advanced','Expert','Master'];
 ok('Campaign difficulty rises by chapter',MAIN_ROUTES.every((c,i)=>c.difficulty===ranks[Math.floor(i/4)]&&c.diff===c.difficulty));
 const order=MAIN_ROUTES.map(c=>c.id.replace(/^route-(city-)?/,''));
 ok('Teach bounce, low ceilings and ice before the technical chains',
  order.indexOf('spring')<4&&order.indexOf('tunnel')<order.indexOf('duct')&&
  order.indexOf('spillway')<order.indexOf('skate')&&order.indexOf('skate')<order.indexOf('drift'));

 const forks=MAIN_ROUTES.filter(c=>c.shortcut);
 const lines=MAIN_ROUTES.filter(c=>!c.shortcut);
 ok('15 single-route stages have one shared checkpoint each and no shortcut landing',lines.length===15&&lines.every(c=>{
   const w=buildCourse(c);
   return c.id.startsWith('route-city-')&&w.checkpoints.length===1&&!w.solids.some(p=>p.id==='cut')&&
     w.solids[c.finishStep]===w.finish;
 }));
 ok('single-route stages have clear standing room and non-intersecting geometry',lines.every(c=>{
   const {solids,start,checkpoints}=buildCourse(c);
   return solids.every((a,i)=>solids.slice(i+1).every(b=>!overlap(a,b)))&&[start,...checkpoints].every(p=>
     solids.every(b=>!overlap(b,{x:p.x,y:p.y+1.8,z:p.z,w:.6,d:.6,th:1.8})));
 }));
 ok('each chapter has a marked shortcut and one shared checkpoint',forks.length===5&&
   [0,4,8,12,16].every(i=>MAIN_ROUTES.slice(i,i+4).some(c=>c.shortcut))&&forks.every(c=>{
     const w=buildCourse(c),{from,to}=c.shortcut;
     return w.checkpoints.length===1&&w.decor.length&&w.solids.some(p=>p.id==='cut')&&
       to>from+2&&!w.solids.slice(from+1,to).some(p=>p.t==='cp');
   }));
 ok('distinct geometry and fresh records',new Set(worlds.map(w=>JSON.stringify(w.solids.map(p=>[p.x,p.y,p.z,p.w,p.d,p.t])))).size===20&&MAIN_ROUTES.every(c=>c.id.startsWith('route-')&&c.objective));
 ok('each route has a checkpoint and a finish',worlds.every(w=>w.checkpoints.length&&w.finish));
 ok('campaign uses climbing, interaction, crouch tunnels, ice and slime',worlds.some(w=>w.volumes.length)&&worlds.some(w=>w.interactives.length)&&
   worlds.some(w=>w.solids.some(p=>p.kind==='ceiling'&&p.y-p.th===1.5))&&['ice','slime'].every(t=>worlds.some(w=>w.solids.some(p=>p.t===t))));
}
const {ROOFTOP}=await import('../src/courses.js');
ok('Rooftop Escape is a standalone playable prototype',ROOFTOP?.id==='pilot-rooftop'&&!validateCourse(ROOFTOP,{playable:true}).length&&!MAIN_ROUTES.includes(ROOFTOP));
if(ROOFTOP){
 const {solids:s,checkpoints,volumes}=buildCourse(ROOFTOP),{from,to,finish}=ROOFTOP.shortcut;
 const sill=s.find(p=>p.id==='cut');
 ok('rooftop shortcut is a one-block landing around a pillar blocking the straight line',
   sill.w===1&&sill.d===1&&s.some(p=>p.kind==='wall'&&p.x===sill.x&&p.y>sill.y+1&&
     p.z+p.d/2>=sill.z-.5&&p.z-p.d/2<s[from].z));
 ok('one shared balcony, two awnings and a separate shortcut to the same roof',checkpoints.length===1&&s[from].t==='cp'&&to===from+3&&s[to].id==='roof'&&s.some(p=>p.id==='cut'));
 ok('one finish after both paths and a return ladder below the shortcut',s[finish].t==='finish'&&s.filter(p=>p.t==='finish').length===1&&volumes.length===2&&s.some(p=>p.id==='recovery'));
 ok('rooftop solids do not intersect',s.every((a,i)=>s.slice(i+1).every(b=>!overlap(a,b))));
 ok('standing room at spawn',!s.some(p=>overlap(p,{x:0,y:1.8,z:0,w:.6,d:.6,th:1.8})));
 // Continuous inputs only. Carry momentum from each landing into the next jump.
 function replay(line,checkpoint){
  const rt=rooftopRuntime(buildCourse(ROOFTOP)),p=s[checkpoint?from:0],player=createState(p.x,p.y+.01,p.z);
  const seen=new Set();let ticks=0;
  function move(x,z,jump,f){
   tick(player,{yaw:Math.atan2(player.x-x,player.z-z),f,sprintKey:true,jump},rt.world,undefined,rt.env);
   rt.tick();ticks++;
   if(player.ground&&player.on)seen.add(player.on.id);
  }
  function aim(x,z,takeoff=-1,climb=false){
   for(let i=0;i<100;i++){
    const far=Math.hypot(x-player.x,z-player.z)>.35;
    if(!far&&player.ground)return;
    move(x,z,i===takeoff||climb&&!!player.ladder,far);
   }
  }
  if(checkpoint){for(let i=0;i<3;i++)move(1,-20,false,false)}
  else{aim(-2,-3);aim(-2,-8);aim(1,-14,7);aim(1,-20,-1,true)}
  if(line==='miss'){aim(6,-18);aim(4,-19);aim(1,-19,-1,true);aim(1,-20)}
  if(line==='safe'){aim(4,-25,4);aim(10,-25,4);aim(12,-20,4)}
  else{aim(6.5,-19,5);aim(12,-20,2)}
  aim(12,-14,4);aim(9,-9,6);aim(5,-5,3);aim(1,0,4);aim(-6,-4,6);
  const path=line==='safe'?['awning-west','awning-east']:line==='miss'?['recovery','cut']:['cut'];
  ok('rooftop '+line+' from '+(checkpoint?'checkpoint':'spawn'),player.on?.t==='finish'&&
    ['balcony',...path,'roof','canopy'].every(id=>seen.has(id)),ticks+' ticks');
  return ticks;
 }
 for(const cp of [false,true]){
  const safe=replay('safe',cp),cut=replay('cut',cp);
  ok('shortcut saves time from '+(cp?'checkpoint':'spawn'),cut<safe);
  replay('miss',cp);
 }
}
// Each entry gives the tick to jump after reaching the previous target. -1 means run.
// Checkpoint runs start at rest, so a few takeoffs need different timing.
const takeoffs={
 beacon:[-1,-1,-1,2,2,4,0,0,3,3,0,1],duct:[-1,-1,-1,1,-1,-1,6,8,4,3,4,2],
 delta:[7,3,2,1,2,2,0,1,5,6,4,2,3,1],spring:[-1,-1,1,-1,-1,3,4],
 tunnel:[11,17,5,4,13,4,2,11,9,4],skate:[7,0,2,3,5,0,0,19,0,8,0,1,6,0,3,2,0],corner:[6,0,1,3,5,0,1,1,2,0],
 vault:[-1,-1,7,3,7,-1,4,7,-1,3,3,2,13],
 wire:[-1,-1,-1,5,-1,-1,11,5,-1,4,0,2,5,4],
 freight:[-1,17,8,6,11,4,3,7,6,-1,-1,-1,18,8,4],
 pinch:[-1,8,4,4,14,7,6,6,4,-1,6,5,4],
 drift:[7,2,6,3,1,4,0,4,0,4,3,1,5,6,1,4,0,0,4,2,0,1],
 relay:[-1,-1,9,3,-1,-1,-1,8,3,-1,-1,9,2,-1,5,4],
 thaw:[6,5,2,2,0,9,-1,4,4,1,4,2,2,5,2,5],
 spire:[12,4,5,3,7,4,3,6,7,15,4,4,6,4,4,3,2,2,11],
 switchback:[14,7,3,6,4,6,3,5,7,3,8,7,7,7,3,7,7,5,3,11,12],
 summit:[7,3,0,6,0,2,6,5,-1,-1,5,3,11,1,6,3,4,5,4,0,1]
};
function cityRun(c,reset,cut=false,interact=true){
 const id=c.id.split('-').at(-1),w=buildCourse(c),rt=rooftopRuntime(w),path=w.solids;
 const cp=path.indexOf(w.checkpoints[0]),start=reset?cp:0,p=path[start],s=createState(p.x,p.y+.01,p.z);
 let ticks=0;
 function drive(x,z,jump=false,sneak=false,walk=false,forward=true){
  const yaw=Math.atan2(s.x-x,s.z-z);
  if(interact&&id==='vault'&&rt.prompt(s,yaw,-.85)?.action==='close')rt.interact(s,yaw,-.85);
  const ev=tick(s,{yaw,f:forward,sprintKey:!walk,jump,sneak},rt.world,undefined,rt.env);
  rt.tick();ticks++;return ev;
 }
 function aim(x,z,delay=-1,target=null,climb=false,sneak=false){
  for(let t=0;t<125;t++){
   const far=Math.hypot(s.x-x,s.z-z)>.34;
   if(!far&&s.ground&&(!target||s.on?.id===target.id))return true;
   // Hold the outside line until the player clears the lighthouse wall.
   if(id==='thaw'&&target?.id==='main.p10'&&s.x<22.28)drive(22.8,-28.1,t===delay);
   else if(id==='thaw'&&target?.id==='main.p12'&&s.z< -21.2)drive(22.65,-20.5,t===delay);
   else drive(x,z,t===delay||climb&&!!s.ladder,sneak,!target,far);
  }
  return false;
 }
 const restart=reset&&{
  beacon:[7,0,3,3,0,1],duct:[-1,-1,5,8,4,3,3,3],delta:[3,0,1,5,6,4,2,3,1],
  spring:[-1,-1,5,4],tunnel:[13,12,2,2,10,9,4],skate:[19,0,7,1,1,6,0,3,3,0],corner:[7,0,1,1,2,0],
  summit:[4,6,-1,-1,4,4,11,1,6,3,4,5,4,0,1]}[id];
 if(reset)for(let k=0;k<4;k++)drive(p.x,p.z,false,false,false,false);
 for(let i=start+1;i<=(c.finishStep||c.shortcut.finish);i++){
  if(cut&&i===c.shortcut.from+1)i=c.shortcut.to-1;
  const orange=cut&&i===c.shortcut.to-1;
  const b=orange?path[c.shortcut.finish+1]:path[i],a=cut&&i===c.shortcut.to?path[c.shortcut.finish+1]:path[i-1];
  if(id==='thaw'&&i===10&&!aim(20.6,-28.1))return false;
  if(id==='thaw'&&i===12&&!aim(22.9,-21.25))return false;
  if(id==='wire'){
   const bend={2:[0,-9.5],3:[8,-9.5],9:[30,-22],12:[27,-6.2]}[i];
   if(bend&&!aim(...bend))return false;
  }
  if(id==='corner'){
   if(i===2)aim(.88,-8);
   if(i===6)aim(17,-17.88);
   if(i===9)aim(22.6,-26.6);
  }
  if(b.t==='slime'){
   const turn=id==='spring'?(i===1?14:reset?10:8):id==='relay'||id==='freight'?10:6;
   let bounced=false;
   for(let t=0;t<60;t++){
    const target=t>=turn?path[i+1]:b;
    if(drive(target.x,target.z).bounced){bounced=true;break}
   }
   if(!bounced)return false;
   continue;
  }
  const offset=id==='corner'&&i===2?.7:0,dz=id==='corner'&&i===6?-.7:0;
  const delay=restart?restart[i-start-1]:orange?(id==='freight'?10:7):takeoffs[id][i-1];
  const duck=id==='vault'&&i===1||id==='duct'&&[1,2,5].includes(i)||id==='freight'&&i===12;
  if(!aim(b.x+offset,b.z+dz,delay,b,b.y-a.y>1.25&&a.t!=='slime',duck))return false;
 }
 return s.on?.t==='finish'&&ticks;
}
for(const c of MAIN_ROUTES.filter(c=>c.finishStep)){
 const full=cityRun(c,false),restart=cityRun(c,true);
 ok(c.name+' main route reaches gold',full>0&&full<=c.medals[2]*20);
 ok(c.name+' continuous clear from spawn and checkpoint',!!full&&!!restart,full+' / '+restart+' ticks');
}

// Regression for jumps that bypass a whole section. Probe the facing edges at sprint speed.
function directSkip(c,from,to){
 const w=buildCourse(c),rt=rooftopRuntime(w),a=w.solids[from],b=w.solids[to];
 const edge=(center,goal,size)=>center+Math.max(.35-size/2,Math.min(size/2-.35,goal-center));
 const x=edge(a.x,b.x,a.w),z=edge(a.z,b.z,a.d),yaw=Math.atan2(x-b.x,z-b.z);
 const ux=-Math.sin(yaw),uz=-Math.cos(yaw);
 for(const offset of [0,.22,-.23])for(const side of [0,.85,-.85]){
  const s=createState(x+ux*(.35+offset)+uz*side,a.y,z+uz*(.35+offset)-ux*side);
  if(Math.abs(s.x-a.x)>a.w/2+.29||Math.abs(s.z-a.z)>a.d/2+.29)continue;
  Object.assign(s,{ground:true,on:a,vx:ux*.28,vz:uz*.28,sprint:true});
  for(let i=0;i<35;i++){
   tick(s,{yaw:Math.atan2(s.x-b.x,s.z-b.z),f:true,jump:i===0,sprintKey:true},rt.world,undefined,rt.env);
   if(s.ground){if(s.on===b)return true;break}
  }
 }
 return false;
}
for(const [id,pairs] of Object.entries({
 relay:[[2,9],[2,8],[3,8],[3,9],[4,7],[4,8]],beacon:[[0,8]],delta:[[0,7],[0,8]],
 duct:[[0,3]],spring:[[2,4],[2,5]],wire:[[6,10],[7,10]],thaw:[[1,4]]
})){
 const c=MAIN_ROUTES.find(c=>c.id==='route-city-'+id);
 ok(c.name+' blocks known section skips',pairs.every(([a,b])=>!directSkip(c,a,b)));
}
const dock=MAIN_ROUTES[0],harbour=buildCourse(dock),fork=dock.shortcut;
ok('Dockside blocks the original one-jump win',!directSkip(dock,0,fork.finish));
ok('Dockside keeps the checkpoint beyond both approaches and a separate finish pier',
 dock.id!=='route-quay'&&harbour.checkpoints[0]===harbour.solids[fork.to]&&
 Math.hypot(harbour.finish.x,harbour.finish.z)>35&&harbour.solids.find(p=>p.id==='cut').w===1);
function dockRun(start,line,delays){
 const path=harbour.solids,p=path[start],s=createState(p.x,p.y+.01,p.z),rt=rooftopRuntime(harbour);
 let ticks=0;
 for(const [j,n] of line.entries()){
  const b=path[n];
  for(let i=0;i<60;i++){
   const far=Math.hypot(s.x-b.x,s.z-b.z)>.34;
   if(!far&&s.ground&&s.on===b)break;
   tick(s,{yaw:Math.atan2(s.x-b.x,s.z-b.z),f:far,jump:i===delays[j],sprintKey:true},rt.world,undefined,rt.env);
   rt.tick();ticks++;
  }
  if(!s.ground||s.on!==b)return false;
 }
 return s.on===harbour.finish&&ticks;
}
const home=[9,10,11,12,13,14];
const pier=dockRun(0,[1,2,3,4,5,6,7,8,...home],[14,0,2,4,0,0,3,4,-1,2,4,0,2,2]);
const crate=dockRun(0,[1,2,3,15,8,...home],[14,0,3,8,1,-1,3,7,0,2,3]);
ok('Dockside main route earns gold without the crate',pier&&pier<=dock.medals[2]*20);
ok('Dockside shortcut saves time and rejoins on deck',crate&&crate<pier);
ok('Dockside checkpoint can walk the gangplank and finish',!!dockRun(8,home,[-1,2,8,0,2,2]));
ok('Dockside prevents skipping either half',!directSkip(dock,3,8)&&!directSkip(dock,8,14));
const dockSave={done:{'route-quay':true},clean:{'route-quay':true},best:{'route-quay':1.1}};
const pageSource=fs.readFileSync(new URL('../src/game-state.js',import.meta.url),'utf8');
const carry=pageSource.match(/function carryDocksideClear\(p\)\{[^}]+\}/)?.[0];
if(carry)new Function('p',carry+';carryDocksideClear(p)')(dockSave);
ok('Dockside carries completion and clean status without importing incompatible times',
 dockSave.done[dock.id]&&dockSave.clean[dock.id]&&!dockSave.best[dock.id]&&dockSave.best['route-quay']===1.1);
const {harbourScene}=await import('../src/harbour.js');
for(const detailed of [false,true]){
 const boxes=[];
 harbourScene((...args)=>boxes.push(args),detailed);
 ok('Harbour scenery stays bounded and clear of landings, detail '+detailed,
  boxes.length>20&&boxes.length<=(detailed?220:90)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   harbour.solids.every(p=>y+h<=p.y||y>=p.y+3.5||Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const beacon=MAIN_ROUTES.find(c=>c.id==='route-city-beacon'),tower=buildCourse(beacon);
ok('Beacon climbs to the summit, crosses inside, then descends to a sea-level pier',
 beacon.finishStep>=12&&tower.checkpoints[0].y===8&&tower.finish.y===0&&
 tower.solids.some(p=>p.kind==='ceiling'&&p.x===0&&p.z===-20)&&tower.decor.length>0);
ok('Beacon blocks the old balcony cut and direct jumps to the pier',
 !directSkip(beacon,2,4)&&[0,1,2,3,4,5,6,7,8].every(i=>!directSkip(beacon,i,beacon.finishStep)));
ok('Beacon is goldable from spawn without a shortcut',cityRun(beacon,false)>0&&cityRun(beacon,false)<=beacon.medals[2]*20);
const {beaconScene,archiveBeacon}=await import('../src/beacon.js');
const oldTower={best:{[beacon.id]:10},done:{[beacon.id]:true},clean:{[beacon.id]:true},splits:{[beacon.id]:{time:10,times:[4]}}};
archiveBeacon(oldTower);
ok('Beacon keeps clears and archives previous splits and times',oldTower.done[beacon.id]&&oldTower.clean[beacon.id]&&
 oldTower.best[beacon.id]===undefined&&oldTower.best[beacon.id+'@v1']===10&&
 !oldTower.splits[beacon.id]&&oldTower.splits[beacon.id+'@v1'].time===10);
oldTower.best[beacon.id]=17;archiveBeacon(oldTower);
ok('Beacon keeps new times on reload',oldTower.best[beacon.id]===17);
for(const detail of [false,true]){
 const boxes=[];
 beaconScene((...b)=>boxes.push(b),detail);
 ok('Beacon scenery is bounded and leaves the route clear, detail '+detail,
  boxes.length>20&&boxes.length<=(detail?190:85)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   tower.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y||y>=p.y+3||
   Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const vent=MAIN_ROUTES.find(c=>c.id==='route-city-duct'),roofs=buildCourse(vent);
const lowDucts=roofs.solids.filter(p=>p.kind==='ceiling'&&p.y-p.th===1.5);
ok('Vent Crawl shortens the low elbow and second duct but keeps both crouch sections',
 lowDucts.length===3&&lowDucts.reduce((a,p)=>a+p.w*p.d,0)<34);
ok('Vent Crawl exits onto an exposed span and climbs the roofs',
 vent.finishStep>=12&&roofs.finish.y>=2&&roofs.decor.length>=3&&
 roofs.solids.some(p=>p.kind==='platform'&&p.w===2&&p.d>=5));
ok('Vent Crawl protects the exit from the checkpoint and early finish jumps',
 !directSkip(vent,4,6)&&Array.from({length:vent.finishStep-2},(_,i)=>i).every(i=>!directSkip(vent,i,vent.finishStep)));
const ventTime=cityRun(vent,false);
ok('Vent Crawl gold is reachable via the intended route',ventTime&&ventTime<=vent.medals[2]*20);
const {ventScene,archiveVent}=await import('../src/vent.js');
const ventSave={best:{[vent.id]:12},done:{},clean:{[vent.id]:true},splits:{[vent.id]:{time:12,times:[7]}}};
archiveVent(ventSave);
ok('Vent preserves clears and retires old race data',ventSave.done[vent.id]&&ventSave.clean[vent.id]&&
 ventSave.best[vent.id]===undefined&&ventSave.best[vent.id+'@v1']===12&&
 !ventSave.splits[vent.id]&&ventSave.splits[vent.id+'@v1'].time===12);
ventSave.best[vent.id]=19;archiveVent(ventSave);
ok('Vent keeps new times after reload',ventSave.best[vent.id]===19);
for(const detail of [false,true]){
 const boxes=[];
 ventScene((...b)=>boxes.push(b),detail);
 for(const pad of [...roofs.checkpoints,roofs.finish]){
  const supports=boxes.filter(([x,,z])=>x===pad.x&&z===pad.z);
  ok('Vent trim stays beneath '+pad.t+', detail '+detail,
   supports.length>0&&supports.every(([,y,,w,h])=>y+h<=pad.y-pad.th+1e-8));
 }
 ok('Vent scenery is bounded and leaves both ducts clear, detail '+detail,
  boxes.length>25&&boxes.length<=(detail?200:90)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   roofs.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y+.025||y>=p.y+3||
   Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const delta=MAIN_ROUTES.find(c=>c.id==='route-city-delta'),river=buildCourse(delta);
ok('River Delta keeps a bent narrow crossing and finishes on the high bank',
 delta.finishStep>=13&&river.finish.y>=2&&river.decor.length>=3&&
 river.solids.some(p=>p.w<=1.5&&p.d>=5)&&river.solids.some(p=>p.d<=1.5&&p.w>=5));
ok('River Delta blocks the old stepping stone bypasses',!directSkip(delta,2,4)&&!directSkip(delta,3,5));
ok('River Delta protects the crossing and the waterfall approach',
 Array.from({length:delta.finishStep-2},(_,i)=>i).every(i=>!directSkip(delta,i,delta.finishStep))&&
 !directSkip(delta,5,8)&&!directSkip(delta,5,9));
const riverTicks=cityRun(delta,false);
ok('River Delta main line reaches gold',riverTicks&&riverTicks<=delta.medals[2]*20);
const {deltaScene,archiveDelta}=await import('../src/delta.js');
const savedRiver={best:{[delta.id]:8},done:{},clean:{[delta.id]:true},splits:{[delta.id]:{time:8,times:[4]}}};
archiveDelta(savedRiver);
ok('River Delta preserves clears and retires old times and splits',savedRiver.done[delta.id]&&savedRiver.clean[delta.id]&&
 savedRiver.best[delta.id]===undefined&&savedRiver.best[delta.id+'@v1']===8&&
 !savedRiver.splits[delta.id]&&savedRiver.splits[delta.id+'@v1'].time===8);
savedRiver.best[delta.id]=14;archiveDelta(savedRiver);
ok('River Delta retains new times on reload',savedRiver.best[delta.id]===14);
for(const detail of [false,true]){
 const boxes=[];
 deltaScene((...b)=>boxes.push(b),detail,river.solids);
 ok('Delta scenery stays bounded and clear of course faces, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   river.solids.every(p=>y+h<=p.y-(p.th||1)+1e-8||y>=p.y+4||
   Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const {routeGuide,routePaint,archiveCampaignRoutes}=await import('../src/route-guide.js');
for(const c of MAIN_ROUTES){
 const w=buildCourse(c),guide=routeGuide(c),springWall=c.id==='route-city-spring';
 const paint=routePaint(w.decor,springWall),v=paint.positions;
 ok(c.name+' guidance covers both starts and forks',guide.length===(c.finishStep||c.shortcut.finish)&&
  guide.every(Boolean)&&guide[0]!==guide[w.solids.indexOf(w.checkpoints[0])]&&
  (!c.shortcut||guide.cut&&w.decor.some(d=>d.color==='#ff852e')));
 const supported=(x,y,z)=>w.solids.some(p=>Math.abs(x-p.x)<=p.w/2+.001&&Math.abs(z-p.z)<=p.d/2+.001&&Math.abs(y-p.y)<.08)||
  springWall&&(Math.abs(z+9.4)<.02||Math.abs(z+19.4)<.02)&&w.solids.some(p=>p.kind==='block'&&
   Math.abs(x-p.x)<=p.w/2&&Math.abs(z-p.z)<=p.d/2+.12&&y<=p.y&&y>=p.y-p.th);
 ok(c.name+' painted arrows stay on surfaces in one buffer',v.length===paint.colors.length*3&&
  paint.indices.length===w.decor.length*18&&paint.indices.every(i=>i>=0&&i<paint.colors.length)&&
  paint.colors.every((color,i)=>Number.isInteger(color)&&supported(v[i*3],v[i*3+1],v[i*3+2])));
}
const previous={done:{},best:{other:3},clean:{},splits:{}};
for(const {id} of MAIN_ROUTES){
 previous.best[id]=14;previous.splits[id]={time:14};previous.clean[id]=true;
 previous.best[id+'@v1']=20;
}
archiveCampaignRoutes(previous,MAIN_ROUTES);
ok('All new routes separate previous records while preserving clears and clean runs',
 previous.best.other===3&&MAIN_ROUTES.every(({id,boardId})=>boardId===id+'-v5'&&
  previous.done[id]&&previous.clean[id]&&previous.best[id+'@v1']===20&&
  previous.best[id+'@pre5']===14&&previous.splits[id+'@pre5'].time===14&&!previous.best[id]&&!previous.splits[id]));
previous.best[dock.id]=17;
archiveCampaignRoutes(previous,MAIN_ROUTES);
ok('New records survive reload',previous.best[dock.id]===17&&previous.best[dock.id+'@pre5']===14);
const spill=MAIN_ROUTES.find(c=>c.id==='route-spillway'),aqueduct=buildCourse(spill);
function oldSpillwaySkip(){
 const s=createState(0,.01,0),rt=rooftopRuntime(aqueduct);
 for(let i=0;i<90;i++){
  const yaw=i<25?0:Math.atan2(s.x+7,s.z+15);
  tick(s,{yaw,f:true,jump:i===43,sprintKey:true},rt.world,undefined,rt.env);
  rt.tick();
  if(s.ground&&s.on===aqueduct.finish)return true;
 }
 return false;
}
ok('Spillway blocks the old first-ice finish from spawn',!oldSpillwaySkip());
ok('Spillway separates the opening ice from the finish',!directSkip(spill,1,spill.shortcut.finish));
ok('Spillway descends through multiple channels and ends on an ice launch',
 aqueduct.solids.filter(p=>p.t==='ice').length>=3&&aqueduct.finish.y<0&&
 aqueduct.solids[spill.shortcut.finish-1].t==='ice');
function spillwayRun(start,line,takeoffs){
 const p=aqueduct.solids[start],s=createState(p.x,p.y+.01,p.z),rt=rooftopRuntime(aqueduct);
 let ticks=0;
 for(const [j,n] of line.entries()){
  const b=aqueduct.solids[n];
  if(!b)return false;
  for(let i=0;i<60;i++){
   const far=Math.hypot(s.x-b.x,s.z-b.z)>.34;
   if(!far&&s.ground&&s.on===b)break;
   tick(s,{yaw:Math.atan2(s.x-b.x,s.z-b.z),f:far,jump:i===takeoffs[j],sprintKey:true},rt.world,undefined,rt.env);
   rt.tick();ticks++;
  }
  if(!s.ground||s.on!==b)return false;
 }
 return s.on===aqueduct.finish&&ticks;
}
const channels=[1,2,3,4,5,6,7,8],bridge=[14,15,16,17,18,19,20,21];
const homeIce=[6,0,4,0,6,0,5,0];
const outside=spillwayRun(0,[...channels,9,10,11,12,13,...bridge],[6,1,4,0,9,1,3,-1,5,2,1,1,1,4,0,3,0,6,0,6,0]);
const inside=spillwayRun(0,[...channels,22,13,...bridge],[6,1,4,0,8,1,0,1,11,1,5,0,3,0,6,0,6,0]);
ok('Spillway outer bend reaches gold',outside&&outside<=spill.medals[2]*20);
ok('Spillway precision cut lands on the post and saves time',inside&&inside<outside&&aqueduct.solids[22].id==='cut');
ok('Spillway both lines share a restartable checkpoint',aqueduct.checkpoints[0]===aqueduct.solids[13]&&!!spillwayRun(13,bridge,homeIce));
ok('Spillway final launch needs a jump',!spillwayRun(13,bridge,[...homeIce.slice(0,-1),-1]));
const {spillwayScene,archiveSpillway}=await import('../src/spillway.js');
const savedDam={best:{[spill.id]:2.8},done:{},clean:{[spill.id]:true},splits:{[spill.id]:{time:2.8,times:[1]}}};
archiveSpillway(savedDam);
ok('Spillway retains clears and archives old PB and splits',savedDam.done[spill.id]&&savedDam.clean[spill.id]&&
 savedDam.best[spill.id]===undefined&&savedDam.best[spill.id+'@v1']===2.8&&
 !savedDam.splits[spill.id]&&savedDam.splits[spill.id+'@v1'].time===2.8);
savedDam.best[spill.id]=18;archiveSpillway(savedDam);
ok('Spillway keeps post-redesign times',savedDam.best[spill.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 spillwayScene((...b)=>boxes.push(b),detail,aqueduct.solids);
 ok('Aqueduct scenery is bounded and clear of ice and stone, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   aqueduct.solids.every(p=>y+h<=p.y-(p.th||1)+1e-8||y>=p.y+4||
   Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const spring=MAIN_ROUTES.find(c=>c.id==='route-city-spring'),well=buildCourse(spring);
ok('Spring Well prevents the spawn jump around the first bounce',!directSkip(spring,0,2));
ok('Spring Well prevents the checkpoint jump around the second bounce',!directSkip(spring,3,5));
ok('Spring Well protects both chambers from landing skips',[[0,3],[0,4],[0,5],[0,6],[0,7],[2,6],[2,7],[3,6],[3,7]]
 .every(([from,to])=>!directSkip(spring,from,to)));
ok('Spring Well has two marked drops with a checkpoint between them',
 well.solids.filter(p=>p.t==='slime').length===2&&well.checkpoints[0]===well.solids[3]&&well.decor.length>=2);
const {springScene,archiveSpring}=await import('../src/spring.js');
const savedWell={best:{[spring.id]:5},done:{},clean:{[spring.id]:true},splits:{[spring.id]:{time:5,times:[2]}}};
archiveSpring(savedWell);
ok('Spring Well retains clears and archives the old races',savedWell.done[spring.id]&&savedWell.clean[spring.id]&&
 savedWell.best[spring.id]===undefined&&savedWell.best[spring.id+'@v1']===5&&
 !savedWell.splits[spring.id]&&savedWell.splits[spring.id+'@v1'].time===5);
savedWell.best[spring.id]=9;archiveSpring(savedWell);
ok('Spring Well keeps new best times on reload',savedWell.best[spring.id]===9);
for(const detail of [false,true]){
 const boxes=[];
 springScene((...b)=>boxes.push(b),detail,well.solids);
 ok('Well scenery keeps both shafts clear, detail '+detail,
  boxes.length>20&&boxes.length<=(detail?180:90)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   well.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||y>=p.y+(p.t==='slime'?14:4)||
   Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const express=MAIN_ROUTES.find(c=>c.id==='route-city-tunnel'),station=buildCourse(express);
const lintels=station.solids.filter(p=>p.kind==='ceiling');
ok('Express uses staggered lintels and marked turns',lintels.length>=4&&
 new Set(lintels.map(p=>p.y-p.th)).size>=2&&station.decor.length>=2);
ok('Express ends with a jump from the train roof to a wide platform',
 express.finishStep>=10&&station.finish.w>=5&&station.finish.d>=5);
ok('Express blocks direct jumps across the tunnels and onto the platform',
 [[0,2],[3,5],[4,6],[5,7]].every(([from,to])=>!directSkip(express,from,to))&&
 Array.from({length:express.finishStep-1},(_,i)=>i).every(i=>!directSkip(express,i,express.finishStep)));
const expressTicks=cityRun(express,false);
ok('Express main line reaches gold',expressTicks&&expressTicks<=express.medals[2]*20);
const {tunnelScene,archiveTunnel}=await import('../src/tunnel.js');
const oldRail={best:{[express.id]:8},done:{},clean:{[express.id]:true},splits:{[express.id]:{time:8,times:[4]}}};
archiveTunnel(oldRail);
ok('Express retains clears and archives the old races',oldRail.done[express.id]&&oldRail.clean[express.id]&&
 oldRail.best[express.id]===undefined&&oldRail.best[express.id+'@v1']===8&&
 !oldRail.splits[express.id]&&oldRail.splits[express.id+'@v1'].time===8);
oldRail.best[express.id]=14;archiveTunnel(oldRail);
ok('Express keeps new times on reload',oldRail.best[express.id]===14);
for(const detail of [false,true]){
 const boxes=[];
 tunnelScene((...b)=>boxes.push(b),detail,station.solids);
 ok('Station scenery clears the jumps and stays bounded, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   station.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
   (y>p.y&&y+h<=p.y+.025)||y>=p.y+4||Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const slalom=MAIN_ROUTES.find(c=>c.id==='route-city-skate'),rinks=buildCourse(slalom);
for(const c of MAIN_ROUTES){
 const ice=buildCourse(c).solids.filter(p=>p.t==='ice');
 if(ice.length)ok(c.name+' uses isolated ice steps',ice.every((p,i)=>p.w===1&&p.d===1&&
  ice.slice(i+1).every(q=>Math.hypot(p.x-q.x,p.z-q.z)>2)));
}
const gates=rinks.solids.filter(p=>p.kind==='block');
ok('Ice Slalom changes gate rhythm on both rinks',gates.length>=6&&
 gates[0].z-gates[1].z!==gates[1].z-gates[2].z&&gates[4].x-gates[3].x!==gates[5].x-gates[4].x);
ok('Ice Slalom blocks the old corner and finish skips',!directSkip(slalom,6,8)&&!directSkip(slalom,15,17));
ok('Ice Slalom has a marked turn and a final ice takeoff',
 rinks.checkpoints[0]===rinks.solids[7]&&rinks.decor.length&&rinks.solids[16].t==='ice'&&rinks.finish===rinks.solids[17]);
const slalomTicks=cityRun(slalom,false);
ok('Ice Slalom main route reaches gold',slalomTicks&&slalomTicks<=slalom.medals[2]*20);
ok('Slalom launch crosses a real gap',rinks.finish.x-rinks.finish.w/2-(rinks.solids[16].x+rinks.solids[16].w/2)>=3);
const {slalomScene,archiveSlalom}=await import('../src/slalom.js');
const oldIce={best:{[slalom.id]:10},done:{},clean:{[slalom.id]:true},splits:{[slalom.id]:{time:10,times:[5]}}};
archiveSlalom(oldIce);
ok('Slalom archives old times and preserves clears',oldIce.done[slalom.id]&&oldIce.clean[slalom.id]&&
 oldIce.best[slalom.id]===undefined&&oldIce.best[slalom.id+'@v1']===10&&
 !oldIce.splits[slalom.id]&&oldIce.splits[slalom.id+'@v1'].time===10);
oldIce.best[slalom.id]=23;archiveSlalom(oldIce);
ok('Slalom keeps new times on reload',oldIce.best[slalom.id]===23);
for(const detail of [false,true]){
 const boxes=[];
 slalomScene((...b)=>boxes.push(b),detail,rinks.solids);
 ok('Slalom marks every gate and keeps the launch clear, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color))&&
  gates.every(g=>boxes.some(([x,y,z])=>y>=3&&Math.abs(x-g.x)<=g.w/2&&Math.abs(z-g.z)<=g.d/2))&&
  boxes.every(([x,y,z,w,h,d])=>y>=4||
   gates.some(g=>Math.abs(x-g.x)+w/2<=g.w/2+.01&&Math.abs(z-g.z)+d/2<=g.d/2+.01)||
   rinks.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||y>p.y&&y+h<=p.y+.025||Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const bell=MAIN_ROUTES.find(c=>c.id==='route-bell'),belfry=buildCourse(bell);
const bellPath=belfry.solids,beam=bellPath[bell.shortcut.finish-1];
ok('Bell Tower crosses the interior below a narrow upper beam',
 bell.shortcut.finish===14&&beam.w>=8&&beam.d<=1.5&&beam.y-bellPath[7].y>=5&&
 Math.abs(beam.x-bellPath[7].x)<1&&Math.abs(beam.z-bellPath[7].z)<=1);
ok('Bell Tower preserves the optional first fork and one shared checkpoint',
 bell.shortcut.from===1&&bell.shortcut.to===5&&belfry.checkpoints[0]===bellPath[6]&&
 bellPath.find(p=>p.id==='cut').y===2);
ok('Bell Tower keeps the passage, beam and landing solids separate',
 bellPath.every((p,i)=>bellPath.slice(i+1).every(q=>!overlap(p,q))));
function towerRun(start,line,takeoffs){
 const p=bellPath[start],s=createState(p.x,p.y+.01,p.z),rt=rooftopRuntime(belfry);
 let ticks=0;
 for(const [j,n] of line.entries()){
  const b=bellPath[n];
  if(!b)return false;
  for(let i=0;i<60;i++){
   const far=Math.hypot(s.x-b.x,s.z-b.z)>.34;
   if(!far&&s.ground&&s.on===b)break;
   tick(s,{yaw:Math.atan2(s.x-b.x,s.z-b.z),f:far,jump:i===takeoffs[j],sprintKey:true},rt.world,undefined,rt.env);
   rt.tick();ticks++;
  }
  if(!s.ground||s.on!==b)return false;
 }
 return s.on===belfry.finish&&ticks;
}
const upperTower=[7,8,9,10,11,12,13,14],rafters=[9,6,3,4,3,3,14];
const bellStairs=towerRun(0,[1,2,3,4,5,6,...upperTower],[9,5,2,2,7,0,5,...rafters]);
const bellCut=towerRun(0,[1,15,5,6,...upperTower],[9,17,6,1,5,...rafters]);
ok('Bell outer climb clears in gold time',bellStairs&&bellStairs<=bell.medals[2]*20);
ok('Bell orange ledge saves time and rejoins before the checkpoint',bellCut&&bellCut<bellStairs&&bellPath[15].id==='cut');
ok('Bell checkpoint crosses the passage and beam',!!towerRun(6,upperTower,[7,8,5,5,4,3,3,14]));
ok('Bell blocks bypasses of the climb and beam',
 Array.from({length:bell.shortcut.finish-1},(_,i)=>i).every(i=>!directSkip(bell,i,bell.shortcut.finish))&&
 !directSkip(bell,1,5)&&!directSkip(bell,6,8));
const {bellScene,archiveBell}=await import('../src/bell.js');
const oldBell={best:{[bell.id]:10},done:{},clean:{[bell.id]:true},splits:{[bell.id]:{time:10,times:[4]}}};
archiveBell(oldBell);
ok('Bell preserves clears and archives the old times and splits',oldBell.done[bell.id]&&oldBell.clean[bell.id]&&
 oldBell.best[bell.id]===undefined&&oldBell.best[bell.id+'@v1']===10&&
 !oldBell.splits[bell.id]&&oldBell.splits[bell.id+'@v1'].time===10);
oldBell.best[bell.id]=15;archiveBell(oldBell);
ok('Bell keeps new times on reload',oldBell.best[bell.id]===15);
for(const detail of [false,true]){
 const boxes=[];
 bellScene((...b)=>boxes.push(b),detail,bellPath);
 ok('Belfry keeps the beam, arch and lower route clear, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   bellPath.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
const windows=MAIN_ROUTES.find(c=>c.id==='route-city-corner'),walk=buildCourse(windows);
for(const [id,x,y,z] of [['first-sill',1,0,-9.5],['first-sill',2,0,-9.5],
                       ['second-sill',18.5,2,-18],['second-sill',18.5,2,-19]]){
 const s=createState(x,y+.2,z);
 for(let i=0;i<12;i++)tick(s,{yaw:0},walk.solids);
 ok('Window Walk supports both halves of '+id+' at '+x+', '+z,s.ground&&s.on?.id===id&&s.y===y);
}
const headers=walk.solids.filter(p=>p.kind==='block'&&p.th===.5);
ok('Window Walk keeps the first window and turns the second across the route',
 headers.some(p=>p.z===-9.5&&p.w===2)&&headers.some(p=>p.d===2&&p.y>4));
ok('Window Walk rises to a rooftop corner and protects the checkpoint',
 windows.finishStep>=10&&walk.finish.y>=3&&walk.decor.length>=2&&!directSkip(windows,3,5));
ok('Window Walk blocks direct jumps around each opening',
 [[0,2],[1,3],[4,6],[5,7]].every(([i,j])=>!directSkip(windows,i,j)));
const windowTicks=cityRun(windows,false);
ok('Window Walk reaches gold from spawn',windowTicks&&windowTicks<=windows.medals[2]*20);
const {windowScene,archiveWindows}=await import('../src/window-walk.js');
const oldWindows={best:{[windows.id]:8},done:{},clean:{[windows.id]:true},splits:{[windows.id]:{time:8}}};
archiveWindows(oldWindows);
ok('Window Walk preserves clears and archives old times and splits',oldWindows.done[windows.id]&&oldWindows.clean[windows.id]&&
 oldWindows.best[windows.id]===undefined&&oldWindows.best[windows.id+'@v1']===8&&
 !oldWindows.splits[windows.id]&&oldWindows.splits[windows.id+'@v1'].time===8);
oldWindows.best[windows.id]=12;archiveWindows(oldWindows);
ok('Window Walk keeps new times on reload',oldWindows.best[windows.id]===12);
for(const detail of [false,true]){
 const boxes=[];
 windowScene((...args)=>boxes.push(args),detail,walk.solids);
 ok('Courtyard keeps landings clear, detail '+detail,
  boxes.length>30&&boxes.length<=(detail?210:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   walk.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(p.x-x)>=(w+p.w)/2||Math.abs(p.z-z)>=(d+p.d)/2)));
}
// The original layout migration and its replay fixtures follow course IDs across chapters.
const redesignedRoutes=['city-vault','city-wire','freight','city-pinch','city-drift','city-relay',
 'city-thaw','city-spire','switchback','city-summit'].map(key=>MAIN_ROUTES.find(c=>c.id==='route-'+key));
for(const c of redesignedRoutes){
 const w=buildCourse(c),n=c.finishStep||c.shortcut.finish;
 const version='-v5';
 ok(c.name+' separates records and marks the route',c.boardId===c.id+version&&w.decor.length>0);
 ok(c.name+' protects checkpoint and finish from direct skips',
  Array.from({length:n-1},(_,i)=>!directSkip(c,i,n)).every(Boolean)&&
  !directSkip(c,w.solids.indexOf(w.checkpoints[0])-1,w.solids.indexOf(w.checkpoints[0])+1));
}
const lateWorld=id=>buildCourse(redesignedRoutes.find(c=>c.id.endsWith('-'+id)));
ok('The Vault has two opposing bridges',new Set(lateWorld('vault').interactives.map(p=>p.hinge)).size===2);
const vault=MAIN_ROUTES.find(c=>c.id==='route-city-vault'),bank=buildCourse(vault);
ok('Vault shutter requires sneaking, then two shorter bridges span different floors',
 bank.solids.some(p=>p.kind==='ceiling'&&p.y-p.th===1.5)&&bank.interactives.length===7&&
 bank.interactives.filter(p=>p.y===9).length===3);
ok('Vault escape starts above the reserve and ends beyond the roof run',
 bank.checkpoints[0]===bank.solids[6]&&bank.finish.y===9&&vault.finishStep===13&&
 [3,4,5].every(i=>bank.solids[i].color===0xffbf38));
ok('Vault protects the ladder, upper hatch and roof turns',
 [[1,3],[4,6],[5,7],[7,9],[8,10],[9,11],[10,12],[11,13]].every(([a,b])=>!directSkip(vault,a,b)));
ok('Vault needs the floor controls both from spawn and after a reset',
 !cityRun(vault,false,false,false)&&!cityRun(vault,true,false,false));
const {archiveVault,vaultScene}=await import('../src/vault.js');
const bankSave={best:{[vault.id]:14,[vault.id+'@v1']:10},done:{},splits:{[vault.id]:{time:14}}};
archiveVault(bankSave);
ok('Vault keeps both earlier records without racing them',bankSave.done[vault.id]&&bankSave.best[vault.id+'@v1']===10&&
 bankSave.best[vault.id+'@v2']===14&&bankSave.splits[vault.id+'@v2'].time===14&&!bankSave.best[vault.id]&&!bankSave.splits[vault.id]);
bankSave.best[vault.id]=18;archiveVault(bankSave);
ok('Vault keeps new runs on reload',bankSave.best[vault.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 vaultScene((...args)=>boxes.push(args),detail);
 ok('Bank interior and skyline leave the route clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?220:105)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   [...bank.solids.filter(p=>p.kind==='platform'),...bank.interactives].every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+(p.w||1))/2||Math.abs(z-p.z)>=(d+(p.d||1))/2)));
}
const crane=MAIN_ROUTES.find(c=>c.id==='route-city-wire'),yard=buildCourse(crane);
ok('Crane mast reaches the cab checkpoint before a narrow offset jib',
 yard.volumes.some(v=>v.kind==='ladder')&&yard.checkpoints[0]===yard.solids[5]&&yard.solids[5].y===6&&
 yard.solids[6].d===1&&yard.solids[7].z-yard.solids[6].z===2);
ok('Crane marks the drop directly over the suspended load',yard.solids[8].y-yard.solids[9].y===6&&
 yard.decor.some(d=>d.kind==='arrow'&&d.from.x===yard.solids[9].x&&d.to.z>d.from.z&&d.from.y>6));
ok('Crane protects the mast, winch, load and dock',crane.finishStep===14&&
 yard.solids.slice(0,14).every((_,i)=>yard.solids.slice(i+2,15).every((p,k)=>!directSkip(crane,i,i+k+2))));
const {craneScene,archiveCrane}=await import('../src/crane.js');
const craneSave={best:{[crane.id]:15,[crane.id+'@v1']:11},done:{},splits:{[crane.id]:{time:15}}};
archiveCrane(craneSave);
ok('Crane preserves prior records and completion',craneSave.done[crane.id]&&craneSave.best[crane.id+'@v1']===11&&
 craneSave.best[crane.id+'@v2']===15&&craneSave.splits[crane.id+'@v2'].time===15&&!craneSave.best[crane.id]&&!craneSave.splits[crane.id]);
craneSave.best[crane.id]=18;archiveCrane(craneSave);
ok('Crane keeps new times on reload',craneSave.best[crane.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 craneScene((...args)=>boxes.push(args),detail);
 ok('Crane cables and dock clear all landings, detail '+detail,
  boxes.length>40&&boxes.length<=(detail?200:100)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   yard.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
const freight=MAIN_ROUTES.find(c=>c.id==='route-freight'),rail=buildCourse(freight),wagons=rail.solids;
ok('Freight Yard forks onto a high roof or a one-block crate and rejoins at the checkpoint',
 freight.shortcut.from===2&&freight.shortcut.to===7&&rail.checkpoints[0]===wagons[7]&&
 wagons[4].y===2&&wagons[5].y===2&&wagons[16]?.id==='cut'&&wagons[16].w===1&&wagons[16].d===1);
ok('Freight protects the roof sequence, bounce and finish from direct jumps',freight.shortcut.finish===15&&
 wagons.slice(0,15).every((_,i)=>wagons.slice(i+2,16).every((p,k)=>!directSkip(freight,i,i+k+2)))&&
 wagons.slice(0,16).every((p,i)=>i===2||i===7||(!directSkip(freight,i,16)&&!directSkip(freight,16,i))));
ok('Freight turns west on the buffer and enters the low boxcar',wagons[10].t==='slime'&&
 wagons[9].y-wagons[10].y===8&&wagons[11].x<wagons[10].x&&wagons[11].y>wagons[10].y&&
 wagons.some(p=>p.kind==='ceiling'&&p.x===wagons[12].x&&p.y-p.th-wagons[12].y===1.5));
const {freightScene,archiveFreight}=await import('../src/freight.js');
const freightSave={best:{[freight.id]:13,[freight.id+'@v1']:12},done:{},splits:{[freight.id]:{time:13}}};
archiveFreight(freightSave);
ok('Freight keeps earlier runs and clears separate from new times',freightSave.done[freight.id]&&
 freightSave.best[freight.id+'@v1']===12&&freightSave.best[freight.id+'@v2']===13&&
 freightSave.splits[freight.id+'@v2'].time===13&&!freightSave.best[freight.id]&&!freightSave.splits[freight.id]);
freightSave.best[freight.id]=18;archiveFreight(freightSave);
ok('Freight keeps new times on reload',freightSave.best[freight.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 freightScene((...args)=>boxes.push(args),detail,wagons);
 ok('Rail yard scenery keeps all landings clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?220:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   wagons.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
ok('Needle Thread has three pairs of slit walls',lateWorld('pinch').solids.filter(p=>p.kind==='block').length===6);
const needle=MAIN_ROUTES.find(c=>c.id==='route-city-pinch'),gorge=buildCourse(needle),ledges=gorge.solids;
ok('Needle Thread rises diagonally through the second slit onto the checkpoint',
 gorge.checkpoints[0]===ledges[5]&&ledges[5].y-ledges[4].y===1&&ledges[4].z-ledges[5].z>3&&
 gorge.decor.some(d=>d.kind==='arrow'&&d.from.y>1&&d.from.y<2&&d.to.x<d.from.x&&d.to.z<d.from.z));
ok('Needle Thread has a standing-height exit and a four-block drop',
 ledges.some(p=>p.kind==='ceiling'&&p.y-p.th-ledges[9].y===2&&p.x===ledges[9].x)&&
 ledges[9].y-ledges[10].y===4&&ledges[9].x===ledges[10].x);
ok('Needle Thread protects all three gates and the catch below the arch',needle.finishStep===13&&
 ledges.slice(0,13).every((_,i)=>ledges.slice(i+2,14).every((p,k)=>!directSkip(needle,i,i+k+2))));
const {needleScene,archiveNeedle}=await import('../src/needle.js');
const needleSave={best:{[needle.id]:14,[needle.id+'@v1']:11},done:{},splits:{[needle.id]:{time:14}}};
archiveNeedle(needleSave);
ok('Needle Thread preserves both earlier records and completion',needleSave.done[needle.id]&&
 needleSave.best[needle.id+'@v1']===11&&needleSave.best[needle.id+'@v2']===14&&
 needleSave.splits[needle.id+'@v2'].time===14&&!needleSave.best[needle.id]&&!needleSave.splits[needle.id]);
needleSave.best[needle.id]=17;archiveNeedle(needleSave);
ok('Needle Thread keeps new times on reload',needleSave.best[needle.id]===17);
for(const detail of [false,true]){
 const boxes=[];
 needleScene((...args)=>boxes.push(args),detail,ledges);
 ok('Canyon scenery clears the route and stays within budget, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   ledges.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
ok('Drift Landing finishes above the starting ice',lateWorld('drift').finish.y===2);
const driftRoute=MAIN_ROUTES.find(c=>c.id==='route-city-drift'),fjord=buildCourse(driftRoute),floes=fjord.solids;
ok('Drift links offset ice pairs and steps down to the lower floe',
 [1,2,15,16].every(i=>floes[i].t==='ice')&&floes[2].x>floes[1].x&&
 floes[16].x<floes[15].x&&floes[16].y===floes[15].y-1);
ok('Drift checkpoint feeds a right turn around the beacon',
 fjord.checkpoints[0]===floes[7]&&floes.slice(8,12).every(p=>p.t==='ice')&&
 floes[9].x>floes[8].x&&floes[10].z>floes[9].z&&floes[10].x>22&&
 fjord.decor.some(d=>d.kind==='arrow'&&d.from.x>21&&d.from.z<-18&&d.to.z>d.from.z));
ok('Drift protects the linked landings and station approach',driftRoute.finishStep===22&&
 floes[21].t==='ice'&&floes[21].x-floes[21].w/2-(fjord.finish.x+fjord.finish.w/2)>=2.5&&
 floes.slice(0,22).every((_,i)=>floes.slice(i+2,23).every((p,k)=>!directSkip(driftRoute,i,i+k+2))));
const {driftScene,archiveDrift}=await import('../src/drift.js');
const driftSave={best:{[driftRoute.id]:12,[driftRoute.id+'@v1']:10},done:{},splits:{[driftRoute.id]:{time:12}}};
archiveDrift(driftSave);
ok('Drift preserves both earlier records and completion',driftSave.done[driftRoute.id]&&
 driftSave.best[driftRoute.id+'@v1']===10&&driftSave.best[driftRoute.id+'@v2']===12&&
 driftSave.splits[driftRoute.id+'@v2'].time===12&&!driftSave.best[driftRoute.id]&&!driftSave.splits[driftRoute.id]);
driftSave.best[driftRoute.id]=18;archiveDrift(driftSave);
ok('Drift keeps new times on reload',driftSave.best[driftRoute.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 driftScene((...args)=>boxes.push(args),detail,floes);
 ok('Fjord scenery clears the ice and stays within budget, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   floes.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
const relayRoute=MAIN_ROUTES.find(c=>c.id==='route-city-relay'),radio=buildCourse(relayRoute),decks=radio.solids;
ok('Relay Tower requires both bounces',lateWorld('relay').solids.filter(p=>p.t==='slime').length===2&&
 !directSkip(relayRoute,5,7)&&!directSkip(relayRoute,9,11));
ok('Relay starts retries above the second climb and ends at the transmitter',
 radio.checkpoints[0]===decks[5]&&decks[5].y===12&&radio.volumes.filter(p=>p.kind==='ladder').length===3&&
 radio.finish.y>decks[11].y+6);
ok('Relay turns right off the first pad and rebounds straight through the second frame',
 decks[7].x<decks[6].x&&decks[9].y-decks[10].y===12&&decks[9].x===decks[10].x&&decks[10].x===decks[11].x&&
 decks.some(p=>p.kind==='block'&&p.x===decks[10].x&&p.z>decks[10].z&&p.z<decks[11].z&&p.w===3&&(p.th??1)===1));
ok('Relay blocks direct jumps off ladder tops and across either bounce',relayRoute.finishStep===16&&
 decks.slice(0,16).every((_,i)=>decks.slice(i+2,17).every((p,k)=>!directSkip(relayRoute,i,i+k+2)))&&
 decks.map((p,i)=>p.kind==='block'&&p.d>=2?i:-1).filter(i=>i>=0).every(i=>!directSkip(relayRoute,i,16)));
const {relayScene,archiveRelay}=await import('../src/relay.js');
const relaySave={best:{[relayRoute.id]:16,[relayRoute.id+'@v1']:12},done:{},splits:{[relayRoute.id]:{time:16}}};
archiveRelay(relaySave);
ok('Relay preserves prior runs and chapter credit',relaySave.done[relayRoute.id]&&
 relaySave.best[relayRoute.id+'@v1']===12&&relaySave.best[relayRoute.id+'@v2']===16&&
 relaySave.splits[relayRoute.id+'@v2'].time===16&&!relaySave.best[relayRoute.id]&&!relaySave.splits[relayRoute.id]);
relaySave.best[relayRoute.id]=23;archiveRelay(relaySave);
ok('Relay keeps new times on reload',relaySave.best[relayRoute.id]===23);
for(const detail of [false,true]){
 const boxes=[];
 relayScene((...args)=>boxes.push(args),detail,decks);
 ok('Relay scenery keeps the climbs and bounce lanes clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   decks.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
const tide=MAIN_ROUTES.find(c=>c.id==='route-city-thaw'),coast=buildCourse(tide),moorings=coast.solids;
ok('Breakwater crosses the arch and checkpoints at the top of the eight-block climb',
 coast.checkpoints[0]===moorings[7]&&moorings[7].y-moorings[6].y===8&&
 moorings.some(p=>p.kind==='block'&&p.x===moorings[5].x&&p.z<moorings[5].z&&p.z>moorings[6].z&&p.y-p.th>moorings[5].y+3));
ok('Breakwater wraps three sides of a solid lighthouse',
 moorings.some(p=>p.kind==='block'&&p.y>10&&moorings[9].z===p.z-p.d/2-moorings[9].d/2&&
 moorings[10].x===p.x+p.w/2+moorings[10].w/2&&moorings[12].z===p.z+p.d/2+moorings[12].d/2));
ok('Breakwater protects the striped posts, blind turns and lifeboat approach',
 tide.finishStep===16&&[2,3,4,13,14].every(i=>moorings[i].w===1&&moorings[i].d===1)&&
 moorings.slice(0,16).every((_,i)=>moorings.slice(i+2,17).every((p,k)=>!directSkip(tide,i,i+k+2))));
const {breakwaterScene,archiveBreakwater}=await import('../src/breakwater.js');
const seaSave={best:{[tide.id]:16,[tide.id+'@v1']:13},done:{},splits:{[tide.id]:{time:16}}};
archiveBreakwater(seaSave);
ok('Breakwater preserves earlier records and completion',seaSave.done[tide.id]&&
 seaSave.best[tide.id+'@v1']===13&&seaSave.best[tide.id+'@v2']===16&&
 seaSave.splits[tide.id+'@v2'].time===16&&!seaSave.best[tide.id]&&!seaSave.splits[tide.id]);
seaSave.best[tide.id]=20;archiveBreakwater(seaSave);
ok('Breakwater keeps new records on reload',seaSave.best[tide.id]===20);
for(const detail of [false,true]){
 const boxes=[];
 breakwaterScene((...args)=>boxes.push(args),detail,moorings);
 ok('Breakwater scenery leaves the ledges and boat clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   moorings.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
const clockRoute=MAIN_ROUTES.find(c=>c.id==='route-city-spire'),clockWorld=buildCourse(clockRoute),teeth=clockWorld.solids;
ok('Clockwork crosses the tower after the checkpoint and turns on the hub',
 clockWorld.checkpoints[0]===teeth[7]&&teeth[9].w>8&&teeth[9].d<=1.5&&
 teeth[16].d===1&&teeth[18].w===1&&teeth[17].x===teeth[18].x&&clockWorld.finish.y===18);
ok('Clockwork protects the beam, counterweights and both hands',clockRoute.finishStep===19&&
 teeth.slice(0,19).every((_,i)=>teeth.slice(i+2,20).every((p,k)=>!directSkip(clockRoute,i,i+k+2))));
const {clockScene,archiveClock}=await import('../src/clockwork.js');
const clockSave={best:{[clockRoute.id]:13,[clockRoute.id+'@v1']:11},done:{},splits:{[clockRoute.id]:{time:13}}};
archiveClock(clockSave);
ok('Clockwork retains prior records and chapter completion',clockSave.done[clockRoute.id]&&
 clockSave.best[clockRoute.id+'@v1']===11&&clockSave.best[clockRoute.id+'@v2']===13&&
 clockSave.splits[clockRoute.id+'@v2'].time===13&&!clockSave.best[clockRoute.id]&&!clockSave.splits[clockRoute.id]);
clockSave.best[clockRoute.id]=18;archiveClock(clockSave);
ok('Clockwork keeps new records on reload',clockSave.best[clockRoute.id]===18);
for(const detail of [false,true]){
 const boxes=[];
 clockScene((...args)=>boxes.push(args),detail,teeth);
 ok('Clockwork scenery leaves all landings clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   teeth.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
const ridge=MAIN_ROUTES.find(c=>c.id==='route-switchback'),passWorld=buildCourse(ridge),trail=passWorld.solids;
ok('Switchback keeps the ridges clear of all platforms',trail.every((p,i)=>trail.slice(i+1).every(q=>
 p.y<=q.y-(q.th||1)||q.y<=p.y-(p.th||1)||Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.z-q.z)>=(p.d+q.d)/2)));
ok('Switchback rejoins before the shared checkpoint and saves at least a second',
 ridge.shortcut.from===3&&ridge.shortcut.to===7&&passWorld.checkpoints[0]===trail[8]&&
 trail[22]?.id==='cut'&&trail[22].w===1&&cityRun(ridge,false,true)>0&&cityRun(ridge,false)-cityRun(ridge,false,true)>=20);
ok('Switchback reverses twice and crosses an offset broken bridge',
 trail[10].d===1&&trail[15].d===1&&trail[10].x<trail[8].x&&trail[15].x>trail[12].x&&
 trail[19].z!==trail[20].z&&trail[19].x-trail[20].x-(trail[19].w+trail[20].w)/2>=3);
ok('Switchback protects both turns and the bridge from direct skips',ridge.shortcut.finish===21&&
 trail.slice(0,21).every((_,i)=>trail.slice(i+2,22).every((p,k)=>!directSkip(ridge,i,i+k+2)))&&
 trail.slice(8,22).every((_,i)=>!directSkip(ridge,22,i+8)));
const {switchbackScene,archiveSwitchback}=await import('../src/switchback.js');
const ridgeSave={best:{[ridge.id]:16,[ridge.id+'@v1']:12},done:{},splits:{[ridge.id]:{time:16}}};
archiveSwitchback(ridgeSave);
ok('Switchback preserves both older records and completion',ridgeSave.done[ridge.id]&&
 ridgeSave.best[ridge.id+'@v1']===12&&ridgeSave.best[ridge.id+'@v2']===16&&
 ridgeSave.splits[ridge.id+'@v2'].time===16&&!ridgeSave.best[ridge.id]&&!ridgeSave.splits[ridge.id]);
ridgeSave.best[ridge.id]=20;archiveSwitchback(ridgeSave);
ok('Switchback keeps new records on reload',ridgeSave.best[ridge.id]===20);
for(const detail of [false,true]){
 const boxes=[];
 switchbackScene((...args)=>boxes.push(args),detail,trail);
 ok('Ridge scenery leaves all landings clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   trail.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
ok('Summit Run protects the bounce approach and exit',!directSkip(MAIN_ROUTES[19],6,8)&&!directSkip(MAIN_ROUTES[19],7,9));
const finale=MAIN_ROUTES.find(c=>c.id==='route-city-summit'),summitWorld=buildCourse(finale),ascent=summitWorld.solids;
ok('Summit Run finishes above the entire course after two climbs',summitWorld.volumes.filter(p=>p.kind==='ladder').length===2&&
 ascent.filter(p=>p.kind==='platform'&&p!==summitWorld.finish).every(p=>p.y<summitWorld.finish.y)&&
 summitWorld.finish.y>=16&&ascent[finale.finishStep-1].t==='ice');
ok('Summit Run keeps crossings clear of the lower trail',ascent.every((p,i)=>ascent.slice(i+1).every(q=>
 p.y<=q.y-(q.th||1)||q.y<=p.y-(p.th||1)||Math.abs(p.x-q.x)>=(p.w+q.w)/2||Math.abs(p.z-q.z)>=(p.d+q.d)/2)));
ok('Summit Run protects both ladders, the bounce and the last ice jump',
 ascent.slice(0,finale.finishStep).every((_,i)=>ascent.slice(i+2,finale.finishStep+1).every((p,k)=>!directSkip(finale,i,i+k+2))));
const {summitScene,archiveSummit}=await import('../src/summit.js');
for(const [course,archive,key,v] of [[spill,archiveSpillway,'spillwayVersion',2],[slalom,archiveSlalom,'slalomVersion',2],
 [driftRoute,archiveDrift,'driftVersion',3],[finale,archiveSummit,'summitVersion',3]]){
 const id=course.id,old=id+'@v'+v;
 const save={[key]:v,best:{[id]:18,[id+'@v1']:12},done:{},splits:{[id]:{time:18}}};
 archive(save);
 ok(course.name+' archives runway times separately',save.done[id]&&save.best[old]===18&&save.splits[old].time===18&&
  save.best[id+'@v1']===12&&!save.best[id]&&!save.splits[id]&&course.boardId===id+'-v5');
}
const summitSave={best:{[finale.id]:19,[finale.id+'@v1']:13},done:{},splits:{[finale.id]:{time:19}}};
archiveSummit(summitSave);
ok('Summit Run preserves both previous records and completion',summitSave.done[finale.id]&&
 summitSave.best[finale.id+'@v1']===13&&summitSave.best[finale.id+'@v2']===19&&
 summitSave.splits[finale.id+'@v2'].time===19&&!summitSave.best[finale.id]&&!summitSave.splits[finale.id]);
summitSave.best[finale.id]=25;archiveSummit(summitSave);
ok('Summit Run keeps new times on reload',summitSave.best[finale.id]===25);
for(const detail of [false,true]){
 const boxes=[];
 summitScene((...args)=>boxes.push(args),detail,ascent);
 ok('Glacier scenery leaves the landings clear, detail '+detail,
  boxes.length>45&&boxes.length<=(detail?210:110)&&boxes.every(([x,y,z,w,h,d,color])=>
   [x,y,z,w,h,d].every(Number.isFinite)&&w>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   ascent.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||
    y>=p.y+3.5||Math.abs(x-p.x)>=(w+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
for(const c of redesignedRoutes){
 const full=cityRun(c,false);
 ok(c.name+' earns gold on the main line',full>0&&full<=c.medals[2]*20,full+' ticks');
 if(c.shortcut){
  const cut=cityRun(c,false,true);
  ok(c.name+' orange shortcut saves time and checkpoint restart clears',cut>0&&cut<full&&!!cityRun(c,true),cut+' ticks');
 }
}
const {archiveFinalRoutes,routeDetails}=await import('../src/final-routes.js');
for(const c of redesignedRoutes){
 const p={best:{[c.id]:12,unrelated:4},done:{},clean:{[c.id]:true},splits:{[c.id]:{time:12}}};
 archiveFinalRoutes(p);
 ok(c.name+' preserves completion and archives old splits',p.done[c.id]&&p.clean[c.id]&&p.best.unrelated===4&&
  p.best[c.id]===undefined&&p.best[c.id+'@v1']===12&&!p.splits[c.id]&&p.splits[c.id+'@v1'].time===12);
 p.best[c.id]=15;archiveFinalRoutes(p);
 ok(c.name+' keeps new PB on reload',p.best[c.id]===15);
 const boxes=[],w=buildCourse(c);
 routeDetails(c.id,w.solids,(...args)=>boxes.push(args));
 ok(c.name+' accents stay clear of landings and within budget',boxes.length>0&&boxes.length<=64&&
  boxes.every(([x,y,z,b,h,d,color])=>[x,y,z,b,h,d].every(Number.isFinite)&&b>0&&h>0&&d>0&&/^[0-9a-f]{6}$/.test(color)&&
   w.solids.filter(p=>p.kind==='platform').every(p=>y+h<=p.y-(p.th||1)+1e-8||y>=p.y+3.5||
    Math.abs(x-p.x)>=(b+p.w)/2||Math.abs(z-p.z)>=(d+p.d)/2)));
}
console.log(`\n${pass} passed, ${fail} failed (course tests)`);
process.exit(fail?1:0);
