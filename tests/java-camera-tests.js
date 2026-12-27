import assert from 'node:assert/strict';
import {javaCamera,mouseRadians,thirdPersonDistance} from '../src/java-camera.js';
import {BoxWorld} from '../src/box-world.js';

let count=0;
function near(value,expected){
  assert.ok(Math.abs(value-expected)<1e-6,value+' != '+expected);count++;
}
for(const [percent,degrees] of [[0,.0096],[100,.15],[200,.6144]])
  near(mouseRadians(1,percent)*180/Math.PI,degrees);
const cam=javaCamera(),s={sprint:true,ground:true,vx:.15,vz:0,pose:'stand'};
const settings={fov:70,fovk:true,bob:true};
const sample=(a,opts=settings,reduce=false)=>cam.sample(a,0,0,opts,reduce);
cam.tick(s,.25,0,0);
near(sample(0).fov,70);
near(sample(.5).fov,72.625);
near(sample(1).fov,75.25);
near(sample(1).x,Math.sin(-.3*Math.PI)*.02);
near(sample(1).y,-Math.abs(Math.cos(-.3*Math.PI)*.04));
for(let i=0;i<32;i++)cam.tick(s,.25,0,0);
near(sample(.1).fov,80.5);
near(sample(.1,{...settings,fov:90}).fov,103.5);
near(sample(1,{...settings,fovk:false}).fov,70);
near(sample(1,{...settings,fovEffects:50}).fov,75.25);
near(sample(1,{...settings,fovEffects:0}).waterScale,1);
near(sample(1).waterScale,6/7);
near(sample(1,{...settings,bob:false}).roll,0);
near(sample(1,settings,true).x,0);
near(sample(1,settings,true).fov,70);
const air={...s,ground:false,sprint:false};
cam.tick(air,.25,0,0);
near(sample(1).fov,75.25);
near(cam.bob,.06);
cam.reset(0,0);
cam.tick({...air,pose:'crouch'},0,0,0);
near(sample(.5).eye,1.5325);
near(sample(1).eye,1.445);
cam.tick({...s,sprint:false,vx:0},0,0,0);
near(sample(1).y,0);
near(cam.sample(1,.5,.2,settings,false).handYaw,-.05);
near(cam.sample(1,.5,.2,settings,false).handPitch,-.02);
const eye={x:0,y:1.62,z:0},dir={x:0,y:0,z:-1};
near(thirdPersonDistance(BoxWorld.fromSolids([]),eye,dir),4);
const wall=BoxWorld.fromSolids([{x:0,y:3,z:2,w:4,th:3,d:1}]);
const dist=thirdPersonDistance(wall,eye,dir);
assert.ok(dist>1.49&&dist<1.52);count++;
let queries=0;
const local={query(bb){queries++;return wall.query(bb)}};
near(thirdPersonDistance(local,eye,dir),dist);
near(queries,1);
near(thirdPersonDistance(local,eye,{x:0,y:0,z:1}),4);
// Project the item corners using the hand's fixed 70-degree reference projection.
{
 const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
 const html=readFileSync(new URL('../src/world-renderer.js',import.meta.url),'utf8');
 const item={position:{set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{},scale:{setScalar(v){this.x=v}}};
 const ctx={cam:{},heldWool:item,armJoint:{visible:true},handPose:{position:{},rotation:{set(){}}},
   swingStart:-Infinity,swingBreak:false,reducedMotion:{matches:false}};
 runInNewContext(html.slice(html.indexOf('function poseBuildingHand('),html.indexOf('function disposeWool(')),ctx);
 const setup=html.slice(html.indexOf('function ensureWoolMesh('),html.indexOf('function showBuildTarget('));
 const size=Number(setup.match(/const cube=new THREE.BoxGeometry\(([^,]+)/)[1]);
 const position=setup.match(/heldWool\.position\.set[^;]+;heldWool\.rotation\.y=[^;]+;/);
 if(position)runInNewContext(position[0],ctx);
 const pose=()=>ctx.poseBuildingHand({handPitch:0,handYaw:0},0);
 for(const aspect of [1,4/3,16/9,21/9]){
   ctx.cam.aspect=aspect;pose();
   assert.equal(ctx.armJoint.visible,true);count++;
   const {y,z}=item.position,x=item.position.x+ctx.handPose.position.x,a=item.rotation.y,h=size/2;
   near(size,.39);near(a,.23);
   const xs=[],ys=[];
   for(const i of [-h,h])for(const j of [-h,h]){
     const depth=(-z+i*Math.sin(a)-j*Math.cos(a))*Math.tan(35*Math.PI/180);
     xs.push(.5+(x+i*Math.cos(a)+j*Math.sin(a))/(2*aspect*depth));
     ys.push(.5-(y+h)/(2*depth),.5-(y-h)/(2*depth));
   }
   const [left,right]=aspect===1?[.644281,1.030703]:aspect===4/3?[.675927,.985950]:
     aspect===16/9?[.650990,.889191]:[.615040,.796527];
   near(Math.min(...xs),left);near(Math.max(...xs),right);
   near(Math.min(...ys),.592270);near(Math.max(...ys),.955528);
 }
 ctx.heldWool=null;pose();assert.equal(ctx.armJoint.visible,true);count++;
}
console.log(count+' Java camera checks passed');
