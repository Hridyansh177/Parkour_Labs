// Real-client trace harness for Minecraft Java 1.18.1.
//
// A client-side recorder writes one line of JSON per client tick (JSONL). This tool parses that
// file, rebuilds the same scenario in src/physics.js + src/mechanics.js, replays the recorded inputs
// from the first recorded state, and reports the per-tick difference. It is the bridge between a
// GAME trace and the SOURCE/SIM engine:
//
//   node tools/client-trace.js replay docs/validation/traces/v04.jsonl --scenario flat
//   node tools/client-trace.js compare client.jsonl engine.jsonl
//   node tools/client-trace.js scenarios
//
// The recorder source is in docs/validation/harness/recorder/. It has not been compiled or run in
// this repository; a trace only becomes GAME evidence after the protocol in
// docs/real-client-validation.md is followed and the session file cites it.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createState,tick,PROFILE} from '../src/physics.js';
import {createRuntime} from '../src/mechanics.js';

export const TRACE_FORMAT='parkour-trace-1';
const DEG=Math.PI/180;
const TAU=Math.PI*2;
const norm=a=>{a%=TAU;if(a>Math.PI)a-=TAU;if(a<=-Math.PI)a+=TAU;return a};

const num=(v,name,line)=>{if(typeof v!=='number'||!Number.isFinite(v))throw new Error(`${line}: "${name}" must be a finite number`);return v};
const bool=v=>v===true;

// ── scenarios ─────────────────────────────────────────────────────────────────
// Every scenario is a small compiled-course-shaped object so mechanics.js can add ladder panels and
// trapdoor colliders exactly as the game does. Coordinates follow docs/real-client-validation.md:
// base top y = 4. All boxes use the engine record shape {x,y(top),z,w,d,th}.
const platform=(id,x,y,z,w,d,extra={})=>({kind:'platform',id,x,y,z,w,d,role:'normal',surface:'stone',...extra});
const box=(kind,id,x,y,z,w,d,th=1,extra={})=>({kind,id,x,y,z,w,d,th,...extra});

export const SCENARIOS=Object.freeze({
  flat:{
    description:'400x400 stone platform, top y=4. Standing-jump and movement tests.',
    build:()=>({solids:[platform('ground',0,4,0,400,400)]})
  },
  'speed-strip':{
    description:'Stone strip top y=4, x -10..210, z -1..1. Walk/sprint/diagonal speed tests.',
    build:()=>({solids:[platform('strip',100,4,0,220,3)]})
  },
  'jump-lane':{
    description:'Two 6x6 platforms, leading edge A at z=0, B at z=-gap. params: gap, rise.',
    params:{gap:4,rise:0},
    build:({gap=4,rise=0}={})=>({solids:[
      platform('lane-a',0,4,3,6,6),
      platform('lane-b',0,4+rise,-(gap+3),6,6)
    ]})
  },
  'ceiling-lane':{
    description:'Jump lane plus a solid ceiling. params: gap, clearance, length.',
    params:{gap:3,clearance:2,length:9},
    build:({gap=3,clearance=2,length=9}={})=>({solids:[
      platform('lane-a',0,4,3,6,6),
      platform('lane-b',0,4,-(gap+3),6,6),
      box('ceiling','ceiling',0,4+clearance+1,3-(length-6)/2,6,length,1)
    ]})
  },
  wall:{
    description:'Flat ground plus a 2-high solid wall at z=-2. params: width.',
    params:{width:1},
    build:({width=1}={})=>({solids:[
      platform('ground',0,4,0,60,60),
      box('wall','wall',0,6,-2,width,1,2)
    ]})
  },
  'sprint-wall':{
    description:'Long runway into a wall at z=-10. params: width, offset (x of the wall).',
    params:{width:1,offset:0},
    build:({width=1,offset=0}={})=>({solids:[
      platform('runway',0,4,10,14,60),
      box('wall','wall',offset,6,-10,width,1,2)
    ]})
  },
  ice:{
    description:'A 400x400 ice platform, top y=4. Surface friction test.',
    build:()=>({solids:[platform('ground',0,4,0,400,400,{surface:'ice'})]})
  },
  'blue-ice':{
    description:'A 400x400 blue-ice platform, top y=4. Surface friction test.',
    build:()=>({solids:[platform('ground',0,4,0,400,400,{surface:'blue-ice'})]})
  },
  slime:{
    description:'A 400x400 slime platform, top y=4. Bounce/damping test.',
    build:()=>({solids:[platform('ground',0,4,0,400,400,{surface:'slime'})]})
  },
  ladder:{
    description:'Floor top y=4, wall face z=-1.5, 3/16 ladder panel at z=-1, facing south.',
    build:()=>({
      solids:[
        platform('floor',0,4,0,40,40),
        box('block','wall',0,12,-2,6,1,8)
      ],
      volumes:[{kind:'ladder',id:'ladder',x:0,y:12,z:-1,width:1,depth:1,height:8,facing:'S'}]
    })
  },
  trapdoor:{
    description:'Two platforms with a 1-block gap bridged by a standard trapdoor. params: state, half.',
    params:{state:'closed',half:'bottom'},
    build:({state='closed',half='bottom'}={})=>({
      solids:[
        platform('a',0,4,3,6,6),
        platform('b',0,4,-4,6,6)
      ],
      interactives:[{kind:'trapdoor',id:'td',x:0,y:4,z:-0.5,w:1,d:1,th:3/16,hinge:'N',half,open:state==='open'}]
    })
  }
});

