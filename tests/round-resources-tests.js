import assert from 'node:assert/strict';
import * as resources from '../src/round-resources.js';

const released=[];
const pool=resources.createRoundPool(2,item=>released.push(item.id));
const get=id=>pool.get(id,()=>({id}));
const a=get('a'),b=get('b');
assert.equal(get('a'),a);
pool.endRound();
assert.equal(get('b'),b);
assert.equal(get('a'),a);
get('c');
assert.deepEqual(released,[],'assets in use survive a large round');
pool.endRound();
assert.deepEqual(released,['b'],'least recently used asset released first');
assert.equal(pool.size,2);
assert.equal(get('a'),a);
get('d');
assert.deepEqual(released,['b','c']);
assert.equal(pool.owns(a),true);
assert.equal(pool.owns({}),false);
for(let i=0;i<100;i++){pool.endRound();get(i)}
assert.equal(pool.size,2);
assert.equal(new Set(released).size,released.length);
console.log('Round resource reuse, eviction and ownership passed');

import {MAIN_ROUTES,buildCourse} from '../src/courses.js';
import {OBSTACLE_COURSES} from '../src/obstacle-courses.js';
import {generateClassic} from '../src/remix.js';
import {createRuntime} from '../src/mechanics.js';
import {createState,tick} from '../src/physics.js';
import {RANKS} from '../src/remix-rules.js';
import {generateMixed,compileMixed} from '../src/mixed.js';

// Unit box in +X, -X, +Y, -Y, +Z, -Z order, with 4 distinct vertices per face.
const cube={position:[],normal:[],uv:[],index:[],edges:[-.5,-.5,-.5,.5,-.5,-.5]};
for(let face=0;face<6;face++){
 const axis=face>>1,n=[0,0,0];n[axis]=face%2?-1:1;
 for(let i=0;i<4;i++){
  const p=n.map(v=>v/2);
  p[axis===0?2:0]=(i%2)-.5;p[axis===1?2:1]=(i>>1)-.5;
  cube.position.push(...p);cube.normal.push(...n);cube.uv.push(i%2,i>>1);
 }
 cube.index.push(...[0,1,2,2,1,3].map(i=>4*face+i));
}
const blocks=[{x:2,y:4,z:1,w:2,d:3,th:.5},{x:0,y:0,z:0,w:1,d:1}];
const buf=resources.packTerrain(cube,blocks,true);
assert.deepEqual([...buf.edges],[1,3.5,-.5,3,3.5,-.5,-.5,-1,-.5,.5,-1,-.5]);
assert.deepEqual([...buf.position.slice(0,3)],[3,3.5,-.5]);
assert.deepEqual([...buf.uv.slice(6,8)],[3,.5]);
assert.deepEqual([...buf.uv.slice(22,24)],[2,3]);
assert.deepEqual([...buf.uv.slice(38,40)],[2,.5]);
// Mixed Insane 307080 has a 2.5-wide landing followed by a 2.25-wide runway.
const pads=[{x:1,y:0,z:-25.5,w:2.5,d:2},{x:0,y:0,z:0,w:2.25,d:1.75,th:.5}];
const fitted=resources.packTerrain(cube,pads,true);
assert.deepEqual([...fitted.edges.slice(0,6)],[-.25,-1,-26.5,2.25,-1,-26.5]);
assert.deepEqual([...fitted.uv.slice(22,24)],[3,2]);
assert.deepEqual([...fitted.uv.slice(70,72)],[2,2]);
assert.deepEqual([...fitted.uv.slice(86,88)],[2,.5]);
assert.equal(buf.index[36],24);
assert.deepEqual([...buf.normal.slice(72)],cube.normal);
assert.equal(resources.packTerrain(cube,blocks,false).edges,null);
assert.ok(resources.packTerrain(cube,Array(2800).fill(blocks[0]),false).index instanceof Uint32Array);

