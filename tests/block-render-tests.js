import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRuntime} from '../src/mechanics.js';
import {courseModels,appendMapBlock} from '../src/block-library.js';
import {createBlockAtlas,createSkinTextures} from '../src/block-textures.js';
import {skinNames,skinFor} from '../src/block-skins.js';
import {MAIN_ROUTES,buildCourse} from '../src/courses.js';
import {OBSTACLE_COURSES} from '../src/obstacle-courses.js';
import {obstacleThemes} from '../src/obstacle-scenery.js';
import {groupTerrain,packTerrain} from '../src/round-resources.js';

class Vector{
 constructor(color){this.value=parseInt(color?.slice(1),16)}
 toArray(out,i){out[i]=(this.value>>16)/255;out[i+1]=((this.value>>8)&255)/255;out[i+2]=(this.value&255)/255}
 set(...args){this.xyz=args;return this}
 setHex(value){this.value=value;return this}
 makeScale(...args){this.scale=args;return this}
 setPosition(...args){this.position=args;return this}
}
class Geometry{
 setAttribute(key,value){this[key]=value}
 setIndex(){}
}
class Mesh{
 constructor(geometry,material,count){
  Object.assign(this,{geometry,material,count,userData:{},poses:[],colors:[],writes:0,instanceMatrix:{setUsage(){}}});
 }
 setMatrixAt(i,m){this.poses[i]=[...m.position,...m.scale];this.writes++}
 setColorAt(i,c){this.colors[i]=c.value}
}
const THREE={Matrix4:Vector,Color:Vector,Vector3:Vector,Sphere:Vector,
 Box3:class {points=[];expandByPoint(v){this.points.push(v.xyz)}getBoundingSphere(){return this.points}},
 InstancedMesh:Mesh,Mesh,BoxGeometry:Geometry,BufferGeometry:Geometry,
 BufferAttribute:class{constructor(array){this.array=array}},InstancedBufferAttribute:class{constructor(array){this.array=array}},
 CanvasTexture:class{constructor(image){this.image=image}},
 MeshLambertMaterial:class{constructor({map}){this.map=map}}};
const document={createElement(){
 const pixels=[];
 return {pixels,getContext(){return {fillRect(x,y){pixels[y]??=[];pixels[y][x]=this.fillStyle}}}};
}};
const get=createSkinTextures(THREE,document),atlas=createBlockAtlas(THREE,document);
for(const tile of skinNames.keys()){
 const texture=get(tile);
 assert.equal(texture,get(tile));
 assert.ok(get.owns(texture)&&!get.owns(atlas.map));
 for(let y=0;y<16;y++)for(let x=0;x<16;x++)
  assert.equal(texture.image.pixels[y][x],atlas.map.image.pixels[(tile>>2)*16+y][tile%4*16+x]);
}
const solid=()=>atlas;
const ladder={id:'climb',kind:'ladder',x:0,y:1,z:0,w:1,d:1,th:1,facing:'S',enabled:true};
const hatch={kind:'trapdoor',id:'hatch',x:1,y:2,z:0,w:1,d:1,half:'top',hinge:'W',open:false,enabled:true};
const rt=createRuntime({solids:[],volumes:[ladder],interactives:[hatch]});
const {mesh}=courseModels(THREE,[],rt,solid);
const trial=[[],[],[]];
appendMapBlock(trial,{...rt.ladderCells[0],name:'ladder',d:3/16,z:-.5+3/32},skinFor('ladder'));
const td=rt.trapdoors[0];
appendMapBlock(trial,{...td.closedBox,name:'oak_trapdoor'},skinFor('oak_trapdoor'));
const initial=mesh.poses.slice();
assert.equal(mesh.count,8);
assert.deepEqual(initial,trial[0].map(b=>b.slice(0,6)));
assert.deepEqual(mesh.colors,trial[0].map(b=>b[6]));
rt.setOpen(td,true);
assert.equal(mesh.writes,11);
assert.equal(mesh.instanceMatrix.needsUpdate,true);
assert.deepEqual(mesh.poses.slice(0,5),initial.slice(0,5));
assert.ok(mesh.poses.slice(5).every(b=>b[0]===td.openBox.x));
rt.reset();
assert.deepEqual(mesh.poses,initial);
rt.reset();
assert.equal(mesh.writes,14,'no uploads on an unchanged reset');
let batches=0;
for(const course of MAIN_ROUTES){
 const comp=buildCourse(course),runtime=createRuntime(comp);
 const {terrain,mesh}=courseModels(THREE,comp.solids,runtime,solid);
 assert.deepEqual(terrain,comp.solids);
 assert.equal(!!mesh,!!(runtime.ladders.length+runtime.trapdoors.length));
 if(mesh)batches++;
}
// Exercise the themed color path with the same explicit course argument used by load().
const page=readFileSync(new URL('../src/world-renderer.js',import.meta.url),'utf8');
const terrainCode=page.slice(page.indexOf('function addTerrain('),page.indexOf('function addMechanics('));
for(const c of OBSTACLE_COURSES){
 const plats=buildCourse(c).solids,top={uuid:'top'},backdrop={top,pads:{cp:top,finish:top}};
 const ctx={THREE,obstacleThemes,plats,backdrop,groupTerrain,packTerrain,surfaceFor:()=>top,
  unitCube:{position:[],normal:[],uv:[],index:[]},courseMeshes:[],scene:{add(){}},world:[],plainBox(){},beamMat(){}};
 const add=runInNewContext(terrainCode+';addTerrain',ctx);
 // The beam uses a mesh position in real Three.
 Mesh.prototype.position=new Vector();
 add(c,plats);
 const colors=ctx.courseMeshes[0].geometry.color.array;
 const [,,,deck,rock]=obstacleThemes[c.id].palette;
 assert.equal(colors[0],Math.fround(parseInt(rock.slice(0,2),16)/255));
 assert.equal(colors[24],Math.fround(parseInt(deck.slice(0,2),16)/255));
}
console.log('Atlas pixels, ladder parity, hinge updates,',batches,'Campaign mechanism batches and all Obstacles palettes passed');