export function scenario(name,params={}){
  const s=SCENARIOS[name];if(!s)throw new Error(`unknown scenario "${name}" (one of ${Object.keys(SCENARIOS).join(', ')})`);
  const p={...s.params,...params};
  const compiled=s.build(p);
  compiled.volumes=compiled.volumes??[];
  compiled.interactives=compiled.interactives??[];
  return {name,params:p,compiled};
}

// ── parsing ──────────────────────────────────────────────────────────────────
export function parseTrace(text,source='<trace>'){
  const out=[];const trimmed=text.trim();
  if(!trimmed)throw new Error(`${source}: empty trace`);
  if(trimmed.startsWith('[')){
    const arr=JSON.parse(trimmed);if(!Array.isArray(arr))throw new Error(`${source}: JSON must be an array`);
    out.push(...arr);
  }else if(trimmed.startsWith('{')){
    // A single JSON object is either one record or {meta,ticks}; otherwise this is JSONL that
    // happens to start with "{".
    let obj=null;try{obj=JSON.parse(trimmed)}catch{}
    if(obj){
      if(Array.isArray(obj.ticks)){if(obj.meta)out.push({type:'meta',...obj.meta});out.push(...obj.ticks)}
      else out.push(obj);
    }else{
      for(const [i,line] of trimmed.split(/\r?\n/).entries()){
        const s=line.trim();if(!s||s.startsWith('#'))continue;
        try{out.push(JSON.parse(s))}catch(e){throw new Error(`${source}:${i+1}: invalid JSON: ${e.message}`)}
      }
    }
  }else{
    for(const [i,line] of trimmed.split(/\r?\n/).entries()){
      const s=line.trim();if(!s||s.startsWith('#'))continue;
      try{out.push(JSON.parse(s))}catch(e){throw new Error(`${source}:${i+1}: invalid JSON: ${e.message}`)}
    }
  }
  if(!out.length)throw new Error(`${source}: no records`);
  let meta=null,ticks=[];
  for(const [i,rec] of out.entries()){
    if(!rec||typeof rec!=='object')throw new Error(`${source}: record ${i+1} is not an object`);
    if(rec.type==='meta'){if(meta)throw new Error(`${source}: duplicate meta record`);meta={...rec};continue}
    const tickNo=rec.tick??rec.t??rec.time;
    if(!Number.isInteger(tickNo)||tickNo<0)throw new Error(`${source}: record ${i+1} needs a non-negative integer "tick"`);
    ticks.push({...rec,tick:tickNo});
  }
  if(!meta)meta={type:'meta',format:TRACE_FORMAT};
  meta.format=meta.format??TRACE_FORMAT;
  if(meta.format!==TRACE_FORMAT)throw new Error(`${source}: unsupported format "${meta.format}" (expected ${TRACE_FORMAT})`);
  meta.yawConvention=meta.yawConvention??'minecraft';
  meta.yawUnits=meta.yawUnits??'deg';
  if(!['minecraft','engine'].includes(meta.yawConvention))throw new Error(`${source}: yawConvention must be "minecraft" or "engine"`);
  if(!['deg','rad'].includes(meta.yawUnits))throw new Error(`${source}: yawUnits must be "deg" or "rad"`);
  ticks.sort((a,b)=>a.tick-b.tick);
  for(let i=1;i<ticks.length;i++)if(ticks[i].tick===ticks[i-1].tick)throw new Error(`${source}: duplicate tick ${ticks[i].tick}`);
  for(const [i,r] of ticks.entries()){
    for(const k of ['x','y','z'])num(r[k],k,`${source}: tick ${r.tick}`);
    for(const k of ['vx','vy','vz'])if(r[k]!==undefined)num(r[k],k,`${source}: tick ${r.tick}`);
    if(r.yaw!==undefined)num(r.yaw,'yaw',`${source}: tick ${r.tick}`);
    if(r.pitch!==undefined)num(r.pitch,'pitch',`${source}: tick ${r.tick}`);
    if(r.keys!==undefined&&(!r.keys||typeof r.keys!=='object'))throw new Error(`${source}: tick ${r.tick} keys must be an object`);
    if(i&&r.tick===ticks[i-1].tick)throw new Error(`${source}: duplicate tick ${r.tick}`);
  }
  return {meta,ticks};
}

