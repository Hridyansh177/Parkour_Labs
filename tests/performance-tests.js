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

// The shipped Three.js version creates CanvasTexture without userData.
// Resolve a real themed backdrop with zero solids, as Trials does on entry.
import {atmosphereSky} from '../src/sky-atmosphere.js';
import {fallTransition} from '../src/world-effects.js';
import {basinSurface} from '../src/world-effects.js';
import {mixedThemes,classicThemes} from '../src/mixed-scenery.js';
{
 // Exercise every surface style, including switching back from a tiled Trials
 // surface. The GPU-facing objects stay the same across all theme changes.
 let allocations=0,signature;
 const context={fillRect(...rect){signature.update(this.fillStyle+rect.join(','))}};
 const document={createElement(){allocations++;return {getContext:()=>context}}};
 const vector=()=>({set(...values){this.values=values}});
 const THREE={
  CanvasTexture:class{repeat=vector()},PlaneGeometry:class{},
  MeshBasicMaterial:class{constructor({map}){this.map=map}},
  Mesh:class{constructor(geometry,material){Object.assign(this,{geometry,material,rotation:{},position:vector(),scale:vector()})}}
 };
 const surface=basinSurface(THREE,{add(){}},document);
 const floor={x:0,y:-12,z:0,w:240,d:240,color:'164863'};
 signature=createHash('sha256');
 const mesh=surface({...floor,repeatX:2,repeatZ:6},[],'port','73dbd8');
 const draw=({kind,palette},seed)=>{
  signature=createHash('sha256');
  assert.equal(surface({...floor,color:palette[2]},[],kind,palette[5],seed),mesh);
  assert.deepEqual(mesh.material.map.repeat.values,[1,1]);
  return signature.digest('hex');
 };
 const hashes=new Set();
 for(const theme of [...Object.values(mixedThemes),...Object.values(classicThemes)]){
  const hash=draw(theme,'31');
  assert.equal(hash,draw(theme,'31'));
  assert.notEqual(hash,draw(theme,'32'));
  hashes.add(hash);
 }
 assert.equal(hashes.size,14);
 assert.equal(allocations,1);
 console.log('14 seeded basin textures reuse a single canvas and mesh');
}
{
 let writes=0,opacity=0;
 const fade=fallTransition({style:{setProperty(){},set opacity(value){writes++;opacity=Number(value)}}});
 const water={fadeY:-8,basinTint:'165a73'};
 for(let i=0;i<100;i++)fade(water,0,1.62,.016,true,false);
 assert.equal(writes,0);
 fade(water,-8,-6.38,.016,true,false);
 assert.ok(opacity>0&&opacity<1);
 fade(water,-9,-7.38,.016,true,false);
 assert.equal(opacity,1);
 fade(water,-23,-21.38,.016,true,false);
 assert.equal(writes,2);
 fade(water,0,1.62,.06,true,false);
 assert.equal(opacity,.5);
 fade(water,0,1.62,.06,true,false);
 assert.equal(opacity,0);
 fade(water,-10,-8.38,.016,true,true);
 fade(water,0,1.62,.016,true,true);
 assert.equal(opacity,0);
 fade(water,-12,-10.38,.016,true,false);
 fade(null);
 assert.equal(opacity,0);
}
import {skyTexture} from '../src/world-effects.js';
{
 const ctx={createLinearGradient(){return this},createRadialGradient(){return this},addColorStop(){},
  fillRect(){},save(){},restore(){},translate(){},scale(){}};
 const document={createElement:()=>({getContext:()=>ctx})};
 const THREE={CanvasTexture:class{constructor(image){Object.assign(this,{image,repeat:{},offset:{}})}},Fog:class{}};
 const scene={},S={quality:'high'},course={theme:'drift'};
 let horizon=false;
 const scope={S,scene,THREE,document,atmosphereSky,skyTexture,cloudMat:{},baseSky:null,baseFog:null,
  trials:[course],landscapeFor:()=>['152d58','59b9af','1d4860','cde4e5','456389','87ffd1','stone'],
  lowGraphics:()=>S.quality==='low',assets:{get:(k,create)=>create()},cmat(){},daylight(){},
  vista:{set(){horizon=true},clear(){horizon=false}}};
 runInNewContext(section('function campaignScene(', '// Group static blocks'),scope);
 for(const quality of ['high','low','normal']){
  S.quality=quality;
  const backdrop=scope.campaignScene(course,[],false),sky=scene.background;
  assert.equal(horizon,quality==='high');
  assert.equal(sky.image.width,quality==='low'?2:512);
  if(quality!=='low'){
   sky.userData.followSky({fov:100,aspect:16/9,rotation:{x:0,y:1}});
   assert.ok(Number.isFinite(sky.offset.x+sky.offset.y));
  }
  backdrop.dispose();
  assert.equal(horizon,false);
 }
 console.log('Atmosphere presets, panorama and scenery cleanup passed');
}

// Paused time must not enter the next active FPS window.
{
 const label={textContent:''},scope={findUI:()=>label};
 const hud=browserSource('run-hud');
 runInNewContext(hud.slice(hud.indexOf('let fpsStart='),hud.lastIndexOf('export {')),scope);
 for(let i=0;i<=50;i++)scope.measureFrames(i*20);
 assert.equal(label.textContent,'50 FPS');
 scope.measureFrames(1020);
 scope.resetFPS();
 assert.equal(label.textContent,'');
 for(let i=0;i<=40;i++)scope.measureFrames(12000+i*25);
 assert.equal(label.textContent,'40 FPS');
}

// Composite queries append in tile order, even across overlapping cells.
{
 const {composite}=await import('../src/trial-tiles.js');
 const {BoxWorld}=await import('../src/box-world.js');
 const map=composite();
 map.tiles=[0,1].map(y=>({world:BoxWorld.fromSolids([{x:0,y,z:0,w:1,d:1,th:1}])}));
 const bb={minX:0,maxX:.2,minY:-1,maxY:1,minZ:0,maxZ:.2};
 const out=[];
 assert.equal(map.query(bb,out),out);
 assert.equal(out.length,2);
 assert.deepEqual(map.columnPieces(.1,.1),map.tiles.flatMap(t=>t.world.columnPieces(.1,.1)));
 assert.deepEqual(map.columnPieces(1,1),[]);
}
console.log('Active FPS sampling and Trials query buffers passed');
