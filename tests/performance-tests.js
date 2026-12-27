import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {browserSource} from './browser-source.js';
import {RANKS,generateRemix,generateClassic,probeWorld} from '../src/remix.js';
import {createState,tick} from '../src/physics.js';

// Keep the original array collision path as the reference, including touching edges.
const solids=[{x:0,y:0,z:0,w:5,d:5,t:'n'},{x:0,y:1,z:-5,w:3,d:3,t:'ice'}];
const world=probeWorld(solids);
for(let jump=0;jump<20;jump++){
 const a=createState(),b=createState();
 for(let i=0;i<50;i++){
  const input={f:true,sprintKey:true,jump:i===jump,yaw:jump%2?.15:0};
  assert.deepEqual(tick(a,input,solids),tick(b,input,world));
  assert.deepEqual(a,b);
  assert.equal(a.on,b.on);
 }
}
// Complete seed 1 outputs captured before the performance changes.
for(const [generate,expected] of [
 [generateRemix,'c9a4607f64d7779a,dc8a5223202246c4,139e47f91a1e6fee,ba1e7519b1122d44,d5f11bf222674fc3,55ee10e97ea21f62,349b5ddeb4c48791'],
 [generateClassic,'75b672d4b44d46dc,fc6837b23498f795,ef7dbde913ac7889,04770e15bb99ffa0,a2b8be53ee0a28a4,a1c039c708b76aa2,826243caee34689d']
]){
 const started=performance.now();
 const hashes=RANKS.map(difficulty=>createHash('sha256').update(JSON.stringify(generate({difficulty,seed:'1'}))).digest('hex').slice(0,16));
 assert.equal(hashes.join(','),expected);
 console.log(generate.name,'7 unchanged outputs',Math.round(performance.now()-started),'ms');
}

import {runInNewContext} from 'node:vm';
const page=browserSource('menus','world-renderer','render-loop');
const section=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
const started=[],workers=[];
const ui={RX:{style:'classic',difficulty:'Beginner',seed:'1',mods:{},slabs:true,mirror:true,jitter:true},
 generateRemix(){return {course:{}}},classicThemes:{Beginner:'test'},REMIX:[],start(){started.push(ui.REMIX[0])},
 ov:{firstElementChild:{isConnected:true},style:{}},Worker:class{
  constructor(){workers.push(this)}
  postMessage(msg){this.msg=msg}
  terminate(){this.done=true}
 }};
runInNewContext(section('let mixedWorker=null;','// Project the theme'),ui);
ui.remixPlay(false);
assert.equal(workers.length,1);
const first=workers[0];
assert.equal(first.msg.style,'classic');
ui.remixPlay(false);
assert.ok(first.done);
first.onmessage({data:{course:{}}});
assert.equal(started.length,0);
assert.ok(!workers[1].done);
const result=[];
globalThis.self={postMessage(value){result.push(value)}};
await import('../scripts/mixed-worker.js');
self.onmessage({data:workers[1].msg});
assert.deepEqual(result[0].course,generateClassic(workers[1].msg).course);
workers[1].onmessage({data:result[0]});
assert.equal(started.length,1);
assert.equal(started[0].remix.theme,'test');
assert.ok(workers[1].done);
self.onmessage({data:{...first.msg,style:'mixed',randomObstacles:true,fullRun:true}});
assert.ok(result[1].course,result[1].error);
delete globalThis.self;
console.log('Worker selection, stale results and termination passed');

const idle={lastPaint:0,IDLE_FRAME_MS:66,circuit:null};
runInNewContext(section('function shouldPaint(','function resetCameraRange('),idle);
assert.equal(idle.shouldPaint(false,100),true);
for(let i=1;i<=600;i++)assert.equal(idle.shouldPaint(false,100+i*16),false);
idle.circuit={pending:2};
assert.equal(idle.shouldPaint(false,10000),true);
assert.equal(idle.shouldPaint(false,10001),false);
assert.equal(idle.shouldPaint(true,10002),true);
assert.equal(idle.shouldPaint(true,10003),true);
assert.equal(idle.shouldPaint(false,10004),true);
console.log('Idle draw suppression, streaming and resume passed');

let updates=0,uploads=0;
const view={map:{},tiles:{pending:0,update(){updates++}},bridge:{instanceMatrix:{set needsUpdate(v){if(v)uploads++}}},showRow(){view.bridge.count++}};
runInNewContext(section(' map.prepare=tiles.prepare;', ' map.dispose=tiles.clear;'),view);
const tile={key:'1,2'},row={key:'wave1'};
view.map.onDraw([tile,row]);
view.map.onDraw([tile,row]);
assert.equal(updates,1);
assert.equal(uploads,1);
view.map.onDraw([tile,{key:'wave2'}]);
assert.equal(uploads,2);
assert.equal(updates,1);
view.map.onDraw([{key:'1,2'}]);
assert.equal(updates,2);
assert.equal(view.bridge.visible,false);
console.log('Trials row uploads and tile identity checks passed');