export function readTrace(file){
  return parseTrace(fs.readFileSync(file,'utf8'),file);
}

// ── conversion / replay ───────────────────────────────────────────────────────
export function engineYaw(record,meta){
  if(record.yaw===undefined)return 0;
  const rad=meta.yawUnits==='deg'?record.yaw*DEG:record.yaw;
  return meta.yawConvention==='minecraft'?norm(Math.PI-rad):norm(rad);
}

export function inputFor(record,meta){
  const k=record.keys||{};
  return {
    yaw:engineYaw(record,meta),
    javaYaw:meta.yawConvention==='minecraft'&&record.yaw!==undefined?(meta.yawUnits==='deg'?record.yaw:record.yaw/DEG):undefined,
    f:bool(k.forward??k.f),
    b:bool(k.back??k.b),
    l:bool(k.left??k.l),
    r:bool(k.right??k.r),
    jump:bool(k.jump),
    sneak:bool(k.sneak??record.sneak),
    sprintKey:bool(k.sprint??k.sprintKey)
  };
}

export function stateFromRecord(record,meta){
  const s=createState(record.x,record.y,record.z);
  s.vx=record.vx??0;s.vy=record.vy??0;s.vz=record.vz??0;
  s.ground=bool(record.onGround);
  s.sprint=bool(record.sprint);
  s.jcd=0;
  if(record.yaw!==undefined)s.yaw=engineYaw(record,meta);
  return s;
}

const delta=(a,b)=>Math.abs(a-b);
const maxNum=(a,b)=>Math.max(a,b);

export function replay(trace,{scenarioName,params={},posTol=0.01,velTol=0.02,yawTol=0.05}={}){
  const {meta,ticks}=trace;
  if(ticks.length<2)throw new Error('replay needs at least two ticks');
  const name=scenarioName??meta.scenario;
  if(!name)throw new Error('trace meta.scenario is missing; pass --scenario');
  const sc=scenario(name,params);
  const compiled={...sc.compiled,volumes:sc.compiled.volumes??[],interactives:sc.compiled.interactives??[]};
  const rt=createRuntime(compiled);
  const s=stateFromRecord(ticks[0],meta);
  const result={scenario:name,params:sc.params,ticks:ticks.length,compared:0,
    max:{x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0},mean:{x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0},
    firstDivergence:null,ok:true,final:null};
  let n=0;
  for(let i=1;i<ticks.length;i++){
    const rec=ticks[i];
    const inp=inputFor(rec,meta);
    s.yaw=inp.yaw; // yaw is an input in the engine; keep the replayed value for comparison/reporting
    tick(s,inp,rt.world,PROFILE,rt.env);
    rt.tick?.();
    const d={x:delta(s.x,rec.x),y:delta(s.y,rec.y),z:delta(s.z,rec.z),
      vx:rec.vx===undefined?0:delta(s.vx,rec.vx),vy:rec.vy===undefined?0:delta(s.vy,rec.vy),
      vz:rec.vz===undefined?0:delta(s.vz,rec.vz),
      yaw:rec.yaw===undefined?0:Math.abs(norm(s.yaw-engineYaw(rec,meta)))};
    for(const k of Object.keys(d)){result.max[k]=maxNum(result.max[k],d[k]);result.mean[k]+=d[k]}
    n++;
    const bad=d.x>posTol||d.y>posTol||d.z>posTol||d.vx>velTol||d.vy>velTol||d.vz>velTol||d.yaw>yawTol;
    if(bad&&!result.firstDivergence)result.firstDivergence={tick:rec.tick,delta:{...d},engine:{x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz},client:{x:rec.x,y:rec.y,z:rec.z,vx:rec.vx,vy:rec.vy,vz:rec.vz}};
    result.ok=result.ok&&!bad;
  }
  for(const k of Object.keys(result.mean))result.mean[k]/=Math.max(1,n);
  result.compared=n;
  result.final={x:s.x,y:s.y,z:s.z,vx:s.vx,vy:s.vy,vz:s.vz};
  return result;
}

