import * as designs from '../src/runner-designs.js';
import assert from 'node:assert/strict';
import {createRunnerMotion,zoom,followDistance,followPitch} from '../src/third-person.js';
assert.equal(zoom(4,1),4);
assert.equal(zoom(2,-1),2);
assert.ok(zoom(3,-1)<3);
assert.equal(followDistance(4,1,.016,false),1);
assert.equal(followDistance(1,4,.016,true),4);
const half=followDistance(1,4,.05,false);
assert.ok(half>1&&half<4);
assert.ok(Math.abs(followDistance(half,4,.05,false)-followDistance(1,4,.1,false))<1e-8);
assert.equal(followPitch(-1,true),-1);
assert.ok(followPitch(0,false)<0);
assert.ok(followPitch(-Math.PI/2,false)>=-Math.PI/2);
const run=createRunnerMotion();
const s={pose:'stand',ground:true,vy:0};
const frame=(speed=0,pitch=0)=>run.sample(s,speed,pitch,.05,false);
const idle=frame();
assert.equal(idle.height,1.8);
assert.equal(idle.leftLeg,0);
const walk=frame(4);
assert.equal(walk,idle,'reuse the pose object');
assert.ok(walk.leftLeg*walk.rightLeg<0&&walk.leftArm*walk.leftLeg<0);
assert.ok(frame(5,-.5).head<0);
s.ground=false;s.vy=.35;
assert.ok(frame(5).leftLeg!==frame(5).rightLeg);
s.pose='crouch';
assert.equal(frame().height,1.5);
s.pose='swim';
assert.equal(frame().height,.6);
assert.ok(frame().body<-1);
s.pose='stand';s.ladder=true;
assert.ok(frame().leftArm>1);
run.reset();
s.ladder=false;s.ground=true;
assert.equal(frame().leftLeg,0);
console.log('Third-person zoom, clearance, pose and motion checks passed');

import {browserSource} from './browser-source.js';
import {runInNewContext} from 'node:vm';
const html=browserSource('world-renderer','ghost-race','menus','render-loop');
assert.ok(html.includes('function makeRunner('));
const instances=[];
class Object3D{
 constructor(){
  this.position={set(x,y,z){Object.assign(this,{x,y,z})}};this.rotation={};this.matrixWorld={};
 }
 add(child){child.parent=this}
 updateMatrixWorld(){}
}
class Matrix4{
 makeScale(){return this}
 setPosition(){return this}
 multiplyMatrices(){return this}
}
class Batch extends Object3D{
 constructor(g,m,n){super();instances.push(this);this.total=n;this.instanceMatrix={setUsage(){}};this.colors=[]}
 setColorAt(i,color){this.colors[i]=color.value;this.instanceColor={}}
 setMatrixAt(i){assert.ok(i<this.total)}
}
const ctx={...designs,THREE:{Object3D,Matrix4,InstancedMesh:Batch,MeshLambertMaterial:class{},Color:class{setHex(c){this.value=c;return this}}},geo:{},scene:{add(){}}};
runInNewContext(html.slice(html.indexOf('function makeRunner('),html.indexOf('const runner=makeRunner()'))+';this.test=makeRunner()',ctx);
ctx.test.dress(0x123456,0x789abc);
ctx.test.pose(frame(4),false,0);
assert.equal(instances.length,1);
assert.ok(instances[0].colors.includes(0x123456));
assert.equal(instances[0].count,instances[0].total-1);
ctx.test.pose(frame(5),true,.7);
assert.equal(instances[0].count,instances[0].total);
assert.equal(instances[0].colors.at(-1),0x789abc);
assert.ok(html.includes('if(!tpv)cam.rotateX(-view.tilt)'));
console.log('Single-batch animated runner, outfit and wool checks passed');

