// Real-client trace harness tests. These are harness self-tests: they generate a synthetic trace
// with the engine, then prove parse -> replay -> compare is deterministic. They do NOT claim that a
// real 1.18.1 client has been recorded. Run: npm test (or node tests/trace-tests.js)
import {parseTrace,replay,compare,scenario,stateFromRecord,engineYaw,TRACE_FORMAT} from '../tools/client-trace.js';
import {createRuntime} from '../src/mechanics.js';
import {createState,tick,PROFILE} from '../src/physics.js';

let pass=0,fail=0;
const ok=(n,c,i='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(i?'  '+i:''))};
const near=(a,b,e=1e-9)=>Math.abs(a-b)<e;
const norm=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<=-Math.PI)a+=Math.PI*2;return a};

// Build a trace the way the recorder does: tick 0 is the initial state; tick n is the state after
// applying input[n], so replay(state0, input1..n) must reproduce ticks 1..n.
function makeTrace(name,params,start,startState,inputs,{yawConvention='engine',yawUnits='rad'}={}){
  const sc=scenario(name,params);
  const compiled={...sc.compiled,volumes:sc.compiled.volumes??[],interactives:sc.compiled.interactives??[]};
  const rt=createRuntime(compiled);
  const s=createState(start.x,start.y,start.z);
  Object.assign(s,startState);
  const meta={type:'meta',format:TRACE_FORMAT,mcVersion:'1.18.1',modVersion:'test',scenario:name,
    scenarioParams:params,yawConvention,yawUnits};
  const ticks=[];
  const record=(t,keys,yaw=0)=>{
    const clientYaw=yawConvention==='minecraft'?(yawUnits==='deg'?(180-yaw/Math.PI*180):norm(Math.PI-yaw)):(yawUnits==='deg'?yaw/Math.PI*180:yaw);
    ticks.push({type:'tick',tick:t,x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz,
      yaw:clientYaw,pitch:0,onGround:s.ground,sprint:s.sprint,sneak:false,
      keys:{forward:!!keys.f,back:!!keys.b,left:!!keys.l,right:!!keys.r,jump:!!keys.jump,sneak:!!keys.sneak,sprint:!!keys.sprintKey}});
  };
  record(0,{},0);
  for(let t=1;t<inputs.length;t++){
    const inp={yaw:0,...inputs[t]};
    tick(s,inp,rt.world,PROFILE,rt.env);rt.tick?.();
    record(t,inp,inp.yaw);
  }
  return meta?[meta,...ticks]:ticks;
}
const lines=arr=>arr.map(r=>JSON.stringify(r)).join('\n');

// ── parsing ──
{const arr=makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true},{f:true},{f:true}]);
 delete arr[0].yawConvention;delete arr[0].yawUnits;
 const tr=parseTrace(lines(arr));
 ok('parse: JSONL meta + ticks',tr.meta.mcVersion==='1.18.1'&&tr.ticks.length===4&&tr.meta.format===TRACE_FORMAT);
 ok('parse: defaults to Minecraft yaw convention',tr.meta.yawConvention==='minecraft'&&tr.meta.yawUnits==='deg');}
{const arr=makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true}]);arr[0]={type:'meta',format:TRACE_FORMAT,scenario:'flat'};
 const tr=parseTrace(JSON.stringify(arr));ok('parse: JSON array',tr.ticks.length===2&&tr.meta.scenario==='flat');}
{let err='';try{parseTrace(lines([{type:'meta',format:TRACE_FORMAT},{type:'tick',tick:1,x:0,y:0}]))}catch(e){err=e.message}
 ok('parse: missing z is rejected',/finite number/.test(err),err);}
{let err='';try{parseTrace(lines([{type:'meta',format:'other'},{type:'tick',tick:0,x:0,y:0,z:0}]))}catch(e){err=e.message}
 ok('parse: unknown format is rejected',/unsupported format/.test(err),err);}

// ── exact replay of a flat movement trace ──
{const inputs=[{f:false}];
 for(let i=1;i<=30;i++)inputs.push({f:true,sprintKey:i>=5,yaw:0.3});
 const tr=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},inputs)));
 const r=replay(tr,{posTol:1e-9,velTol:1e-9,yawTol:1e-9});
 ok('replay: flat movement trace matches exactly',r.ok&&r.compared===30&&r.max.x<1e-9&&r.max.z<1e-9&&!r.firstDivergence,JSON.stringify(r.max));}

// ── Minecraft F3 yaw conversion ──
{const inputs=[{f:false}];
 for(let i=1;i<=24;i++)inputs.push({f:true,jump:i===4,yaw:0.7});
 const tr=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},inputs,{yawConvention:'minecraft',yawUnits:'deg'})));
 const r=replay(tr,{posTol:1e-9,velTol:1e-9,yawTol:1e-9});
 ok('replay: F3 yaw (180 - engine) is converted back',r.ok&&r.compared===24&&r.max.yaw<1e-9,JSON.stringify(r.max));}