export function compare(client,engine,{posTol=0.001,velTol=0.001,yawTol=0.001}={}){
  const byTick=new Map(engine.ticks.map(r=>[r.tick,r]));
  const result={compared:0,max:{x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0},firstDivergence:null,ok:true,missing:[]};
  for(const c of client.ticks){
    const e=byTick.get(c.tick);if(!e){result.missing.push(c.tick);continue}
    const d={x:Math.abs(c.x-e.x),y:Math.abs(c.y-e.y),z:Math.abs(c.z-e.z),
      vx:c.vx===undefined||e.vx===undefined?0:Math.abs(c.vx-e.vx),
      vy:c.vy===undefined||e.vy===undefined?0:Math.abs(c.vy-e.vy),
      vz:c.vz===undefined||e.vz===undefined?0:Math.abs(c.vz-e.vz),
      yaw:c.yaw===undefined||e.yaw===undefined?0:Math.abs(norm(engineYaw(c,client.meta)-engineYaw(e,engine.meta)))};
    for(const k of Object.keys(d))result.max[k]=maxNum(result.max[k],d[k]);
    result.compared++;
    const bad=d.x>posTol||d.y>posTol||d.z>posTol||d.vx>velTol||d.vy>velTol||d.vz>velTol||d.yaw>yawTol;
    if(bad&&!result.firstDivergence)result.firstDivergence={tick:c.tick,delta:{...d},client:c,engine:e};
    result.ok=result.ok&&!bad;
  }
  if(result.missing.length)result.ok=false;
  return result;
}

// ── CLI ──────────────────────────────────────────────────────────────────────
const arg=(argv,n,d)=>{const i=argv.indexOf(n);return i>=0?argv[i+1]:d};
function usage(){
  console.log(`Usage:
  node tools/client-trace.js replay <trace.jsonl> [--scenario name] [--params '{"gap":4}']
       [--pos-tol 0.01] [--vel-tol 0.02] [--yaw-tol 0.05] [--json]
  node tools/client-trace.js compare <client.jsonl> <engine.jsonl> [--pos-tol 0.001] [--json]
  node tools/client-trace.js scenarios`);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const argv=process.argv.slice(2),cmd=argv[0];
  try{
    if(cmd==='scenarios'){
      for(const [id,s] of Object.entries(SCENARIOS))console.log(id.padEnd(14),s.description);
    }else if(cmd==='replay'){
      const file=argv[1];if(!file)throw new Error('replay needs a trace file');
      const params=arg(argv,'--params','{}');
      const r=replay(readTrace(file),{
        scenarioName:arg(argv,'--scenario',undefined),
        params:JSON.parse(params),
        posTol:+arg(argv,'--pos-tol',0.01),
        velTol:+arg(argv,'--vel-tol',0.02),
        yawTol:+arg(argv,'--yaw-tol',0.05)
      });
      if(argv.includes('--json'))console.log(JSON.stringify(r,null,2));
      else{
        console.log(`${r.ok?'PASS':'FAIL'} replay ${file}  scenario=${r.scenario}  ticks=${r.compared}`);
        console.log(`  max |dx|=${r.max.x.toFixed(4)} |dy|=${r.max.y.toFixed(4)} |dz|=${r.max.z.toFixed(4)} |dv|=${r.max.vx.toFixed(4)}/${r.max.vy.toFixed(4)}/${r.max.vz.toFixed(4)} dyaw=${r.max.yaw.toFixed(4)}`);
        if(r.firstDivergence)console.log(`  first divergence tick ${r.firstDivergence.tick}: ${JSON.stringify(r.firstDivergence.delta)}`);
        console.log('  (a PASS here is SIM replay agreement, not GAME evidence until the session protocol is complete)');
      }
      if(!r.ok)process.exitCode=1;
    }else if(cmd==='compare'){
      const [a,b]=argv.slice(1);if(!a||!b)throw new Error('compare needs two trace files');
      const r=compare(readTrace(a),readTrace(b),{
        posTol:+arg(argv,'--pos-tol',0.001),
        velTol:+arg(argv,'--vel-tol',0.001),
        yawTol:+arg(argv,'--yaw-tol',0.001)
      });
      if(argv.includes('--json'))console.log(JSON.stringify(r,null,2));
      else{
        console.log(`${r.ok?'PASS':'FAIL'} compare ${a} vs ${b}  ticks=${r.compared}${r.missing.length?` missing=${r.missing.length}`:''}`);
        console.log(`  max |dx|=${r.max.x.toFixed(4)} |dy|=${r.max.y.toFixed(4)} |dz|=${r.max.z.toFixed(4)} |dyaw|=${r.max.yaw.toFixed(4)}`);
        if(r.firstDivergence)console.log(`  first divergence tick ${r.firstDivergence.tick}: ${JSON.stringify(r.firstDivergence.delta)}`);
      }
      if(!r.ok)process.exitCode=1;
    }else{usage();if(cmd)process.exitCode=1}
  }catch(e){console.error(`error: ${e.message}`);process.exitCode=1}
}