s.pose='swim';s.ground=true;
for(let i=0;i<30;i++){
 const p=frame(4);
 assert.ok(p.hip+.235*Math.abs(Math.cos(p.head))+.23*Math.abs(Math.sin(p.head))<=p.height);
 assert.ok(p.hip+.52*Math.abs(Math.cos(p.leftArm))+.135<=p.height,'keep arms within crawl clearance');
}
assert.equal(designs.anchors[1][1],.885,'head pivot sits at the center of the head');
console.log('Crawl clearance checks passed');

// The player's shell must show terrain through it without changing the racing ghost.
let shell;
class Surface{constructor(options){shell=this;Object.assign(this,options)}}
const model=html.slice(html.indexOf('function makeRunner('),html.indexOf('const runner=makeRunner()'));
runInNewContext(model+';makeRunner()',{...ctx,THREE:{...ctx.THREE,MeshLambertMaterial:Surface}});
assert.equal(shell.transparent,true);
assert.equal(shell.depthWrite,false);
assert.ok(shell.opacity>.34&&shell.opacity<.65);
assert.equal(instances.at(-1).castShadow,false);
assert.ok(instances.at(-1).total<=30);
for(const id of ['courier','orbit','fox','classic']){
 const parts=designs.runnerParts(id);
 assert.ok(parts.length<=(id==='classic'?9:29));
 ctx.test.select(id);ctx.test.dress(0x123456,0x789abc);ctx.test.pose(frame(4),true,0);
 assert.equal(instances[0].count,parts.length+1);
 assert.ok(instances[0].colors.slice(0,parts.length).every(Number.isInteger));
 assert.equal(instances[0].colors[parts.length],0x789abc);
 assert.notEqual(designs.portrait(id,0x123456,null,true),designs.portrait(id,0x123456));
}
const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
shell.onBeforeCompile(shader);
assert.ok(shader.vertexShader.includes('runnerUV = uv'));
assert.ok(shader.fragmentShader.includes('diffuseColor.a'));
assert.ok(html.includes('color:0x65f6ff,transparent:true,opacity:.34'));
console.log('Translucent runner, edge contrast and separate ghost passed');

const preview={},controls={runnerPreview:{style:preview},runnerColor:{},runnerTransparency:{},runnerPercent:{},runnerReset:{}};
const prefs={},saved=[],looks=[];
const ui={...designs,PR:{},equipped:()=>null,S:prefs,findUI:id=>controls[id],L:{set:(key,v)=>saved.push([key,{...v}])},
 runner:{dress:(...values)=>looks.push(values)}};
runInNewContext(html.slice(html.indexOf('const styles=['),html.indexOf('function videoSettings('))+';bindRunner()',ui);
assert.equal(controls.runnerColor.value,'#e8523b');
assert.equal(controls.runnerTransparency.value,54);
controls.runnerColor.value='#000000';controls.runnerColor.oninput();
controls.runnerTransparency.value='80';controls.runnerTransparency.oninput();
assert.deepEqual(looks.at(-1),[0,0xffffff,80]);
assert.equal(Number(preview.opacity),.2);
assert.equal(controls.runnerPercent.textContent,'80%');
controls.runnerTransparency.onchange();
assert.equal(saved.at(-1)[0],'pl_set');
assert.equal(saved.at(-1)[1].runnerColor,0);
controls.runnerReset.onclick();
assert.deepEqual(looks.at(-1),[0xe8523b,0xffffff,54]);
assert.equal(prefs.runnerColor,undefined);
const shellCtx={...ctx,THREE:{...ctx.THREE,MeshLambertMaterial:Surface}};
runInNewContext(model+';this.avatar=makeRunner()',shellCtx);
for(const t of [0,37,100]){
 shellCtx.avatar.dress(0x123456,0xffffff,t);
 assert.equal(shell.opacity,(100-t)/100);
 assert.equal(shell.depthWrite,t===0);
}
console.log('Runner appearance, preview, persistence, reset and opacity endpoints passed');