// ── jump lane and ladder scenarios use the real runtime geometry ──
{const inputs=[{f:false}];
 for(let i=1;i<=60;i++)inputs.push({f:true,sprintKey:true,jump:i>=24&&i<=26,yaw:0});
 const tr=parseTrace(lines(makeTrace('jump-lane',{gap:4,rise:0},{x:0,y:4.001,z:3},{ground:true},inputs)));
 const r=replay(tr,{posTol:1e-9,velTol:1e-9,yawTol:1e-9});
 ok('replay: jump-lane scenario compiles and matches',r.ok&&r.compared===60&&r.max.y<1e-9,JSON.stringify(r.max));}
{const inputs=[{f:false}];
 for(let i=1;i<=24;i++)inputs.push({f:true,yaw:0});
 const tr=parseTrace(lines(makeTrace('ladder',{}, {x:0,y:4.001,z:-1},{ground:true},inputs)));
 const r=replay(tr,{posTol:1e-9,velTol:1e-9,yawTol:1e-9});
 ok('replay: ladder scenario includes the 3/16 panel and climbable cells',r.ok&&r.compared===24&&r.max.y<1e-9,JSON.stringify(r.max));}
{const inputs=[{f:false}];
 for(let i=1;i<=50;i++)inputs.push({f:true,yaw:0});
 const tr=parseTrace(lines(makeTrace('trapdoor',{state:'closed'}, {x:0,y:4.001,z:3},{ground:true},inputs)));
 const r=replay(tr,{posTol:1e-9,velTol:1e-9,yawTol:1e-9});
 ok('replay: trapdoor scenario walks across the 3/16 closed slab',r.ok&&r.compared===50&&r.max.y<1e-9,JSON.stringify(r.max));}

// ── compare ──
{const a=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true},{f:true}])));
 const b=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true},{f:true}])));
 const r=compare(a,b);
 ok('compare: identical traces pass',r.ok&&r.compared===3&&!r.missing.length,JSON.stringify(r.max));}
{const a=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true},{f:true}])));
 const b=JSON.parse(JSON.stringify(a));b.ticks[2].x+=0.5;
 const r=compare(a,b);
 ok('compare: a shifted tick fails and is located',!r.ok&&r.firstDivergence&&r.firstDivergence.tick===2&&near(r.firstDivergence.delta.x,0.5));}
{const a=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true}])));
 const b=JSON.parse(JSON.stringify(a));b.ticks=b.ticks.slice(0,1);
 const r=compare(a,b);
 ok('compare: missing engine ticks fail',!r.ok&&r.missing.length===1);}
{const a=parseTrace(lines(makeTrace('flat',{}, {x:0,y:4.001,z:0},{ground:true},[{f:false},{f:true},{f:true}],{yawConvention:'minecraft',yawUnits:'deg'})));
 const b=JSON.parse(JSON.stringify(a));b.meta.yawConvention='engine';b.meta.yawUnits='rad';
 for(const t of b.ticks)if(t.yaw!==undefined)t.yaw=norm(Math.PI-t.yaw*Math.PI/180);
 const r=compare(a,b);
 ok('compare: yaw conventions/units are normalised before diffing',r.ok&&r.max.yaw<1e-9,JSON.stringify(r.max));}

// ── scenario / validation errors ──
{let err='';try{replay(parseTrace(lines([{type:'meta',format:TRACE_FORMAT,scenario:'nope'},{type:'tick',tick:0,x:0,y:4,z:0},{type:'tick',tick:1,x:0,y:4,z:0}])),{})}catch(e){err=e.message}
 ok('replay: unknown scenario is rejected',/unknown scenario/.test(err),err);}
{let err='';try{replay(parseTrace(lines([{type:'meta',format:TRACE_FORMAT,scenario:'flat'},{type:'tick',tick:0,x:0,y:4,z:0}])),{})}catch(e){err=e.message}
 ok('replay: a one-tick trace is rejected',/two ticks/.test(err),err);}
{const tr=parseTrace(lines([{type:'meta',format:TRACE_FORMAT,scenario:'flat',yawConvention:'engine',yawUnits:'rad'},
 {type:'tick',tick:0,x:0,y:4,z:0,yaw:1.2},{type:'tick',tick:1,x:0,y:4,z:0,yaw:1.2}]));
 ok('engineYaw: engine convention is unchanged',near(engineYaw(tr.ticks[1],tr.meta),1.2));}
{const tr=parseTrace(lines([{type:'meta',format:TRACE_FORMAT,scenario:'flat',yawConvention:'minecraft',yawUnits:'deg'},
 {type:'tick',tick:0,x:0,y:4,z:0,yaw:90},{type:'tick',tick:1,x:0,y:4,z:0,yaw:90}]));
 ok('engineYaw: F3 90 deg becomes engine 90 deg (pi - pi/2)',near(engineYaw(tr.ticks[1],tr.meta),Math.PI/2));}

console.log(`\n${pass} passed, ${fail} failed (trace harness tests)`);
if(fail)process.exitCode=1;
