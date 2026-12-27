import {workerData,parentPort} from 'node:worker_threads';
import {VERSION,SIZE,MAX_TICKS,MAX_ACTIONS,hasStarted} from '../src/verified-run.js';
import {MAIN_ROUTES} from '../src/courses.js';
import {daily} from '../src/launch.js';
import {resolveCourse} from '../multiplayer/course.js';
import {createSimulation} from '../multiplayer/simulation.js';

const keys=['f','b','l','r','jump','sneak','sprintKey','walk'];
function simulation(key){
 const course=MAIN_ROUTES.find(c=>(c.boardId||c.id)===key);
 if(course)return createSimulation(course);
 if(!/^daily-\d{4}-\d{2}-\d{2}$/.test(key))throw Error('Unknown board');
 return createSimulation(resolveCourse({...daily(key.slice(6)),mode:'mixed'}).course);
}

export function verify(key,body,create=simulation){
 const invalid={status:400},rejected={status:422};
 let run;
 try{run=JSON.parse(body)}catch{return invalid}
 const {name,ticks,version,replay}=run||{};
 if(typeof name!=='string'||!/^[A-Za-z0-9_-]{2,16}$/.test(name)||
    !Number.isSafeInteger(ticks)||ticks<20||ticks>MAX_TICKS||typeof replay!=='string'||!replay)return invalid;
 if(version!==VERSION)return {status:409};
 const data=Buffer.from(replay,'base64');
 if(!data.length||data.length%SIZE||data.length>SIZE*(MAX_TICKS+MAX_ACTIONS)||data.toString('base64')!==replay)return invalid;
 let total=0,actions=0;
 for(let i=0;i<data.length;i+=SIZE){
  const n=data.readUInt16BE(i),bits=data[i+2],yaw=data.readDoubleBE(i+3),pitch=data.readDoubleBE(i+11);
  if(!Number.isFinite(yaw)||Math.abs(yaw)>1e7||!(Math.abs(pitch)<=Math.PI/2))return invalid;
  if(n){
   total+=n;
   if(total>MAX_TICKS||(bits&192)===192)return invalid;
  }else if(++actions>MAX_ACTIONS||(bits!==1&&bits!==2)||i+SIZE===data.length)return invalid;
 }
 if(total<=ticks)return rejected;
 const sim=create(key),{x,y,z}=sim.state,start={x,y,z};
 let elapsed=0,started=false;
 const input={held:[],actions:[],yaw:0,pitch:0};
 for(let i=0;i<data.length;i+=SIZE){
  const n=data.readUInt16BE(i),bits=data[i+2];
  input.yaw=data.readDoubleBE(i+3);input.pitch=data.readDoubleBE(i+11);
  if(!n){
   if(bits===2)sim.respawn();
   else if(!sim.rt.interact(sim.state,input.yaw,input.pitch).ok)return rejected;
   continue;
  }
  input.held.length=0;
  for(let k=0;k<keys.length;k++)if(bits&(1<<k))input.held.push(keys[k]);
  for(let j=0;j<n;j++){
   sim.step(input);
   started ||= hasStarted(sim.state,start);
   // The solo clock stops on landing, before that tick's increment.
   if(sim.finished){
    if(j+1!==n||i+SIZE!==data.length||elapsed!==ticks)return rejected;
    return {status:200,row:{name,ticks:elapsed}};
   }
   if(started&&++elapsed>ticks)return rejected;
  }
 }
 return rejected;
}
if(parentPort&&workerData?.boardJob)parentPort.postMessage(verify(workerData.key,workerData.body));