function checkTiles(platforms,data=resources.packTerrain(cube,platforms,true)){
 for(const [i,p] of platforms.entries()){
  // The +X face still reaches the true platform edge, even for fractional widths.
  assert.equal(data.position[i*72],Math.fround(p.x+p.w/2));
  assert.equal(data.position[i*72+2],Math.fround(p.z-p.d/2));
  const width=Math.max(1,Math.round(p.w)),depth=Math.max(1,Math.round(p.d));
  for(let face=0;face<6;face++){
   const end=i*48+face*8+6;
   assert.equal(data.uv[end],face<2?depth:width);
   assert.equal(data.uv[end+1],face===2||face===3?depth:Math.fround(p.th||1));
  }
 }
}
// Cover sub-block widths and both sides of rounding boundaries independently of RNG.
const sizes=Array.from({length:256},(_,i)=>({
 x:i,y:0,z:-i,w:(i+1)/16,d:(256-i)/16,th:i%2?1:.5
}));
checkTiles(sizes);
checkTiles(sizes,resources.packTerrain(cube,sizes,false));
{
 const pad={kind:'platform',id:'pad',x:.25,y:2,z:0,w:2,d:4,t:'cp'};
 const wall={kind:'wall',id:'wall',x:5,y:3,z:4,w:3,d:3,th:3,t:'n'};
 const rt=createRuntime({solids:[pad,wall],volumes:[],interactives:[]});
 assert.equal(rt.world.size,8+27);
 const groups=resources.groupTerrain(rt.terrainSolids,p=>p.t);
 assert.deepEqual(groups.map(g=>g.blocks.length),[8,26]);
 for(const [i,g] of groups.entries()){
  const mesh=resources.packTerrain(cube,g.blocks,true,true);
  assert.equal(mesh.index.length,[28,54][i]*6);
  assert.equal(mesh.edges.length,cube.edges.length);
  assert.ok(mesh.index.every(v=>v<mesh.position.length/3));
 }
 for(const tile of groups[0].blocks){
  assert.ok(rt.world.has(tile)&&tile.w===1&&tile.d===1);
  const s=createState(tile.x,tile.y+.01,tile.z);
  for(let j=0;j<5;j++)tick(s,{yaw:0},rt.world,undefined,rt.env);
  assert.equal(s.on,pad);
 }
}
{
 const compiled=buildCourse(generateClassic({difficulty:'Nightmare',seed:'910487'}).course);
 const strip=compiled.solids.find(p=>p.id==='main.8');
 const rt=createRuntime(compiled);
 const tiles=rt.terrainSolids.filter(p=>p.id.startsWith(strip.id+'.ice.'));
 assert.equal(tiles.length,8);
 assert.equal(new Set(tiles.map(t=>t.id)).size,8);
 assert.ok(!rt.world.has(strip));
 for(const t of tiles)assert.ok(rt.world.has(t)&&t.w===1&&t.d===1&&t.y===strip.y&&t.t==='ice');
 checkTiles(tiles);
 assert.equal(resources.groupTerrain(tiles,p=>p.t).length,1);
 // Compare travel down both lanes and directly along their common edge.
 for(const x of [1.5,2,2.5]){
  const a=createState(x,strip.y+.01,strip.z+1.8),b={...a};
  const touched=new Set();
  for(let i=0;i<40;i++){
   const input={yaw:0,f:true,sprintKey:true};
   tick(a,input,compiled.solids);
   tick(b,input,rt.world,undefined,rt.env);
   for(const key of ['x','y','z','vx','vy','vz','ground'])assert.equal(b[key],a[key]);
   if(tiles.includes(b.on))touched.add(b.on.id);
  }
  assert.equal(touched.size,4);
 }
 console.log('Classic 910487: eight ice blocks, seamless travel and one batch');
}
for(const difficulty of RANKS)for(const seed of ['307080','31']){
 const options={seed,difficulty,randomObstacles:true,fullRun:true};
 checkTiles(buildCourse(generateClassic(options).course).solids);
 checkTiles(compileMixed(generateMixed(options).course).solids);
}

const groups=resources.groupTerrain([...blocks,{...blocks[0],z:89}],p=>'same');
assert.equal(groups.length,2);
const route={seed:'31',difficulty:'Advanced',randomObstacles:true,fullRun:true};
for(const [label,courses] of [['Campaign',MAIN_ROUTES],['Obstacles',OBSTACLE_COURSES],
 ['Classic',[generateClassic(route).course]],['Mixed',[generateMixed(route).course]]]){
 let count=0,batches=0;
 for(const c of courses){
  const compiled=label==='Mixed'?compileMixed(c):buildCourse(c);
  const {solids}=compiled;
  const before=JSON.stringify(solids);
  const chunks=resources.groupTerrain(solids,p=>p.color??p.t);
  const rt=createRuntime(compiled);
  assert.equal(resources.groupTerrain(rt.terrainSolids,p=>p.color??p.t).length,chunks.length,c.id);
  for(const b of rt.terrainSolids){
   if(b.id==='mixed-fence'||b.id==='mixed-pot')continue;
   assert.ok(b.w<=1&&b.d<=1&&(b.th??1)<=1,c.id+' '+b.id);
  }
  count+=solids.length;batches+=chunks.length;
  assert.equal(chunks.flatMap(c=>c.blocks).length,solids.length);
  for(const {blocks} of chunks){
   const data=resources.packTerrain(cube,blocks,label!=='Obstacles');
   checkTiles(blocks,data);
   assert.equal(data.position.length,blocks.length*72);
   assert.equal(data.index.length,blocks.length*36);
  }
  assert.equal(JSON.stringify(solids),before);
 }
 assert.ok(batches<count);
 console.log(label,count,'blocks in',batches,'terrain groups');
}

import {createCourse,checkpoint,practiceRows} from '../src/mcc28.js';
const scene=new Set(),built=new Set(),disposed=new Set();
const tiles=resources.createTileWindow(40,{
 build(t){const item={t};built.add(item);return item},
 attach(item){assert.ok(!scene.has(item)&&!disposed.has(item));scene.add(item)},
 detach(item){assert.ok(scene.delete(item))},
 release(item){assert.ok(!scene.has(item)&&!disposed.has(item));disposed.add(item)}
});
const map=createCourse(),ids=practiceRows.flatMap(row=>row.ids);
assert.equal(ids.length,37);
let peak=0;
for(const detail of [false,true]){
 map.detail=detail;
 for(const id of ids){
  map.near(checkpoint(id));
  const visible=map.draw.filter(t=>!t.key.startsWith('wave'));
  tiles.update(visible);
  assert.ok(visible.filter(t=>t.world).every(t=>[...scene].some(i=>i.t===t)));
  while(tiles.pending)tiles.prepare();
  assert.deepEqual(new Set([...scene].map(i=>i.t)),new Set(visible));
  assert.ok(built.size-disposed.size<=scene.size+40);
  peak=Math.max(peak,scene.size);
  const n=built.size;
  tiles.update(visible);
  assert.equal(built.size,n,'identical view reuses all tiles');
 }
}
tiles.update([{key:'100,100'},{key:'101,101'}]);
assert.equal(tiles.pending,2);
tiles.prepare();
assert.equal(tiles.pending,1);
tiles.update([]);
assert.equal(tiles.pending,0,'warp cancels stale builds');
tiles.clear();
assert.equal(scene.size,0);
assert.equal(disposed.size,built.size);
console.log('Trials · 37 practice challenges at both detail settings, peak visible tiles',peak);

// Exercise the actual scene switch code with counted GPU stand-ins.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {courses as trials} from '../src/mcc28.js';
const page=readFileSync(new URL('../src/world-renderer.js',import.meta.url),'utf8');
const attached=new Set(),allocated=new Set(),materials=new Set();
class Resource{
 constructor(){allocated.add(this)}
 dispose(){assert.ok(allocated.delete(this),'double disposal')}
}
class Mesh extends Resource{
 constructor(geometry,material){
  super();this.isInstancedMesh=true;this.geometry=geometry;this.material=material;
  this.instanceMatrix={setUsage(){}};this.instanceColor={};
 }
 setMatrixAt(){}
 setColorAt(){}
 traverse(fn){fn(this)}
}
class Vector{
 set(){return this}
 makeScale(){return this}
 makeTranslation(){return this}
 setPosition(){return this}
 setHex(){return this}
 expandByPoint(){}
 getBoundingSphere(s){return s}
}
const sea={};
let seaLoads=0;
const ctx={...resources,createCourse,checkpoint,trials,G:{trial:{cp:ids[0]}},S:{scenery:false},
 paintBasin(basin){assert.equal(basin.y,-12);seaLoads++;ctx.scene.add(sea);return sea},
 document:{createElement:()=>({getContext:()=>({fillRect(){}})})},
 scene:{fog:{},add(o){attached.add(o)},remove(o){assert.ok(attached.delete(o))}},
 THREE:{BoxGeometry:Resource,InstancedMesh:Mesh,Matrix4:Vector,Box3:Vector,Vector3:Vector,Color:Vector,Sphere:Vector,
  CanvasTexture:Resource,MeshLambertMaterial:class extends Resource{constructor(p){super();this.map=p.map;materials.add(this)}},
  MeshBasicMaterial:Resource},
 assets:resources.createRoundPool(96,()=>assert.fail('unexpected eviction')),
 geo:{},world:[],courseMeshes:[],disposeWool(){},campaignScene:()=>({dispose(){}}),shownCourse:null,backdrop:null,
 cpPads:[],cpTotal:0,routeA:null,routeB:null,rt:null,plats:[]};
// Capture the Trials texture coordinates alongside each actual instance batch.
import * as skins from '../src/block-skins.js';
import * as textures from '../src/block-textures.js';
import * as library from '../src/block-library.js';
Object.assign(ctx,skins,textures,library);
const atlasSlots=new Set();
ctx.THREE.InstancedBufferAttribute=class {
 constructor(values,size){
  assert.equal(size,2);
  for(let i=0;i<values.length;i+=2){
   assert.ok(values[i]>=0&&values[i]<4&&values[i+1]>=0&&values[i+1]<4);
   atlasSlots.add(values[i]+4*(3-values[i+1]));
  }
 }
};
Resource.prototype.setAttribute=function(name,data){
 if(name==='skinCell')this.skinCell=data;
};
const start=page.indexOf('let circuit=null;'),end=page.indexOf('function addTerrain(');
runInNewContext(page.slice(start,end)+';this.switchCourse=load;this.teardown=disposeWorld;this.current=()=>circuit',ctx);
for(let lap=0;lap<2;lap++){
 let circuit;
 for(const id of ids){
  ctx.G.trial.cp=id;
  ctx.switchCourse(trials[0]);
  circuit??=ctx.current();
  assert.equal(ctx.current(),circuit);
  assert.equal(ctx.plats[0].z,checkpoint(id).z);
  for(let i=0;i<25;i++)circuit.prepare();
  assert.ok(attached.has(sea)&&attached.size>1);
  assert.equal(seaLoads,lap+1,'Trials retains its surface through challenge switches');
 }
 ctx.teardown();
 assert.equal(attached.size,0);
 assert.equal(allocated.size,4,'only three shared materials and one texture stay warm');
}
assert.equal(materials.size,2,'switching rounds reuses Trials materials');
console.log('74 Trials switches and both teardowns passed');
assert.ok(atlasSlots.has(skins.skinFor('stone').tile)&&atlasSlots.size>=10,'Trials uses distinct skin cells');
const shader={vertexShader:'#include <uv_vertex>'};
[...materials].find(m=>m.map).onBeforeCompile(shader);
assert.match(shader.vertexShader,/attribute vec2 skinCell/);
assert.match(shader.vertexShader,/vUv = .*skinCell/);
console.log(atlasSlots.size,'skin cells used across Trials');

// Static Trials rendering may discard only a full cube with six opaque neighbours.
{
 const cube=(x,y,z)=>[x+.5,y+.5,z+.5,1,1,1,0,0];
 const shell=[cube(-1,0,0),cube(1,0,0),cube(0,-1,0),cube(0,1,0),cube(0,0,-1),cube(0,0,1)];
 const center=cube(0,0,0),closed=[center,...shell];
 library.trimTrialInterior(closed);
 assert.deepEqual(closed,shell);
 for(const neighbour of shell){
  const open=[...shell.filter(b=>b!==neighbour),center];
  const partial=neighbour.slice();partial[3]=.5;
  open.push(partial);
  const expected=open.slice();
  library.trimTrialInterior(open);
  assert.deepEqual(open,expected);
 }
 const tower=createCourse();
 tower.near(checkpoint('e3h'));
 let removed=0;
 for(const tile of tower.draw){
  if(!tile.key.includes(','))continue;
  const groups=[[],[],[]],source=tile.blocks.slice();
  for(const block of source)library.appendMapBlock(groups,block,skins.skinFor(block.name));
  const opaque=groups[0],count=opaque.length;
  if(count<128)continue;
  library.trimTrialInterior(opaque);
  removed+=count-opaque.length;
  assert.deepEqual(tile.blocks,source);
 }
 assert.ok(removed>3000,'The tower should omit thousands of buried cubes');
 console.log('Final Tower static window:',removed,'enclosed instances skipped');
}
